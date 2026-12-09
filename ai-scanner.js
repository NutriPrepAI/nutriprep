(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const fields = ['calories','protein','carbs','fat','fibre'];
  function install() {
    if (!window.npVault || !window.npAuth || !$('meal')?.onsubmit) { setTimeout(install, 500); return; }
    if ($('npScanner')) return;
    const panel = document.createElement('section');
    panel.id = 'npScanner';
    panel.innerHTML = `<h2>AI Food Scanner</h2><p>Take or upload a meal photo to estimate nutrition.</p><p class="muted">Your photo is sent to Google Gemini through Supabase for analysis. Free-tier data may be used to improve Google services. Avoid private images. Nutrition is estimated.</p><div class="grid"><button type="button" id="npCamera">Take photo</button><button type="button" id="npGallery">Upload photo</button></div><input hidden id="npCameraFile" type="file" accept="image/*" capture="environment"><input hidden id="npGalleryFile" type="file" accept="image/*"><img id="npScanPreview" hidden style="width:100%;max-height:260px;object-fit:contain;border-radius:14px;margin-top:12px"><p id="npScanStatus" role="status"></p><div id="npScanResult"></div><button type="button" id="npScanRun" disabled>Analyse photo</button> <button type="button" id="npScanUse" hidden>Use in food diary</button>`;
    $('quicksection').before(panel);
    let image = '', items = [], mealName = '', generation = 0;
    const status = t => $('npScanStatus').textContent = t;
    const round = n => Math.round(n * 10) / 10;
    function totals() { return Object.fromEntries(fields.map(k => [k,round(items.reduce((s,x)=>s+x[k]*x.grams/x.originalGrams,0))])); }
    function render(notes) {
      const root = $('npScanResult'); root.replaceChildren();
      const heading = document.createElement('h3'); heading.textContent = mealName; root.append(heading);
      const summary = document.createElement('p'); root.append(summary);
      const update = () => { const t = totals(); summary.textContent = `${t.calories} kcal · ${t.protein}g protein · ${t.carbs}g carbs · ${t.fat}g fat · ${t.fibre}g fibre`; $('npScanUse').disabled = !items.some(x=>x.grams>0); };
      items.forEach(item => { const label = document.createElement('label'); label.textContent = item.name + ' — portion (g)'; const input = document.createElement('input'); input.type='number'; input.min='0'; input.max='10000'; input.step='any'; input.value=item.grams; input.oninput=()=>{item.grams=Math.min(10000,Math.max(0,Number(input.value)||0));update();}; label.append(input); root.append(label); });
      const note = document.createElement('p'); note.className='muted'; note.textContent = String(notes || 'Review portions and hidden ingredients before logging.'); root.append(note); update();
    }
    async function choose(file) {
      if (!file) return;
      const seq = ++generation; image=''; items=[]; $('npScanRun').disabled=true; $('npScanUse').hidden=true; $('npScanResult').replaceChildren(); $('npScanPreview').hidden=true; status('Preparing photo...');
      const url=URL.createObjectURL(file);
      try { const im=new Image(); await new Promise((resolve,reject)=>{im.onload=resolve;im.onerror=()=>reject(new Error('Cannot open photo. Try JPEG or PNG.'));im.src=url;}); if(seq!==generation)return; const c=document.createElement('canvas');const scale=Math.min(1,1200/Math.max(im.width,im.height));c.width=Math.max(1,Math.round(im.width*scale));c.height=Math.max(1,Math.round(im.height*scale));c.getContext('2d').drawImage(im,0,0,c.width,c.height);image=c.toDataURL('image/jpeg',.8);$('npScanPreview').src=image;$('npScanPreview').hidden=false;$('npScanRun').disabled=false;status('Photo ready. Tap Analyse photo to send it for AI analysis.'); } catch(e){if(seq===generation)status(e.message);} finally{URL.revokeObjectURL(url);}
    }
    $('npCamera').onclick=()=>$('npCameraFile').click(); $('npGallery').onclick=()=>$('npGalleryFile').click();
    for(const id of ['npCameraFile','npGalleryFile']) $(id).onchange=e=>{choose(e.target.files[0]);e.target.value='';};
    $('npScanRun').onclick=async()=>{ const seq=++generation; $('npScanRun').disabled=true; $('npScanUse').hidden=true; $('npScanResult').replaceChildren(); status('Analysing food...'); try {const s=await window.npAuth.getSession();const response=await fetch(window.NP_CONFIG.url+'/functions/v1/food-scan',{method:'POST',headers:{'Content-Type':'application/json',apikey:window.NP_CONFIG.key,Authorization:'Bearer '+s.access_token},body:JSON.stringify({image:image.split(',')[1],mimeType:'image/jpeg'})});const data=await response.json();if(seq!==generation)return;if(!response.ok)throw new Error(data.error||'Scan failed');if(!Array.isArray(data.items)||!data.items.length)throw new Error('No foods detected');items=data.items.map(x=>{if(!Number.isFinite(x.grams)||x.grams<=0||!fields.every(k=>Number.isFinite(x[k])&&x[k]>=0))throw new Error('Invalid nutrition estimate');return {...x,originalGrams:x.grams};});mealName=String(data.mealName||'AI scanned meal');render(data.notes);$('npScanUse').hidden=false;status('Review your estimated portions.');}catch(e){if(seq===generation)status(e.message);}finally{if(seq===generation)$('npScanRun').disabled=false;}};
    $('npScanUse').onclick=()=>{if(!items.length)return;const t=totals();$('name').value=mealName;$('cal').value=Math.round(t.calories);for(const k of fields.slice(1))$(k).value=t[k];status('Nutrition copied. Review the meal form and tap Add meal to save.');$('meal').scrollIntoView({behavior:'smooth',block:'start'});};
  }
  install();
})();
