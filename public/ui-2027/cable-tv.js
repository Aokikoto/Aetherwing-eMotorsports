// Aetherwing 2027 season UI — "Cable TV" broadcast overlay (PREVIEW ONLY).
// Loaded only when the page was opened with ?ui2027=1 (see the gate in
// src/layouts/Base.astro). It never turns itself on for normal visitors.
// The overlay sits on top of whatever seasonal / holiday theme is active and
// takes its colours from the --season-* variables, so every theme still shows.
(()=>{
  const root=document.documentElement;
  if(root.dataset.ui2027!=='cable'||window.__AW_UI_2027__)return;
  window.__AW_UI_2027__=true;
  const reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const framed=window.top!==window;
  const clean=(s)=>String(s||'').replace(/\s+/g,' ').trim();

  const channelName=()=>{
    const path=location.pathname.replace(/\/+$/,'');
    if(!path)return 'HOME';
    const first=path.split('/').filter(Boolean)[0]||'';
    return first.replace(/-/g,' ').toUpperCase().slice(0,18);
  };

  function build(){
    if(document.querySelector('.aw27-tv'))return;
    const tv=document.createElement('div');
    tv.className='aw27-tv';
    tv.setAttribute('aria-hidden','true');
    tv.innerHTML=
      '<div class="aw27-tv__crt"></div>'+
      '<div class="aw27-tv__roll"></div>'+
      '<canvas class="aw27-tv__snow" width="160" height="90"></canvas>'+
      '<div class="aw27-tv__osd"><b>CH 27</b><span></span></div>'+
      '<div class="aw27-tv__bug"><img src="/images/brand/aetherwing-logo.png" alt="" width="96" height="27" decoding="async"><b>2027</b></div>'+
      '<div class="aw27-tv__ticker"><span class="aw27-tv__flag"><b>AETHERWING</b><small>2027</small></span><div class="aw27-tv__crawl"><p></p></div><span class="aw27-tv__clock"><b>--:--</b><small>ET</small></span></div>';
    document.body.appendChild(tv);
    tv.querySelector('.aw27-tv__osd span').textContent=channelName();

    if(!framed){
      const exit=document.createElement('a');
      exit.className='aw27-exit';
      const url=new URL(location.href);url.searchParams.set('ui2027','0');
      exit.href=url.pathname+url.search+url.hash;
      exit.innerHTML='<span>2027 UI preview</span><b>Exit</b>';
      exit.setAttribute('aria-label','Exit the 2027 season UI preview');
      document.body.appendChild(exit);
    }

    changeChannel(tv);
    startClock(tv.querySelector('.aw27-tv__clock b'));
    startCrawl(tv.querySelector('.aw27-tv__crawl'));
  }

  // "Channel change": a short burst of static the first time per tab, then the
  // on-screen display (channel number + page) on every page, like a cable box.
  function changeChannel(tv){
    const osd=tv.querySelector('.aw27-tv__osd');
    const snow=tv.querySelector('.aw27-tv__snow');
    let seen=false;
    try{seen=!framed&&sessionStorage.getItem('aw-ui-2027-tuned')==='1';if(!framed)sessionStorage.setItem('aw-ui-2027-tuned','1');}catch{}
    if(reduce?.matches){osd.classList.add('is-on');setTimeout(()=>osd.classList.remove('is-on'),2600);return;}
    if(!seen&&snow.getContext){
      const ctx=snow.getContext('2d'),img=ctx.createImageData(160,90),data=img.data;
      const end=performance.now()+520;snow.classList.add('is-on');
      const tick=(now)=>{
        for(let i=0;i<data.length;i+=4){const v=Math.random()*255|0;data[i]=data[i+1]=data[i+2]=v;data[i+3]=255;}
        ctx.putImageData(img,0,0);
        if(now<end)requestAnimationFrame(tick);else{snow.classList.remove('is-on');snow.classList.add('is-done');}
      };
      requestAnimationFrame(tick);
    }else{tv.classList.add('is-rolling');setTimeout(()=>tv.classList.remove('is-rolling'),700);}
    setTimeout(()=>osd.classList.add('is-on'),seen?60:420);
    setTimeout(()=>osd.classList.remove('is-on'),seen?2600:3200);
  }

  function startClock(el){
    const fmt=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'numeric',minute:'2-digit'});
    const draw=()=>{el.textContent=fmt.format(new Date());};
    draw();setInterval(draw,15000);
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
      const items=crawlItems(),text=items.join('   ◆   ');
      if(text===last)return;last=text;
      p.textContent=`${text}   ◆   `;
      if(reduce?.matches){box.classList.add('is-static');return;}
      requestAnimationFrame(()=>{const w=p.scrollWidth+box.clientWidth;p.style.setProperty('--crawl-from',`${box.clientWidth}px`);p.style.setProperty('--crawl-dur',`${Math.max(18,w/70).toFixed(1)}s`);p.classList.remove('is-moving');void p.offsetWidth;p.classList.add('is-moving');});
    };
    render();setTimeout(render,2500);setInterval(render,20000);
    reduce?.addEventListener?.('change',()=>{last='';box.classList.toggle('is-static',reduce.matches);render();});
  }

  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build,{once:true});else build();
})();
