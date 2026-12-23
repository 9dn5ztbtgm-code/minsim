import type { Poll } from '../src/content'
import { day } from './calendar'

// KST midnight, in UTC seconds. Only active polls can receive votes, so
// missing even one day is terminal. Old, one-sided automatic issues are archived.
export const periods=`WITH slots AS (
  SELECT p.*,unixepoch(p.created_at) AS opened,
    ?1 - ((?1+32400) % ${day}) AS round_start, q.positions
  FROM polls p LEFT JOIN issue_pool q ON q.issue_key=p.issue_key
  WHERE p.hidden=0 AND p.category='정치' AND (?2 IS NULL OR p.id=?2)
), eligible AS (
  SELECT s.*, (opened<=?1 AND (edition IS NULL OR positions IS NOT NULL) AND (opened>=round_start OR
    (SELECT count(*) FROM votes v WHERE v.poll_id=s.id AND v.created_at>=round_start-${day} AND v.created_at<round_start)>=1000)) AS active
  FROM slots s
)`

export function cast(db:D1Database,now:number,id:string,voter:string,choice:string,region:string,opinion:string,group:string){
  return db.prepare(`${periods} INSERT INTO votes(poll_id,voter,choice,region,opinion,opinion_group,created_at)
    SELECT id,?3,?4,?5,?6,?7,?1 FROM eligible WHERE active=1`)
    .bind(now,id,`${voter}:${crypto.randomUUID()}`,choice,region,opinion,group)
}

export function pollQuery(db:D1Database,now:number,identity:{author:string;voter:string},id:string|null,history=false){
  return db.prepare(`${periods}
    SELECT p.id,p.category,p.title,p.description,p.created_at,p.author=?3 AS mine,
      p.source_title,p.source_date,p.source_url,p.positions,p.active,p.round_start,
      (SELECT count(*) FROM votes WHERE poll_id=p.id AND created_at>=p.round_start AND created_at<p.round_start+${day}) AS round_votes,
      (SELECT count(*) FROM comments WHERE poll_id=p.id AND hidden=0) AS comments,
      (SELECT choice FROM votes WHERE poll_id=p.id AND substr(voter,1,64)=?4 ORDER BY rowid DESC LIMIT 1) AS choice,
      (SELECT json_group_array(json_object('region',region,'total',total,'yes',yes)) FROM
         (SELECT region,count(*) AS total,sum(choice='yes') AS yes FROM votes WHERE poll_id=p.id GROUP BY region ORDER BY total DESC,region)) AS areas,
      (SELECT json_group_array(json_object('choice',choice,'opinion',opinion,'total',total)) FROM
         (SELECT choice,opinion,count(*) AS total,min(rowid) AS first_vote,
           row_number() OVER(PARTITION BY choice ORDER BY count(*) DESC,min(rowid)) AS pos
          FROM votes WHERE poll_id=p.id AND opinion<>'' GROUP BY choice,opinion_group) WHERE pos<=3 ORDER BY choice,pos) AS ranked
    FROM eligible p ${history?'':'WHERE p.active=1'} ORDER BY p.id ${history?'DESC':'ASC'}`)
    .bind(now,id,identity.author,identity.voter)
}

type QueryRow=Omit<Poll,'participants'|'yes'|'regions'|'opinions'|'positions'> & {areas:string;ranked:string;positions:string|null}
export function assemble(rows:D1Result):Poll[]{
  return (rows.results as QueryRow[]).map(({areas,ranked,positions,...base})=>{
    const poll:Poll={...base,positions:positions?JSON.parse(positions):null,participants:0,yes:0,regions:[],opinions:{yes:[],no:[]}}
    for(const {region,total,yes} of JSON.parse(areas) as {region:string;total:number;yes:number}[]){
      poll.participants+=total
      poll.yes+=yes
      poll.regions.push({region,total,counts:{yes,no:total-yes}})
    }
    for(const {choice,opinion,total} of JSON.parse(ranked) as {choice:'yes'|'no';opinion:string;total:number}[]){
      poll.opinions[choice].push({opinion,total})
    }
    return poll
  })
}
