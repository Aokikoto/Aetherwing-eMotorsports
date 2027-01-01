// Aetherwing 2027 season UI — "Cable TV" broadcast look.
// Loaded by the gate in src/layouts/Base.astro: on for everyone from
// Jan 1, 2027 (Eastern Time), or with ?ui2027=1 before that.
// The overlay sits on top of whatever seasonal / holiday theme is active and
// takes its colours from the --season-* variables, so every theme still shows.
(()=>{
  const root=document.documentElement;
  if(root.dataset.ui2027!=='cable'||window.__AW_UI_2027__)return;
  window.__AW_UI_2027__=true;
  const reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const framed=window.top!==window;
  const clean=(s)=>String(s||'').replace(/\s+/g,' ').trim();

  function build(){
    if(document.querySelector('.aw27-tv'))return;
    const tv=document.createElement('div');
    tv.className='aw27-tv';
    tv.setAttribute('aria-hidden','true');
    tv.innerHTML=
      '<div class="aw27-tv__crt"></div>'+
      '<canvas class="aw27-tv__snow" width="160" height="90"></canvas>'+
      '<div class="aw27-tv__ticker"><span class="aw27-tv__date"></span><div class="aw27-tv__crawl"><p></p></div><span class="aw27-tv__clock"></span></div>';
    document.body.appendChild(tv);

    // The Exit key only makes sense while this is a preview (before the
    // launch date); once it is the site's look for everyone it is not shown.
    if(!framed&&root.dataset.ui2027Live!=='true'){
      const exit=document.createElement('a');
      exit.className='aw27-exit';
      const url=new URL(location.href);url.searchParams.set('ui2027','0');
      exit.href=url.pathname+url.search+url.hash;
      exit.innerHTML='<span>2027 UI preview</span><b>Exit</b>';
      exit.setAttribute('aria-label','Exit the 2027 season UI preview');
      document.body.appendChild(exit);
      root.dataset.aw27Exit='';
    }

    changeChannel(tv);
    startClock(tv.querySelector('.aw27-tv__date'),tv.querySelector('.aw27-tv__clock'));
    startCrawl(tv.querySelector('.aw27-tv__crawl'));
    if('ResizeObserver' in window)setupScrollers();
  }

  // A short burst of static the first time per tab, like tuning in.
  function changeChannel(tv){
    const snow=tv.querySelector('.aw27-tv__snow');
    let seen=false;
    try{seen=!framed&&sessionStorage.getItem('aw-ui-2027-tuned')==='1';if(!framed)sessionStorage.setItem('aw-ui-2027-tuned','1');}catch{}
    if(seen||reduce?.matches||!snow.getContext)return;
    const ctx=snow.getContext('2d'),img=ctx.createImageData(160,90),data=img.data;
    const end=performance.now()+480;snow.classList.add('is-on');
    const tick=(now)=>{
      for(let i=0;i<data.length;i+=4){const v=Math.random()*255|0;data[i]=data[i+1]=data[i+2]=v;data[i+3]=255;}
      ctx.putImageData(img,0,0);
      if(now<end)requestAnimationFrame(tick);else snow.classList.remove('is-on');
    };
    requestAnimationFrame(tick);
  }

  // Character-generator date and clock (Eastern Time, with seconds).
  function startClock(dateEl,clockEl){
    const tz='America/New_York';
    const day=new Intl.DateTimeFormat('en-US',{timeZone:tz,weekday:'short',month:'short',day:'numeric'});
    const time=new Intl.DateTimeFormat('en-US',{timeZone:tz,hour:'numeric',minute:'2-digit',second:'2-digit'});
    const draw=()=>{const now=new Date();const d=Object.fromEntries(day.formatToParts(now).map((x)=>[x.type,x.value]));dateEl.textContent=`${d.weekday} ${d.month} ${d.day}`.toUpperCase();clockEl.textContent=`${time.format(now)} ET`;};
    draw();setInterval(draw,1000);
  }

  // The crawl only repeats text that is already on the page (seasonal banner,
  // the published next-race chip, the page title) — nothing is invented here.
  function crawlItems(){
    const items=['AETHERWING eMOTORSPORTS'];
    const banner=document.querySelector('[data-season-banner]');
    if(banner&&!banner.hidden){const t=clean(banner.querySelector('[data-season-title]')?.textContent),s=clean(banner.querySelector('[data-season-subtitle]')?.textContent);if(t)items.push(s?`${t} · ${s}`:t);}
    const chip=document.querySelector('[data-race-chip]');
    if(chip&&!/loading|unavailable/i.test(chip.dataset.scheduleState||'')){const t=clean(chip.textContent);if(t&&!/unavailable|loading/i.test(t))items.push(`ON TRACK · ${t}`);}
    const h1=clean(document.querySelector('main h1')?.textContent);
    if(h1)items.push(`NOW SHOWING · ${h1}`);
    const tag=clean(document.querySelector('.ux-footer__inner p')?.textContent);
    if(tag)items.push(tag);
    return [...new Set(items.map((s)=>s.toUpperCase()))];
  }
  function startCrawl(box){
    const p=box.querySelector('p');let last='';
    const render=()=>{
      const items=crawlItems(),text=items.join('   ·   ');
      if(text===last)return;last=text;
      p.textContent=`${text}   ·   `;
      if(reduce?.matches){box.classList.add('is-static');return;}
      requestAnimationFrame(()=>{const w=p.scrollWidth+box.clientWidth;p.style.setProperty('--crawl-from',`${box.clientWidth}px`);p.style.setProperty('--crawl-dur',`${Math.max(18,w/90).toFixed(1)}s`);p.classList.remove('is-moving');void p.offsetWidth;p.classList.add('is-moving');});
    };
    render();setTimeout(render,2500);setInterval(render,20000);
    reduce?.addEventListener?.('change',()=>{last='';box.classList.toggle('is-static',reduce.matches);render();});
  }


  // Sideways selector rows (schedule programs, championship and lineup
  // filters) can hold more choices than fit. Fade the cut-off edge and add
  // arrow keys so it is obvious there is more to either side.
  function setupScrollers(){
    const sel='.aw-calendar__filters,.championship-filter,.aw-lineup__filters';
    const seen=new WeakSet();
    const attach=(row)=>{
      if(seen.has(row)||!row.parentNode)return;seen.add(row);
      // Pinned (position: sticky) rows are left in place so they keep pinning
      // and following the header; they get the edge fade only.
      const pinned=getComputedStyle(row).position==='sticky';
      let left=null,right=null;
      if(!pinned){
        const host=document.createElement('div');host.className='aw27-scroller';
        row.parentNode.insertBefore(host,row);host.appendChild(row);
        const label=row.getAttribute('aria-label')||'choices';
        const mk=(dir)=>{const btn=document.createElement('button');btn.type='button';btn.className=`aw27-scroller__btn aw27-scroller__btn--${dir}`;btn.setAttribute('aria-label',`Scroll ${label.toLowerCase()} ${dir}`);btn.innerHTML=dir==='left'?'&#9664;':'&#9654;';btn.hidden=true;
          btn.addEventListener('click',()=>row.scrollBy({left:(dir==='left'?-1:1)*Math.max(160,row.clientWidth*.8),behavior:reduce?.matches?'auto':'smooth'}));host.appendChild(btn);return btn;};
        left=mk('left');right=mk('right');
      }
      const update=()=>{const max=row.scrollWidth-row.clientWidth;const atStart=row.scrollLeft<=12,atEnd=row.scrollLeft>=max-12,over=max>12;
        row.dataset.aw27More=!over?'none':atStart?'right':atEnd?'left':'both';
        if(left){left.hidden=!over||atStart;right.hidden=!over||atEnd;}};
      row.addEventListener('scroll',update,{passive:true});
      new ResizeObserver(update).observe(row);
      new MutationObserver(update).observe(row,{childList:true,subtree:true});
      update();
    };
    const scan=()=>document.querySelectorAll(sel).forEach(attach);
    scan();
    new MutationObserver(scan).observe(document.querySelector('main')||document.body,{childList:true,subtree:true});
  }

  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build,{once:true});else build();
})();
