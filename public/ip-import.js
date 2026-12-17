(() => {
 const button=document.getElementById('device-ip-import');if(!button)return;
 const dialog=document.createElement('dialog');dialog.className='device-dialog';
 dialog.innerHTML='<form method="dialog" class="settings-form"><h2>Aktualizuj IP z Excela</h2><p>Istniejące hosty zostaną zaktualizowane. Nowe nazwy możesz utworzyć po sprawdzeniu podglądu; podobne nazwy są tylko sugestiami.</p><label>Plik XLSX <input type="file" accept=".xlsx"></label><label>Arkusz <select id="ip-sheet"></select></label><label>Kolumna hosta <input id="ip-host-col" value="A" maxlength="3"></label><label>Kolumna IP <input id="ip-address-col" value="B" maxlength="3"></label><label><input id="ip-header" type="checkbox" checked> Pomiń pierwszy wiersz (nagłówek)</label><button type="button" class="monitor-action" id="ip-preview">Podgląd</button><p role="status" id="ip-message"></p><div style="max-height:40vh;overflow:auto"><table><thead><tr><th>Host</th><th>Stare IP</th><th>Nowe IP</th><th>Wynik</th></tr></thead><tbody></tbody></table></div><div id="ip-create-options" hidden><h3>Tworzenie nowych maszyn</h3><label>Typ maszyny <select id="ip-create-category"></select></label><label>Lokalizacja <select id="ip-create-location"></select></label><button type="button" class="monitor-action" id="ip-create" disabled>Utwórz nowe wpisy</button></div><div><button class="monitor-action" value="cancel">Zamknij</button> <button type="button" class="monitor-action" id="ip-confirm" disabled>Zapisz zmiany</button></div></form>';
 document.body.append(dialog);
 const $=s=>dialog.querySelector(s),file=$('input[type=file]'),sheet=$('#ip-sheet'),msg=$('#ip-message'),confirm=$('#ip-confirm'),previewButton=$('#ip-preview'),tbody=$('tbody'),createOptions=$('#ip-create-options'),createButton=$('#ip-create'),createCategory=$('#ip-create-category'),createLocation=$('#ip-create-location');
 let book=null,rows=null,expected=null,newDevices=null,busy=false;
 const invalidate=()=>{rows=null;expected=null;newDevices=null;confirm.disabled=true;createButton.disabled=true;createOptions.hidden=true;tbody.replaceChildren();};
 const xml=s=>{const doc=new DOMParser().parseFromString(s,'application/xml');if(doc.querySelector('parsererror')||doc.doctype)throw Error('Nieprawidłowy XML w XLSX.');return doc;};
 const nodes=(n,name)=>Array.from(n.getElementsByTagNameNS('*',name));
 async function unzip(f){
  if(f.size>5*1024*1024)throw Error('Limit XLSX: 5 MB.');
  const bytes=new Uint8Array(await f.arrayBuffer()),v=new DataView(bytes.buffer);let end=bytes.length-22;
  while(end>=Math.max(0,bytes.length-65557)&&v.getUint32(end,true)!==0x06054b50)end--;
  if(end<0||end<Math.max(0,bytes.length-65557))throw Error('Nieprawidłowy XLSX.');
  const count=v.getUint16(end+10,true);let offset=v.getUint32(end+16,true),total=0;const entries=new Map();
  if(count>2000)throw Error('Za dużo elementów XLSX.');
  for(let i=0;i<count;i++){
   if(v.getUint32(offset,true)!==0x02014b50)throw Error('Nieprawidłowy katalog ZIP.');
   const method=v.getUint16(offset+10,true),flags=v.getUint16(offset+8,true),size=v.getUint32(offset+20,true),raw=v.getUint32(offset+24,true),n=v.getUint16(offset+28,true),extra=v.getUint16(offset+30,true),comment=v.getUint16(offset+32,true),local=v.getUint32(offset+42,true);
   const name=new TextDecoder().decode(bytes.subarray(offset+46,offset+46+n));offset+=46+n+extra+comment;
   if(!name.startsWith('xl/')||!name.endsWith('.xml')&&!name.endsWith('.rels'))continue;
   total+=raw;if(total>20*1024*1024||flags&1||![0,8].includes(method))throw Error('Nieobsługiwany lub zbyt duży XLSX.');
   if(v.getUint32(local,true)!==0x04034b50)throw Error('Nieprawidłowy ZIP.');
   const start=local+30+v.getUint16(local+26,true)+v.getUint16(local+28,true);if(start+size>bytes.length)throw Error('Uszkodzony ZIP.');
   let data=bytes.slice(start,start+size);
   if(method===8){const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();let parts=[],length=0;try{for(;;){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>raw||length>20*1024*1024)throw Error('Przekroczono limit rozpakowania.');parts.push(value);}}finally{await reader.cancel();}data=new Uint8Array(length);let p=0;for(const part of parts){data.set(part,p);p+=part.length;}}
   if(data.length!==raw)throw Error('Nieprawidłowy rozmiar elementu ZIP.');
   entries.set(name,new TextDecoder().decode(data));
  }return entries;
 }
 async function load(f){
  const zip=await unzip(f),workbook=xml(zip.get('xl/workbook.xml')||''),rels=xml(zip.get('xl/_rels/workbook.xml.rels')||'');
  const targets=new Map(nodes(rels,'Relationship').map(r=>[r.getAttribute('Id'),r.getAttribute('Target')]));
  const sheets=nodes(workbook,'sheet').map(s=>{const id=s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id')||s.getAttribute('r:id');const target=targets.get(id)||'';return {name:s.getAttribute('name'),path:target.startsWith('/')?target.slice(1):'xl/'+target};}).filter(s=>zip.has(s.path));
  const strings=zip.has('xl/sharedStrings.xml')?nodes(xml(zip.get('xl/sharedStrings.xml')),'si').map(s=>nodes(s,'t').map(t=>t.textContent).join('')):[];
  if(!sheets.length)throw Error('Brak obsługiwanych arkuszy.');
  return {zip,sheets,strings};
 }
 function readRows(){
  const host=$('#ip-host-col').value.trim().toUpperCase(),ip=$('#ip-address-col').value.trim().toUpperCase();
  if(!/^[A-Z]{1,3}$/.test(host)||!/^[A-Z]{1,3}$/.test(ip)||host===ip)throw Error('Wybierz dwie różne kolumny.');
  const doc=xml(book.zip.get(book.sheets[Number(sheet.value)].path)),out=[];
  for(const [index,row] of nodes(doc,'row').entries()){
   if($('#ip-header').checked&&index===0)continue;
   const values={};for(const c of nodes(row,'c')){const col=(c.getAttribute('r')||'').replace(/\d+$/,'');if(col!==host&&col!==ip)continue;const v=nodes(c,'v')[0]?.textContent||'',t=c.getAttribute('t');values[col]=t==='s'?book.strings[Number(v)]||'':t==='inlineStr'?nodes(c,'t').map(x=>x.textContent).join(''):v;}
   if(values[host]||values[ip])out.push({hostName:values[host]||'',ip:values[ip]||''});if(out.length>500)throw Error('Limit 500 wierszy.');
  }return out;
 }
 function lock(value){busy=value;for(const el of dialog.querySelectorAll('input,select,button'))el.disabled=value;confirm.disabled=value||!expected?.length;createButton.disabled=value||!newDevices?.length||!createCategory.value||!createLocation.value;previewButton.disabled=value||!book;}
 dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
 button.addEventListener('click',async()=>{invalidate();book=null;file.value='';sheet.replaceChildren();msg.textContent='';previewButton.disabled=true;createCategory.replaceChildren();createLocation.replaceChildren();dialog.showModal();try{const [categories,locations]=await Promise.all([api('/api/categories'),api('/api/locations')]);for(const item of categories)createCategory.add(new Option(item.name,item.id));for(const item of locations)createLocation.add(new Option(item.name,item.name));}catch(e){msg.textContent='Nie udało się wczytać typów i lokalizacji: '+e.message;}});
 file.addEventListener('change',async()=>{invalidate();book=null;sheet.replaceChildren();if(!file.files[0])return;lock(true);try{book=await load(file.files[0]);book.sheets.forEach((s,i)=>sheet.add(new Option(s.name,i)));msg.textContent='Wybierz kolumny i wykonaj podgląd.';}catch(e){msg.textContent=e.message;}finally{lock(false);}});
 for(const el of [sheet,$('#ip-host-col'),$('#ip-address-col'),$('#ip-header')])el.addEventListener('change',invalidate);
 const labels={add:'Uzupełnienie',update:'Aktualizacja',new:'Nowy wpis — gotowy do utworzenia',unchanged:'Bez zmian',unknown:'Nieznana nazwa / brak IP',empty:'Puste pole',invalid:'Błędny IPv4',duplicate:'Powtórzona nazwa',conflict:'Konflikt IP'};
 previewButton.addEventListener('click',async()=>{invalidate();lock(true);try{rows=readRows();const result=await api('/api/devices/import-ip/preview',{method:'POST',body:JSON.stringify({rows})});expected=result.changes;newDevices=result.newDevices||[];for(const r of result.rows){const tr=document.createElement('tr');for(const value of [r.hostName,r.oldIp||'—',r.ip||'—',labels[r.status]+(r.suggestions?.length?' · Podobne: '+r.suggestions.join(', '):'')]){const td=document.createElement('td');td.textContent=value;tr.append(td);}tbody.append(tr);}createOptions.hidden=!newDevices.length;createButton.textContent='Utwórz nowe wpisy ('+newDevices.length+')';msg.textContent='Do zapisania: '+expected.length+' · Nowe wpisy do utworzenia: '+newDevices.length+' · Wierszy: '+rows.length+'.';}catch(e){invalidate();msg.textContent=e.message;}finally{lock(false);}});
 createCategory.addEventListener('change',()=>{createButton.disabled=busy||!newDevices?.length||!createCategory.value||!createLocation.value;});
 createLocation.addEventListener('change',()=>{createButton.disabled=busy||!newDevices?.length||!createCategory.value||!createLocation.value;});
 createButton.addEventListener('click',async()=>{if(busy||!newDevices?.length||!createCategory.value||!createLocation.value)return;lock(true);try{const result=await api('/api/devices/import-ip/create',{method:'POST',body:JSON.stringify({rows,expectedNew:newDevices,categoryId:Number(createCategory.value),location:createLocation.value})});newDevices=[];createOptions.hidden=true;createButton.disabled=true;msg.textContent='Utworzono nowe maszyny: '+result.created.length+'. Możesz teraz zapisać aktualizacje istniejących IP.';await refresh();if(!expected?.length)dialog.close();}catch(e){msg.textContent=e.message;}finally{lock(false);}});
 confirm.addEventListener('click',async()=>{if(busy||!expected?.length)return;lock(true);try{const result=await api('/api/devices/import-ip',{method:'POST',body:JSON.stringify({rows,expected})});invalidate();dialog.close();notify('Zaktualizowano IP: '+result.changes.length);await refresh();}catch(e){invalidate();msg.textContent=e.message;}finally{lock(false);}});
})();
