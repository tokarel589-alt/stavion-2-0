(function(){
  'use strict';
  const KEY = 'stavion_config_v1';
  const $ = id => document.getElementById(id);

  // viditelné v konzoli pro kontrolu, že se skript načetl
  window.__stavion = { build: new Date().toISOString() };
  console.log('stavion_db.js loaded', window.__stavion.build);

  function storageOK(){
    try{ const x='__stavion_test__'; localStorage.setItem(x,'1'); localStorage.removeItem(x); return true; }
    catch(e){ return false; }
  }

  const num = v => {
    if(v==null || v==='') return null;
    const x = parseFloat(String(v).replace(',', '.'));
    return Number.isFinite(x) ? +x.toFixed(2) : null;
  };
  const fmt = v => (typeof v==='number' && Number.isFinite(v)) ? v.toFixed(2) : null;
  const toast = msg => { const t=$('toast'); t.textContent=msg; t.classList.add('show'); setTimeout(()=>t.classList.remove('show'),1400); };

  function renderSaved(obj){
    $('v_km').textContent    = fmt(obj.kmPrice)!=null   ? fmt(obj.kmPrice)   + ' Kč/km'  : '—';
    $('v_sleep').textContent = fmt(obj.sleepPrice)!=null? fmt(obj.sleepPrice)+ ' Kč/noc' : '—';
    $('v_updated').textContent = obj.updated ? new Date(obj.updated).toLocaleString('cs-CZ') : '—';
  }

  function load(){
    let obj={};
    try{ const raw=localStorage.getItem(KEY); obj = raw ? JSON.parse(raw) : {}; }
    catch(e){ obj={}; }
    if(obj.kmPrice!=null)    $('kmPrice').value    = obj.kmPrice;
    if(obj.sleepPrice!=null) $('sleepPrice').value = obj.sleepPrice;
    renderSaved(obj);
  }

  function save(){
    if(!storageOK()){ $('warn').style.display='block'; toast('⚠️ localStorage je zablokované'); return; }
    const obj = {
      kmPrice:    num($('kmPrice').value),
      sleepPrice: num($('sleepPrice').value),
      updated: new Date().toISOString()
    };
    try{ localStorage.setItem(KEY, JSON.stringify(obj)); }
    catch(e){ toast('⚠️ Uložení se nepovedlo'); return; }
    renderSaved(obj);
    toast('Uloženo ✔');
  }

  function init(){
    $('v_build').textContent = new Date().toISOString().slice(0,19).replace('T',' ');
    if(!storageOK()) $('warn').style.display='block';
    $('saveBtn').addEventListener('click', save, false);
    $('loadBtn').addEventListener('click', load, false);
    ['kmPrice','sleepPrice'].forEach(id=>{
      const el=$(id);
      el.addEventListener('input', ()=> renderSaved({
        kmPrice:    num($('kmPrice').value),
        sleepPrice: num($('sleepPrice').value),
        updated: new Date().toISOString()
      }));
      el.addEventListener('change', save);
      el.addEventListener('blur', save);
    });
    load();
  }

  // zajistí spuštění v každém prohlížeči
  document.addEventListener('DOMContentLoaded', init);
  window.addEventListener('load', init);
})();
