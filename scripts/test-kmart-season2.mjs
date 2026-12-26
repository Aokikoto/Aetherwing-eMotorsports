import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { season, checkpoints, latest, transferIndex, math, chartModel, valueAt, raceNumber, presets, storySlug } from '../src/lib/kmart-season2.mjs';
const require=createRequire(import.meta.url);
const seed=require('../netlify/lib/_content.cjs').seeds();
const {mergeCanonical}=require('../netlify/lib/_site-data.cjs')._test;
assert.equal(checkpoints.length,11);
assert.equal(checkpoints.filter(p=>!p.isAdministrativeTransfer).length,10);
assert.equal(checkpoints.filter(p=>p.isAdministrativeTransfer).length,1);
assert.equal(transferIndex,8);assert.equal(raceNumber(7),8);assert.equal(raceNumber(8),8);assert.equal(raceNumber(10),10);
assert.equal(latest.haileyOfficial,606);assert.equal(latest.haileyRaceEarned,296);assert.equal(season.transferPoints,310);
assert.equal(latest.haileyOfficial,latest.haileyRaceEarned+season.transferPoints);
assert.equal(checkpoints[8].haileyOfficial-checkpoints[7].haileyOfficial,310);
assert.equal(checkpoints[8].haileyRaceEarned,checkpoints[7].haileyRaceEarned);
assert.equal(latest.haileyOfficial-checkpoints[8].haileyOfficial,73);
assert.equal(latest.will-checkpoints[8].will,37);
assert.equal(math.lead,281);assert.equal(math.remainingMaximum,455);assert.equal(125+455,580);assert.ok(580<606);
assert.deepEqual([1,2,3,4].map(math.thresholdAfter),[391,326,261,196]);
assert.ok(math.lead+season.maximumRacePoints<math.thresholdAfter(1),'Iowa cannot produce an outright clinch');
assert.equal(math.thresholdAfter(2)-math.lead,45);assert.equal(latest.haileyOfficial-latest.carl-math.thresholdAfter(2),13);
assert.ok(!checkpoints.some(p=>p.date==='2026-10-26'),'The exhibition must not become a points event');
assert.equal(valueAt(checkpoints[0],'will'),null);assert.equal(valueAt(checkpoints[8],'jaxon'),null);
const official=chartModel(),earned=chartModel('earned');
const blue=m=>m.series.find(s=>s.id==='hailey');
assert.equal(blue(official).points[7].value,223);assert.equal(blue(official).points[8].value,533);
assert.equal(blue(earned).points[7].y,blue(earned).points[8].y,'The transfer causes no rise in the race-earned view');
assert.equal(blue(earned).points.at(-1).value,296);
assert.equal(official.series.find(s=>s.id==='jaxon').points.length,8,'Departed-driver history stops rather than dropping to zero');
assert.equal(official.series.find(s=>s.id==='will').points[0].index,1,'Unknown Daytona points are not plotted as zero');
assert.equal(chartModel('official',presets.chase).series.length,6);
const gapped=chartModel('official',['jaxon']);assert.ok(gapped.series[0].path.startsWith('M'));
const feature=seed.news.find(s=>s.slug===storySlug);
assert.equal(feature.featured,false,'The previous feature remains archived');assert.equal(feature.featureLayout,'championship-feature');
assert.equal(feature.dateIso,'2026-10-26');assert.equal(feature.sections.length,5);
assert.deepEqual(seed.news.filter(s=>s.featured).map(s=>s.slug),[seed.news.find(s=>s.featured).slug]);
const old=structuredClone(seed.news.filter(s=>s.slug!==storySlug));old[0].featured=true;
const before=JSON.stringify(seed.standings),results=JSON.stringify(seed.results);
const merged=mergeCanonical({news:old,standings:structuredClone(seed.standings),results:structuredClone(seed.results)});
assert.deepEqual(merged.news.filter(s=>s.featured).map(s=>s.slug),[seed.news.find(s=>s.featured).slug]);
for(const slug of ['talladega-leaves-bell-frustrated-championship-gap-grows','bells-road-course-struggles-deepen-at-portland','pole-position-fading-pace-bell-salvages-third-at-new-hampshire'])assert.ok(merged.news.some(s=>s.slug===slug&&!s.featured));
assert.equal(JSON.stringify(merged.standings),before,'Publishing a story never changes the standings');
assert.deepEqual(merged.results.map(r=>[r.scheduleId,r.entries]),JSON.parse(results).map(r=>[r.scheduleId,r.entries]),'The article does not publish a new race result');
const source=fs.readFileSync(new URL('../docs/sources/kmart-season2-feature-2026-10-26.md',import.meta.url),'utf8');
const prose=feature.sections.flatMap(s=>s.paragraphs).join(' ');
for(const phrase of ['606 official points','296 were earned','310 came from','regular-season championship will be hers','points would disappear']){
  if(source.includes(phrase))assert.ok(prose.includes(phrase),`Preserve supplied article fact: ${phrase}`);
}
console.log('PASS: static 10-race/11-checkpoint source, transfer accounting, nulls, clinch thresholds, earned view, archived recaps, featured publication and unchanged results/standings.');

const schedule=JSON.parse(fs.readFileSync(new URL('../src/data/schedule-events.json',import.meta.url)));
const kmart=schedule.filter(e=>e.league==='kmart');
assert.equal(kmart.length,24);
assert.deepEqual(kmart.map(e=>e.round),Array.from({length:24},(_,i)=>i===10?'ALL-STAR':'ROUND '+(i<10?i+1:i)));
assert.ok(kmart.every(e=>new Date(e.date).getUTCDay()===1&&e.time==='8:30 PM ET'));
assert.deepEqual(kmart.filter(e=>e.specialTag==='DASH4CASH').map(e=>e.round),['ROUND 7','ROUND 8','ROUND 9','ROUND 10']);
assert.equal(kmart.filter(e=>e.completed&&e.winner).length,13);
assert.equal(kmart.find(e=>!e.completed).date,'2026-12-28');
assert.deepEqual(kmart.slice(18).map(e=>e.date),['2027-02-01','2027-02-08','2027-02-15','2027-02-22','2027-03-01','2027-03-08']);
assert.equal(kmart[22].title,'St. Petersburg Grand Prix');
assert.equal(kmart[22].track,'St. Petersburg Street Circuit');

// Production already displayed winners but still marked rounds 13–17 completed.
const {reconcileNovemberSchedule}=await import('../src/lib/november-racing-context.mjs');
const live=kmart.map((race,index)=>index<13?race:{
  ...race,date:new Date(Date.parse('2026-11-23')+(index-13)*604800000).toISOString().slice(0,10),
  ...(index<18?{completed:true}:{}),
  ...(index===17?{track:'Daytona',title:'Super Start Batteries 200'}:{})
});
const corrected=reconcileNovemberSchedule(live);
assert.deepEqual(corrected,kmart);
assert.deepEqual(reconcileNovemberSchedule(corrected),kmart);
assert.equal(corrected.find(e=>!e.completed&&e.date>='2026-12-26').track,'New Hampshire');
