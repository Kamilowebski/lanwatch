(() => {
  // layout.js is a separate deferred script; app.js helpers are module-scoped.
  function readPreference(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function savePreference(key, value) {
    try { localStorage.setItem(key, value); } catch { /* Preferences are optional. */ }
  }
  document.getElementById('monitor-inline-settings').append(document.getElementById('monitor-settings-form'));
  const monitorShortcut=document.createElement('button');monitorShortcut.type='button';monitorShortcut.className='monitor-action';monitorShortcut.textContent='Otwórz sterowanie monitorem';
  monitorShortcut.addEventListener('click',()=>{document.querySelector('[data-view="monitor-view"]').click();document.querySelector('.monitor-options').open=true;document.querySelector('.monitor-advanced').open=true;document.getElementById('monitor-interval').focus();});
  document.getElementById('settings-monitor').append(monitorShortcut);

  const machineDetails=document.getElementById('device-details-dialog');
  let backdropPress=false;
  const outsideDetails=event=>{const r=machineDetails.getBoundingClientRect();return event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom;};
  machineDetails.addEventListener('pointerdown',event=>{backdropPress=event.target===machineDetails&&outsideDetails(event);});
  machineDetails.addEventListener('click',event=>{if(backdropPress&&event.target===machineDetails&&outsideDetails(event))machineDetails.close();backdropPress=false;});
  machineDetails.addEventListener('close',()=>{backdropPress=false;});

  for(const panel of document.querySelectorAll('#inventory-view .inventory-panel, #monitor-view .monitor-panel')){
    const legend=document.createElement('p');legend.className='status-color-legend';
    for(const [state,label] of [['unchecked','Niesprawdzone'],['checking','Sprawdzanie'],['online','Online'],['offline','Brak odpowiedzi'],['unknown','Nieustalony'],['mixed','Różne wyniki w grupie'],['disabled','Ping wyłączony'],['disabled','Ping wyłączony']]){
      const item=document.createElement('span');item.dataset.tone=state;item.textContent=label;legend.append(item);
    }
    const help=document.createElement('details');help.className='status-help disclosure';help.open=true;
    const summary=document.createElement('summary');summary.textContent='Legenda statusów';help.append(summary,legend);
    const footer=panel.querySelector('.table-footer');if(footer)footer.after(help);else panel.append(help);
  }
  const filterIds=['filter-category','filter-location','filter-status','inventory-tag-filter','inventory-problem-groups'];
  function updateFilterSummary(){
    const count=filterIds.filter(id=>{const input=document.getElementById(id);return input.type==='checkbox'?input.checked:!!input.value;}).length;
    document.getElementById('filter-summary').textContent=count?`Aktywne: ${count}`:'Wszystkie maszyny';
  }
  document.getElementById('inventory-filters').addEventListener('change',updateFilterSummary);
  document.getElementById('clear-inventory-filters').addEventListener('click',()=>{
    for(const id of filterIds){const input=document.getElementById(id);if(input.type==='checkbox')input.checked=false;else input.value='';input.dispatchEvent(new Event('change',{bubbles:true}));}
    updateFilterSummary();
  });
  // Refreshes and saved views can change filter values without input events.
  new MutationObserver(updateFilterSummary).observe(document.getElementById('device-list'),{childList:true});
  updateFilterSummary();
  const view=document.getElementById('settings-view');
  const nav=view.querySelector('.settings-section-nav'),grid=view.querySelector('.settings-grid');
  const cards=[...grid.querySelectorAll(':scope > .settings-card')];
  const layout=document.createElement('div');layout.className='settings-workspace';
  nav.before(layout);layout.append(nav,grid);
  function select(id,focus=false){
    const card=cards.find(item=>item.id===id);if(!card)return;
    cards.forEach(item=>{item.hidden=item!==card;});
    nav.querySelectorAll('a').forEach(link=>{
      if(link.hash===`#${id}`)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
    });
    savePreference('lanwatch-settings-section',id);
    if(focus){const heading=card.querySelector('h2');heading.tabIndex=-1;heading.focus({preventScroll:true});}
  }
  nav.addEventListener('click',event=>{
    const link=event.target.closest('a');if(!link)return;
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    event.preventDefault();select(link.hash.slice(1),true);
    history.replaceState(null,'',location.pathname+location.search);
  });
  document.querySelectorAll('.main-nav-button').forEach(button=>button.addEventListener('click',()=>{
    if(button.dataset.view!=='settings-view' && cards.some(card=>location.hash===`#${card.id}`)) {
      history.replaceState(null,'',location.pathname+location.search);
    }
  }));
  function openLinkedSection(){
    const id=location.hash.slice(1);
    if(!cards.some(card=>card.id===id))return;
    select(id);
    if(view.classList.contains('d-none'))document.querySelector('[data-view="settings-view"]').click();
  }
  window.addEventListener('hashchange',openLinkedSection);
  const requested=location.hash.slice(1)||readPreference('lanwatch-settings-section');
  select(cards.some(card=>card.id===requested)?requested:'settings-monitor');
  openLinkedSection();
})();
