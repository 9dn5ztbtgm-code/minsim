import type { Week, Winner } from '../src/content'

export const day = 86400
export const nowSec = () => Math.floor(Date.now()/1000)
export const kstDate = (sec:number) => new Date((sec+9*3600)*1000).toISOString().slice(0,10)

// Monday 00:00 in Korea. Both a ballot and its weekly tally use UTC seconds.
export function weekStart(now:number) {
  const midnight = Date.parse(kstDate(now)+'T00:00:00Z')/1000
  return midnight - 9*3600 - ((new Date(midnight*1000).getUTCDay()+6)%7)*day
}

export function weeklyQuery(db:D1Database,now:number) {
  const monday=weekStart(now)
  return db.prepare(`WITH scores AS (
    SELECT v.created_at < ?1 AS previous, p.id, p.title, count(*) AS total, sum(v.choice='yes') AS yes
    FROM votes v JOIN polls p ON p.id=v.poll_id
    WHERE v.created_at>=?2 AND v.created_at<=?3 AND p.hidden=0 AND p.category='정치'
    GROUP BY previous,p.id
  ), ranked AS (SELECT *, rank() OVER (PARTITION BY previous ORDER BY total DESC) AS place FROM scores)
  SELECT previous,id,title,total,yes FROM ranked WHERE place=1 ORDER BY id`).bind(monday,monday-7*day,now)
}

export function weeks(now:number,rows:D1Result):Week[]{
  const winners=rows.results as (Winner & {previous:number})[]
  return [0,1].map(i=>{
    const monday=weekStart(now)-i*7*day
    return {start:kstDate(monday),end:kstDate(monday+6*day),
      winners:winners.filter(row=>row.previous===i).map(({id,title,total,yes})=>({id,title,total,yes}))}
  })
}
