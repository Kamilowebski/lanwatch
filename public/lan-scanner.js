(() => {
  const root = document.getElementById("lan-scanner-view");
  if (!root) return;
  const $ = id => document.getElementById(id);
  const state = { job: null, timer: null, results: [], categories: [], locations: [], selected: new Set(), activeResult: null, importBatch: false, loaded: false };
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[char]));
  const call = async (url, options={}) => {
    const response = await fetch(url,{...options,headers:{"Content-Type":"application/json",...(options.headers||{})}});
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Nie udało się wykonać operacji.");
    return data;
  };
  function message(text,type="info"){const node=$("ls-message");node.textContent=text;node.dataset.type=type;}
  function parsePorts(text){
    const ports=new Set();
    for(const token of text.split(/[,\s;]+/).filter(Boolean)){
      const match=token.match(/^(\d+)(?:-(\d+))?$/);
      if(!match)throw new Error("Nieprawidłowy port: "+token);
      const first=Number(match[1]),last=Number(match[2]||match[1]);
      if(first<1||last>65535||first>last||last-first>65534)throw new Error("Nieprawidłowy zakres portów: "+token);
      for(let port=first;port<=last;port++)ports.add(port);
    }
    if(!ports.size)throw new Error("Podaj co najmniej jeden port.");
    return [...ports];
  }
  async function loadConfig(){
    const data=await call("/api/lan-scanner/config");
    $("ls-allowed").value=data.config.allowedCidrs.join("\n");
    $("ls-exclusions").value=data.config.exclusions.join("\n");
    renderHistory(data.history||[]);
  }
  async function saveConfig(){
    try{
      const allowedCidrs=$("ls-allowed").value.split(/[\n,;]+/).map(x=>x.trim()).filter(Boolean);
      const exclusions=$("ls-exclusions").value.split(/[\n,;]+/).map(x=>x.trim()).filter(Boolean);
      const data=await call("/api/lan-scanner/config",{method:"PUT",body:JSON.stringify({allowedCidrs,exclusions})});
      $("ls-allowed").value=data.allowedCidrs.join("\n");$("ls-exclusions").value=data.exclusions.join("\n");
      message("Zapisano zatwierdzone podsieci i wykluczenia.","success");
    }catch(error){message(error.message,"error");}
  }
  function renderHistory(items){
    $("ls-history").innerHTML=items.length?items.map(item=>"<tr><td>"+escapeHtml(new Date(item.startedAt).toLocaleString())+"</td><td>"+(item.type==="network"?"Sieć":"Porty")+(item.ip?" · "+escapeHtml(item.ip):"")+"</td><td>"+escapeHtml(item.state)+"</td><td>"+escapeHtml(item.found??item.summary?.open??0)+"</td><td>"+escapeHtml(item.total)+"</td></tr>").join(""):'<tr><td colspan="5" class="text-muted">Brak zapisanych skanowań.</td></tr>';
  }
  function renderResults(){
    const rows=state.results;
    $("ls-results-count").textContent=rows.length+" urządzeń";
    $("ls-results").innerHTML=rows.length?rows.map((item,index)=>{
      const known=(state.devices||[]).find(device=>device.ip===item.ip||(item.name&&device.hostName.toLocaleLowerCase("pl")===item.name.toLocaleLowerCase("pl")));
      return '<tr><td><input type="checkbox" data-select-result="'+index+'" '+(state.selected.has(item.ip)?"checked":"")+' aria-label="Zaznacz '+escapeHtml(item.ip)+'"></td><td><strong>'+escapeHtml(item.ip)+'</strong></td><td>'+escapeHtml(item.name||"—")+'</td><td>'+(item.icmp?'<span class="ls-state online">ICMP</span>':'<span class="ls-state muted">Brak ICMP</span>')+'</td><td>'+(item.openPorts.length?item.openPorts.map(port=>'<span class="ls-port">'+port+'</span>').join(" "):"—")+'</td><td>'+(known?'<span class="ls-state muted">Już w inwentarzu</span>':'<span class="ls-state open">Nowa</span>')+'</td><td><button class="monitor-action" type="button" data-add-result="'+index+'">'+(known?"Otwórz / sprawdź":"Dodaj do maszyn")+'</button></td></tr>';
    }).join(""):'<tr><td colspan="7" class="text-muted">Uruchom skanowanie, aby zobaczyć wykryte urządzenia.</td></tr>';
    $("ls-results").querySelectorAll("[data-select-result]").forEach(input=>input.addEventListener("change",()=>{const item=rows[Number(input.dataset.selectResult)];if(input.checked)state.selected.add(item.ip);else state.selected.delete(item.ip);}));
    $("ls-results").querySelectorAll("[data-add-result]").forEach(button=>button.addEventListener("click",()=>openImport(rows[Number(button.dataset.addResult)])));
  }
  function renderPortResults(items){
    $("ls-port-results").innerHTML=items.length?items.map(item=>'<tr><td>'+item.port+'</td><td><span class="ls-state '+item.state+'">'+(item.state==="open"?"Otwarty":item.state==="closed"?"Zamknięty":"Filtrowany / timeout")+'</span></td></tr>').join(""):'<tr><td colspan="2" class="text-muted">Brak wyników.</td></tr>';
  }
  function setProgress(job){
    const percent=job.total?Math.round(job.completed/job.total*100):100;
    $("ls-progress-wrap").hidden=false;$("ls-progress").style.width=percent+"%";$("ls-progress").setAttribute("aria-valuenow",String(percent));
    $("ls-progress-label").textContent=job.completed.toLocaleString()+" / "+job.total.toLocaleString()+" · "+percent+"%";
    $("ls-stop").hidden=job.state!=="running";
    if(job.type==="network"&&job.state!=="running"){
      state.results=job.results||[];state.selected.clear();renderResults();
      message("Skanowanie "+(job.state==="completed"?"zakończone":job.state==="stopped"?"zatrzymane":"zakończone błędem")+". Znaleziono "+state.results.length+" urządzeń.",job.state==="error"?"error":"success");
      if(job.summary)$("ls-network-summary").textContent="ICMP: "+job.summary.online+" · Otwarte porty: "+job.summary.withOpenPorts+" · Z nazwą: "+job.summary.named+" · Wykluczone: "+job.summary.excluded;
    }
    if(job.type==="ports"&&job.state!=="running"){
      renderPortResults(job.results||[]);const summary=job.summary||{};
      $("ls-port-summary").textContent=(job.resultsTruncated?"Pokazano wyłącznie otwarte porty (duży zakres). ":"")+"Otwarte: "+(summary.open||0)+" · Zamknięte: "+(summary.closed||0)+" · Filtrowane / timeout: "+(summary.filtered||0);
      message("Skanowanie portów "+(job.state==="completed"?"zakończone":job.state==="stopped"?"zatrzymane":"zakończone błędem")+".",job.state==="error"?"error":"success");
    }
    if(job.error)message(job.error,"error");
    if(job.state!=="running"){clearInterval(state.timer);state.timer=null;state.job=null;loadConfig().catch(()=>{});}
  }
  async function pollJob(){
    if(!state.job)return;
    try{const job=await call("/api/lan-scanner/jobs/"+encodeURIComponent(state.job));setProgress(job);}
    catch(error){clearInterval(state.timer);state.timer=null;state.job=null;message(error.message,"error");}
  }
  async function startJob(url,body){
    if(state.job){message("Skanowanie już trwa.","error");return;}
    try{const job=await call(url,{method:"POST",body:JSON.stringify(body)});state.job=job.id;setProgress(job);if(job.state==="running")state.timer=setInterval(pollJob,1000);}
    catch(error){message(error.message,"error");}
  }
  async function stopJob(){
    if(!state.job)return;
    try{await call("/api/lan-scanner/jobs/"+encodeURIComponent(state.job)+"/stop",{method:"POST",body:"{}"});message("Wysyłanie żądania zatrzymania…");}
    catch(error){message(error.message,"error");}
  }
  async function loadLookups(){
    const [categories,locations,devices]=await Promise.all([call("/api/categories"),call("/api/locations"),call("/api/devices")]);
    state.categories=categories;state.locations=locations;state.devices=devices;
  }
  function openImport(item,batch=false){
    state.activeResult=item;state.importBatch=batch;$("ls-import-ip").value=batch?"":item.ip;$("ls-import-name").value=batch?"":(item.name||item.ip);$("ls-import-ip").closest("label").hidden=batch;$("ls-import-name").closest("label").hidden=batch;
    $("ls-import-category").innerHTML=state.categories.map(row=>'<option value="'+row.id+'">'+escapeHtml(row.name)+'</option>').join("");
    $("ls-import-location").innerHTML=state.locations.map(row=>'<option value="'+escapeHtml(row.name)+'">'+escapeHtml(row.name)+'</option>').join("");
    $("ls-import-dialog").querySelector("h2").textContent=batch?"Dodaj zaznaczone urządzenia":"Dodaj wykryte urządzenie";$("ls-import-error").textContent="";$("ls-import-dialog").showModal();
  }
  async function importResult(){
    const categoryId=Number($("ls-import-category").value),location=$("ls-import-location").value;
    try{
      if(state.importBatch){
        const items=state.results.filter(item=>state.selected.has(item.ip));let added=0,skipped=0;
        for(const item of items){
          try{await call("/api/lan-scanner/import",{method:"POST",body:JSON.stringify({ip:item.ip,hostName:item.name||item.ip,categoryId,location})});added++;}
          catch{skipped++;}
        }
        $("ls-import-dialog").close();state.selected.clear();renderResults();
        message("Dodano: "+added+" · Pominięto (np. duplikaty): "+skipped,skipped?"info":"success");await loadLookups();renderResults();return;
      }
      const body={ip:$("ls-import-ip").value,hostName:$("ls-import-name").value.trim(),categoryId,location};
      const result=await call("/api/lan-scanner/import",{method:"POST",body:JSON.stringify(body)});
      $("ls-import-dialog").close();message("Dodano maszynę "+result.hostName+" do inwentarza.","success");await loadLookups();renderResults();
    }catch(error){$("ls-import-error").textContent=error.message;}
  }
  async function importSelected(){
    const items=state.results.filter(item=>state.selected.has(item.ip));
    if(!items.length){message("Zaznacz urządzenia do dodania.","error");return;}
    openImport(items[0],items.length>1);
  }
  async function load(){
    if(state.loaded)return;
    try{await Promise.all([loadConfig(),loadLookups()]);state.loaded=true;renderResults();}
    catch(error){message(error.message,"error");}
  }
  $("ls-save-config").addEventListener("click",saveConfig);
  $("ls-network-form").addEventListener("submit",event=>{
    event.preventDefault();
    try{
      const ports=parsePorts($("ls-network-ports").value),cidr=$("ls-cidr").value.trim(),startIp=$("ls-start-ip").value.trim(),endIp=$("ls-end-ip").value.trim();
      if(!cidr&&!startIp)throw new Error("Podaj podsieć CIDR albo adres początkowy.");
      if(cidr&&(startIp||endIp))throw new Error("Użyj CIDR albo zakresu od–do, nie obu naraz.");
      startJob("/api/lan-scanner/network",{cidr,startIp,endIp,ports,resolveNames:$("ls-resolve-names").checked,timeoutMs:Number($("ls-timeout").value),concurrency:Number($("ls-concurrency").value)});
    }catch(error){message(error.message,"error");}
  });
  $("ls-port-form").addEventListener("submit",event=>{
    event.preventDefault();
    try{startJob("/api/lan-scanner/ports",{ip:$("ls-port-ip").value.trim(),ports:parsePorts($("ls-port-list").value),timeoutMs:Number($("ls-port-timeout").value)});}
    catch(error){message(error.message,"error");}
  });
  $("ls-stop").addEventListener("click",stopJob);$("ls-add-selected").addEventListener("click",importSelected);
  $("ls-import-save").addEventListener("click",importResult);
  $("ls-import-dialog").querySelectorAll("[data-close]").forEach(button=>button.addEventListener("click",()=>$("ls-import-dialog").close()));
  document.querySelector('[data-view="lan-scanner-view"]').addEventListener("click",load);
  load();
})();