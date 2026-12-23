import type { Bindings } from './lib'
import { kstDate, nowSec } from './calendar'
import { periods } from './tally'
import { firstEdition, reserve, standby } from './edition'
import { research } from './research'

const target=5
const unissued=`NOT EXISTS (SELECT 1 FROM polls p WHERE p.issue_key=q.issue_key OR p.source_url=q.source_url)`
const count=`(SELECT count(*) FROM eligible WHERE active=1)`
const editionKey=`'brief:'||date(?1,'unixepoch','+9 hours')`

export type Status={count:number;ready:number;retry:number;started:number}
export function dailyStatus(db:D1Database,now:number){
  return db.prepare(`${periods} SELECT ${count} AS count,
    (SELECT count(*) FROM issue_pool q WHERE ${unissued}) AS ready,
    EXISTS(SELECT 1 FROM issue_pool WHERE priority=3) AS started,
    coalesce((SELECT next_try FROM daily_editions WHERE day=${editionKey}),0) AS retry`).bind(now,null)
}

// Each insertion takes a fresh count within the same SQL statement. Concurrent
// visitors cannot publish the same entry twice or take the feed above five.
export function release(db:D1Database,now:number){
  return db.prepare(`${periods}
    INSERT OR IGNORE INTO polls(category,title,description,author,source_url,source_title,source_date,edition,issue_key,created_at)
    SELECT '정치',q.title,q.description,q.author,q.source_url,q.source_title,q.source_date,
      CASE WHEN q.positions IS NOT NULL THEN date(?1,'unixepoch','+9 hours') END,q.issue_key,
      strftime('%Y-%m-%dT%H:%M:%SZ',?1,'unixepoch')
    FROM issue_pool q WHERE ${unissued} ORDER BY q.priority,q.id LIMIT max(0,${target}-${count})`).bind(now,null)
}

export function myQueue(db:D1Database,author:string){
  return db.prepare(`SELECT q.id,q.title FROM issue_pool q WHERE author=? AND ${unissued} ORDER BY q.id`).bind(author)
}

export async function ensureFeed(db:D1Database,now:number){
  const state=(await dailyStatus(db,now).first<Status>())!
  if(state.started&&(state.count>=target||!state.ready))return state
  const batch=state.started?[]:[...firstEdition.map(issue=>reserve(db,issue,0)),...standby.map(issue=>reserve(db,issue,3))]
  const results=await db.batch([...batch,release(db,now),dailyStatus(db,now)])
  return results.at(-1)!.results[0] as Status
}

export function availability(env:Bindings,now:number,row:Status){
  const available=!!(env.BAZE_API_BASE&&env.BAZE_API_KEY)
  return {count:row.count,available,due:available&&row.count+row.ready<2*target&&row.retry<=now}
}

// Build a rolling reserve before midnight so even a completely empty round
// can be replaced immediately, without waiting on the research calls.
export async function fillToday(env:Bindings){
  const now=nowSec(),db=env.DB
  const state=await ensureFeed(db,now)
  if(!availability(env,now,state).due)return 0
  const lock=await db.prepare(`INSERT INTO daily_editions(day,attempts,next_try) VALUES (${editionKey},1,?1+240)
    ON CONFLICT(day) DO UPDATE SET next_try=excluded.next_try,attempts=attempts+1
    WHERE next_try<=?1 RETURNING attempts`).bind(now).first<{attempts:number}>()
  if(!lock)return 0
  let added=0
  try {
    const previous=await db.prepare('SELECT title,source_url FROM issue_pool WHERE positions IS NOT NULL ORDER BY id DESC LIMIT 90').all<{title:string;source_url:string}>()
    const issues=await research(env,now,lock.attempts,previous.results)
    if(issues.length){
      const inserts=await db.batch(issues.slice(0,target*2-state.count-state.ready).map(issue=>reserve(db,issue,2)))
      added=inserts.reduce((sum,r)=>sum+r.meta.changes,0)
      await release(db,nowSec()).run()
    }
    if(!added)console.warn({event:'no-verified-positions',attempt:lock.attempts})
    return added
  } finally {
    const delay=lock.attempts<4?900:10800
    await db.prepare(`UPDATE daily_editions SET next_try=? WHERE day=? AND attempts=?`)
      .bind(nowSec()+delay,'brief:'+kstDate(now),lock.attempts).run()
  }
}
