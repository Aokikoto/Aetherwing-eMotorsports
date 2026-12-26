import fs from 'node:fs';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {eventSlug} from '../src/lib/schedule-events.mjs';
import {iracingSpecialEvents} from '../src/lib/iracing-special-events.mjs';

const source=fs.readFileSync(new URL('../src/components/RaceCalendar.astro',import.meta.url),'utf8');
const markup=source.slice(source.indexOf('<section'),source.indexOf('<script'));
const script=source.match(/<script define:vars[^>]*>([\s\S]*?)<\/script>/)[1];
const fixture=(league,day,extra={})=>({league,leagueName:league.toUpperCase(),date:`2026-10-${String(day).padStart(2,'0')}`,time:'7:30 PM ET',title:`${league} Race ${day}`,track:`${league} Track ${day}`,round:`ROUND ${day}`,...extra});
const nrrs=[fixture('nrrs',1),fixture('nrrs',17),...Array.from({length:9},(_,i)=>fixture('nrrs',19+i)),fixture('nrrs',23,{offWeek:true,title:'Off week',round:'',time:''}),fixture('nrrs',29,{tbd:true,date:'',title:'Finale date pending'})];
const kmart=[fixture('kmart',2),...Array.from({length:7},(_,i)=>fixture('kmart',19+i))];
// Shuffle deliberately: both views must use chronological order, not source order.
const events=[...nrrs,...kmart].reverse();
const initialResults=[{league:'nrrs',date:nrrs[0].date,title:nrrs[0].title,entries:[{driver:'Fixture',number:'32',finish:1}]}];
const specialEventsJSON=JSON.stringify(iracingSpecialEvents);
const eventLink=event=>`/event/${eventSlug(event)}/`;
const organizerLinks=iracingSpecialEvents.map(eventLink);
assert.equal(organizerLinks.length,34,'The iRacing poster contains 34 event windows');
assert.equal(new Set(organizerLinks).size,34,'Each organizer event has a distinct detail page');
for(const mode of ['seed','cached','event']){
  const dom=new JSDOM(markup,{url:'https://aetherwing.net/schedule/',runScripts:'outside-only'});
  const w=dom.window,$=selector=>w.document.querySelector(selector);
  try{
    const RealDate=w.Date;
    let now=RealDate.parse('2026-10-18T12:00:00Z');
    w.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[now]));}static now(){return now;}};
    let clockTick;w.setInterval=fn=>{clockTick=fn;return 1;};
    const payload={'schedule-events':events,results:initialResults};
    if(mode==='cached')w.__AETHERWING_CONTENT__=payload;
    w.eval(`const initial=${JSON.stringify(mode==='seed'?events:[])},initialResults=${JSON.stringify(mode==='seed'?initialResults:[])},specialEvents=${specialEventsJSON};\n${script}`);
    const publish=data=>w.dispatchEvent(new w.CustomEvent('aetherwing:content',{detail:data}));
    if(mode==='event')publish(payload);
    const rows=()=>Array.from(w.document.querySelectorAll('[data-calendar-list] .aw-calendar__event'));
    const select=league=>$(`[data-series="${league}"]`).click();
    const toggle=()=> $('[data-calendar-toggle]').click();
    assert.equal(rows().length,5,`${mode}: default is next five across all programs`);
    assert.equal($('[data-calendar-toggle]').getAttribute('aria-expanded'),'false');
    select('nrrs');
    assert.equal(rows().length,5);
    assert.ok(rows().every(row=>row.querySelector('small').textContent.startsWith('NRRS')));
    assert.equal(rows()[0].querySelector('strong').textContent,'nrrs Track 19');
    assert.equal(rows()[4].querySelector('strong').textContent,'nrrs Track 23');
    const nextHero=$('[data-calendar-hero]').textContent;
    toggle();
    assert.equal($('[data-calendar-toggle]').getAttribute('aria-expanded'),'true');
    assert.equal($('[data-calendar-toggle]').textContent,'Show next 5');
    assert.match($('[data-calendar-heading]').textContent,/NRRS · FULL SCHEDULE/);
    assert.equal(rows().length,nrrs.length,`${mode}: full includes every selected-league entry`);
    assert.equal($('[data-calendar-hero]').textContent,nextHero,'Full view must retain the next-race countdown');
    assert.equal(rows()[0].querySelector('b').textContent,'RESULTS →');
    assert.equal(rows()[0].getAttribute('href'),`/event/${eventSlug(nrrs[0])}/`);
    assert.equal(rows()[1].querySelector('b').textContent,'COMPLETED');
    assert.ok(rows()[0].querySelector('span').textContent.includes('2026'),'Full dates include the year');
    const offWeek=rows().find(row=>row.querySelector('b').textContent==='OFF WEEK');
    assert.ok(offWeek);assert.equal(offWeek.tagName,'DIV','Off weeks must not link to nonexistent event pages');
    assert.match(rows().at(-1).textContent,/DATE TBD/,'Undated rounds appear last');
    const first=rows()[0];first.focus();clockTick();
    assert.equal(rows()[0],first,'Timer ticks must retain existing links and keyboard focus');
    assert.equal(w.document.activeElement,first);
    select('kmart');assert.equal(rows().length,kmart.length,'Full view follows the selected league');
    assert.ok(rows().every(row=>row.querySelector('small').textContent.startsWith('KMART')));
    select('all');assert.equal(rows().length,events.length);
    select('nrrs');toggle();assert.equal(rows().length,5,'Collapse restores next five for the current league');
    assert.ok(rows().every(row=>row.querySelector('small').textContent.startsWith('NRRS')));

    // Publishing changes to a track/time must refresh the list even if the
    // event's stable date and title did not change.
    const updated=structuredClone(events),edited=updated.find(event=>event.league==='nrrs'&&event.date==='2026-10-19');
    edited.track='Live & Updated Raceway';edited.time='9:00 PM ET';
    publish({'schedule-events':updated});
    assert.equal(rows()[0].querySelector('strong').textContent,'Live & Updated Raceway');
    assert.match(rows()[0].querySelector('em').textContent,/9:00 PM ET/);
    assert.match($('[data-calendar-hero]').textContent,/Live & Updated Raceway/);
    assert.match($('[data-calendar-hero]').textContent,/9:00 PM ET/);
    toggle();
    publish({results:[...initialResults,{league:'nrrs',date:edited.date,title:edited.title,entries:[]}]});
    assert.equal(rows().find(row=>row.querySelector('strong').textContent===edited.track).querySelector('b').textContent,'RESULTS →','Published results update full-view status immediately');
    assert.match($('[data-calendar-hero]').textContent,/nrrs Track 20/,'Results still advance the next-race hero');

    toggle();publish({'schedule-events':events.filter(event=>event.league==='nrrs'&&event.date&&event.date<'2026-10-18')});
    assert.equal(rows().length,0,'A completed season has no upcoming races');
    $('[data-calendar-open-full]').click();assert.equal(rows().length,2,'Completed-season action opens the full calendar');
    assert.equal($('[data-calendar-toggle]').getAttribute('aria-expanded'),'true');
    publish({'schedule-events':[nrrs.at(-1)]});assert.equal(rows().length,1);assert.match($('[data-calendar-hero]').textContent,/DATE TBD/);
    assert.ok(!w.document.body.textContent.includes('NaN'),'An undated-only league must not show a broken countdown');
    publish({'schedule-events':[]});assert.equal(rows().length,0);assert.match($('[data-calendar-list]').textContent,/No events have been published/);
    assert.ok(!w.document.body.textContent.includes('NaN'));

    assert.equal($('[data-calendar-iracing]'),null,'The iRacing entries use the regular calendar list');
    assert.ok($('[data-series="iracing"]'),`${mode}: an empty publication still offers the iRacing calendar`);
    const windowRows=()=>rows().filter(row=>row.classList.contains('aw-calendar__event--window'));
    const windowLinks=()=>windowRows().map(row=>row.getAttribute('href'));
    select('iracing');
    assert.equal(w.location.pathname,'/schedule/iracing/');
    assert.equal($('[data-series="iracing"]').getAttribute('aria-pressed'),'true');
    assert.equal(rows().length,34,`${mode}: Full Schedule contains every organizer event`);
    assert.deepEqual(windowLinks(),organizerLinks,'Organizer windows appear once in chronological order and link to details');
    for(const [title,window] of [
      ['Texas 8 Hour',/Apr\s+30\s*[–-]\s*May\s+2/i],
      ['Firecracker 400',/Jun\s+29\s*[–-]\s*Jul\s+5/i],
      ['6 Hours of Road America',/Jul\s+30\s*[–-]\s*Aug\s+1/i],
    ]){
      const row=windowRows().find(row=>row.textContent.includes(title));
      assert.match(row?.textContent??'',window,`${title} displays both months in its event window`);
    }
    assert.match(windowRows()[0].textContent,/Daytona International Speedway/);
    assert.match(windowRows()[0].textContent,/LMP3, GT4, TCR, MX-5/);
    assert.match(windowRows()[1].textContent,/Team Event/i);
    toggle();
    assert.deepEqual(windowLinks(),organizerLinks.slice(0,5),'Upcoming shows the next five organizer events');
    const hero=$('[data-calendar-hero]');
    assert.match(hero.textContent,/Roar/);
    assert.match(hero.textContent,/Jan\s+15\s*[–-]\s*16/i);
    assert.equal(hero.querySelector('[data-calendar-clock]').textContent,'EVENT WINDOW');
    assert.equal(hero.querySelector(`a[href="${organizerLinks[0]}"]`)?.tagName,'A','The organizer hero links to the same event as the first row');
    assert.doesNotMatch(hero.textContent,/\b(?:LIVE|\d{1,2}:\d{2}\s*(?:AM|PM))\b/i,'Organizer windows have no invented session start');
    toggle();
    const [firstWindow,secondWindow]=iracingSpecialEvents;
    const existingIRacing=fixture('iracing',20);
    const duplicateByDate={...existingIRacing,date:firstWindow.date,title:firstWindow.title};
    const duplicateByRoute=fixture('iracing',21,{routeId:secondWindow.routeId});
    publish({'schedule-events':[...events,existingIRacing,duplicateByDate,duplicateByRoute]});
    assert.equal(rows().length,35,'Published iRacing records remain alongside deduplicated organizer windows');
    assert.deepEqual(windowLinks(),organizerLinks,'An existing publication cannot duplicate organizer event windows');
    publish({'schedule-events':events});
    assert.equal(rows().length,34,'Team events stay outside the iRacing filter');
    assert.equal($('[data-series="iracing"]').getAttribute('aria-pressed'),'true','An older publication cannot remove the selected iRacing filter');
    assert.deepEqual(windowLinks(),organizerLinks,'An older publication cannot hide the organizer calendar');

    toggle();
    now=RealDate.parse('2027-01-16T23:59:59-05:00');clockTick();
    assert.equal(windowLinks()[0],organizerLinks[0],'The current event remains upcoming through its final Eastern day');
    assert.equal(hero.querySelector('[data-calendar-state]').textContent,'WINDOW OPEN','An open organizer window uses its calendar status');
    assert.equal(hero.querySelector('[data-calendar-clock]').textContent,'NOW');
    now=RealDate.parse('2027-01-17T00:00:00-05:00');clockTick();
    assert.equal(windowLinks()[0],organizerLinks[1],'The next event takes over at midnight Eastern after the window');
    assert.match(hero.textContent,/Daytona 24/);
    select('kmart');assert.equal(windowLinks().length,0,'The organizer events stay outside team programs');
    select('all');assert.equal(windowLinks().length,0,'The organizer events stay outside All Programs');
  }finally{w.close();}
}
const waitFor=async(predicate,label)=>{
  for(let attempt=0;attempt<100;attempt++){if(predicate())return;await new Promise(resolve=>setTimeout(resolve,10));}
  assert.fail(label);
};
const legacyIRacingPath='/schedule/#iracing-special-events-2027';
for(const mode of ['seed','cached','event']){
  for(const [path,league,full] of [
    ['/schedule/kmart#full','kmart',true],['/schedule/kmart/?from=fixture#full','kmart',true],['/schedule/kmart/','kmart',false],
    ['/schedule/nrrs/#full','nrrs',true],['/schedule/#full','all',true],['/schedule/#main','all',false],
    ['/schedule/iracing/','iracing',false],['/schedule/iracing/#full','iracing',true],[legacyIRacingPath,'iracing',true]
  ]){
    const link=new URL(path,'https://aetherwing.net');
    const dom=new JSDOM(`<link rel="canonical" href="${link.origin}${link.pathname}">${markup}`,{url:link.href,runScripts:'outside-only'});
    const w=dom.window,$=selector=>w.document.querySelector(selector);
    try{
      const RealDate=w.Date,now=RealDate.parse('2026-10-18T12:00:00Z');
      w.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[now]));}static now(){return now;}};
      let clockTick;w.setInterval=fn=>{clockTick=fn;return 1;};
      const payload={'schedule-events':events,results:initialResults};
      if(mode==='cached')w.__AETHERWING_CONTENT__=payload;
      w.eval(`const initial=${JSON.stringify(mode==='seed'?events:[])},initialResults=${JSON.stringify(mode==='seed'?initialResults:[])},specialEvents=${specialEventsJSON};\n${script}`);
      const publish=()=>w.dispatchEvent(new w.CustomEvent('aetherwing:content',{detail:payload}));
      if(mode==='event')publish();
      const selected=()=>$('[data-series][aria-pressed="true"]')?.dataset.series;
      const expanded=()=>$('[data-calendar-toggle]').getAttribute('aria-expanded')==='true';
      assert.equal(selected(),league,`${mode}: ${path} opens the linked league`);
      assert.equal(expanded(),full,`${mode}: fragment selects full/default view`);
      const count=w.document.querySelectorAll('[data-calendar-list] .aw-calendar__event').length;
      const windowRows=()=>w.document.querySelectorAll('[data-calendar-list] .aw-calendar__event--window').length;
      const expectedWindows=league==='iracing'?(full?34:5):0;
      const expectedRows=expectedWindows||(full?(league==='all'?events.length:events.filter(event=>event.league===league).length):5);
      assert.equal(count,expectedRows);
      assert.equal(windowRows(),expectedWindows,`${mode}: ${path} shows organizer rows only in iRacing`);
      const initialLocation=w.location.href;
      if(path!==legacyIRacingPath)assert.equal(initialLocation,link.href,'Loading preserves the shared URL');
      const initialLength=w.history.length;clockTick();publish();
      $(`[data-series="${league}"]`).click();
      assert.equal(w.history.length,initialLength,'Clock ticks and live publications must not create navigation entries');
      assert.equal(w.location.href,initialLocation,'Live hydration retains the active URL');
      assert.equal(windowRows(),expectedWindows,'Live hydration preserves organizer calendar visibility');
      $('[data-series="nrrs"]').click();
      const beforeToggle=w.location.href;
      assert.equal(w.location.pathname,'/schedule/nrrs/');assert.equal(w.location.hash,full?'#full':'');
      assert.equal(w.location.search,link.search,'Navigating calendar views preserves query parameters');
      assert.equal($('link[rel="canonical"]').href,'https://aetherwing.net/schedule/nrrs/');
      $('[data-calendar-toggle]').click();
      const afterToggle=w.location.href;assert.equal(w.location.hash,full?'':'#full');
      w.history.back();await waitFor(()=>w.location.href===beforeToggle&&expanded()===full,'Back must restore league and view');
      assert.equal(selected(),'nrrs');
      w.history.forward();await waitFor(()=>w.location.href===afterToggle&&expanded()===!full,'Forward must restore league and view');
      // Editing only the fragment must update the existing page too.
      w.location.hash=expanded()?'':'full';
      await waitFor(()=>expanded()===full,'Changing the fragment must select the corresponding view');
      $('[data-series="all"]').click();assert.equal(w.location.pathname,'/schedule/');assert.equal(expanded(),full);
    }finally{w.close();}
  }
}
console.log('PASS: next-five/full league schedules, iRacing event windows and rollover, shareable URLs, fragment/history restoration, complete seasons, off weeks, TBD dates, stable links, focus, and seed/cached/live updates.');

// Replay the December refresh through the browser's real publication path.
{
  const {applyPublication}=await import('../src/lib/published-content.mjs');
  const season=JSON.parse(fs.readFileSync(new URL('../src/data/schedule-events.json',import.meta.url))).filter(e=>e.league==='kmart');
  const stale=season.map((race,i)=>i<13?race:{...race,date:new Date(Date.parse('2026-11-23')+(i-13)*604800000).toISOString().slice(0,10)});
  const dom=new JSDOM(markup,{url:'https://aetherwing.net/schedule/kmart/',runScripts:'outside-only'});
  const {window:w}=dom;
  try{
    const now=Date.parse('2026-12-26T12:00:00Z');
    w.Date=class extends Date{constructor(...args){super(...(args.length?args:[now]));}static now(){return now;}};
    w.eval(`const initial=${JSON.stringify(season)},initialResults=[],specialEvents=${specialEventsJSON};\n${script}`);
    const hero=()=>w.document.querySelector('[data-calendar-hero]').textContent;
    assert.match(hero(),/New Hampshire/i);
    for(const state of ['cached','published']){
      applyPublication({state,datasets:{'schedule-events':stale,results:[],standings:[]}},{},{window:w,document:w.document});
      assert.match(hero(),/New Hampshire/i,state+' must retain Round 13');
      assert.deepEqual(w.__AETHERWING_CONTENT__['schedule-events'],season);
    }
  }finally{w.close();}
}
