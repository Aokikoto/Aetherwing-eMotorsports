import standings from '../data/standings.json' with {type:'json'};
import schedule from '../data/schedule-events.json' with {type:'json'};
import {eventSlug} from './schedule-events.mjs';

const badKmartSubtitle='After Round 12 of 23 · Iowa · Nov. 2, 2026 · Chase Bubble';
const correctedKmartSubtitle='After Round 11 of 23 · Iowa · Nov. 2, 2026 · Chase Bubble';

const kmartSeason = new Map(schedule.filter(e=>e.league==='kmart'&&!e.offWeek).map(e=>[e.round,e]));

// Published registries can still carry the original season or its one-week delay.
// Match the season and its old dates before moving any rounds. Keep route IDs,
// entries and unrelated admin fields, and leave subsequent reschedules alone.
function updateKmart(event){
  if(event?.league!=='kmart')return event;
  const race=kmartSeason.get(event.round);
  if(!race)return event;
  const round=Number(event.round.split(' ')[1]);
  const days=round>=13?[56,49]:round>=10||event.round==='ALL-STAR'?[7]:[];
  const oldDate=days.some(offset=>new Date(Date.parse(race.date)-offset*86400000).toISOString().slice(0,10)===event.date);
  if(!oldDate&&event.date!==race.date)return event;
  const updated={...event,date:race.date,title:race.title,track:race.track,time:race.time};
  if(race.winner){
    updated.winner=event.winner||race.winner;
    updated.completed=true;
  }
  if(round===6)delete updated.specialTag;
  if(race.specialTag==='DASH4CASH')updated.specialTag=race.specialTag;
  return updated;
}

// Owner-confirmed November 2026 correction. Limit the repair to the obsolete
// event snapshot; later dates, custom titles and other seasons stay published
// exactly as edited. The stable league/round route and entry records survive.
export function reconcileNovemberSchedule(events=[]){
  if(!Array.isArray(events))return events;
  // The live calendar had a third revision, with New Hampshire on Nov 23
  // and Darlington on Dec 28. It can already have winners from a prior read.
  const hasRound=(round,date)=>events.some(e=>e?.league==='kmart'&&e.round===round&&e.date===date);
  if(hasRound('ROUND 13','2026-11-23')&&hasRound('ROUND 18','2026-12-28')){
    events=events.map(event=>{
      const race=event?.league==='kmart'&&kmartSeason.get(event.round);
      if(!race||race.date<'2026-12-28'||event.date<'2026-11-23'||event.date>'2027-03-08')return event;
      const corrected={...event,...race};
      if(!race.completed)delete corrected.completed;
      return corrected;
    });
  }
  events=events.map(e=>e?.league==='kmart'&&e.round==='ROUND 13'&&e.date==='2026-12-28'&&!e.winner
    ?{...e,completed:true,winner:'#45 Trent'}:e);
  if(events.some(e=>e?.league==='kmart'&&e.round==='ROUND 1'&&e.date==='2026-07-27'&&!e.winner)){
    return events.filter(e=>!(e?.league==='kmart'&&e.offWeek&&e.date==='2026-08-31')).map(updateKmart);
  }
  return events.map(event=>event?.league==='kmart'
    &&event.date==='2026-11-02'
    &&eventSlug(event)==='kmart-round-11'
    &&event.title==='MasterPro Milwaukee Mile 200'
    &&event.track==='Milwaukee'
    ?{...event,title:'MasterPro Iowa 200',track:'Iowa Speedway'}:event);
}

// This caption was recorded against the wrong round. Scores, manual awards,
// homepage selection and automatic-points bookkeeping are not part of this
// correction. Do not derive any missing result or points from the caption.
export function reconcileNovemberStandings(boards=[]){
  if(!Array.isArray(boards))return boards;
  // The Season 3 finale is the scoring boundary. Never replay old race points
  // when the Season 4 roster is entered, or clear later published standings.
  const preseason=standings.find(b=>b.id==='nrrs');
  boards=boards.map(board=>{
    if(board?.id!=='nrrs'||board.league!=='nrrs')return board;
    const label=[board.title,board.subtitle].join(' ');
    if(/\b(?:season\s*|s)[4-9]\b/i.test(label)||board.lastResultDate>preseason.lastResultDate)return board;
    const prior=/\b(?:season\s*|s)3\b/i.test(label)||/^2026-/.test(board.lastResultDate||'');
    if(!prior)return board;
    return {...structuredClone(preseason),...(board.featuredOnHome!=null?{featuredOnHome:board.featuredOnHome}:{})};
  });
  const official=standings.find(b=>b.id==='kmart');
  boards=boards.map(board=>{
    if(board?.id!=='kmart'||board.league!=='kmart'||board.lastResultDate>=official.lastResultDate||board.lastResultScheduleId===official.lastResultScheduleId)return board;
    const round=Number(board.subtitle?.match(/round\s+(\d+)/i)?.[1]);
    if(!round||round>=13||!board.subtitle.includes('2026')||board.rows?.length<6)return board;
    const {rows,ptEntry,subtitle,lastResultDate,lastResultScheduleId,pointsContext}=structuredClone(official);
    return {...board,rows,ptEntry,subtitle,lastResultDate,lastResultScheduleId,pointsContext};
  });
  return boards.map(board=>board?.id==='kmart'&&board.league==='kmart'&&board.subtitle===badKmartSubtitle
    ?{...board,subtitle:correctedKmartSubtitle}:board);
}
