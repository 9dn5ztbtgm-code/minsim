import { useState } from 'react'
import { Trophy } from 'lucide-react'
import type { Week } from '../content'

const monthDay=(s:string)=>`${Number(s.slice(5,7))}월 ${Number(s.slice(8))}일`

export function WeeklyAward({weeks}:{weeks:Week[]}){
  const [tab,select]=useState(0)
  const week=weeks[tab]
  if(!week)return null
  const tie=week.winners.length>1
  const place=tab?(tie?'공동 수상':'수상작'):(tie?'공동 1위':'현재 1위')
  return <section className="award" aria-labelledby="award-heading">
    <header>
      <h2 id="award-heading"><Trophy aria-hidden="true"/>이주의 화제상</h2>
      <div className="week-switch">{['이번 주','지난주'].map((name,i)=>
        <button key={name} onClick={()=>select(i)} aria-pressed={tab===i}>{name}</button>)}</div>
    </header>
    <div className="week-period">{monthDay(week.start)} ~ {monthDay(week.end)} <span>·</span> 한국 시간 기준</div>
    <div aria-live="polite">
      {week.winners.length===0&&<p className="award-empty">{tab?'지난주에는 투표가 없어 수상작이 없어요.':'이번 주 첫 투표가 들어오면 1위 이슈가 여기에 표시돼요.'}</p>}
      {week.winners.map(w=>{
        const yes=Math.round(1000*w.yes/w.total)/10
        return <article key={w.id} className="winner">
          <span>{place}</span><h3>{w.title}</h3>
          <div className="week-count"><b>{w.total.toLocaleString()}표</b>
            <span>찬성 {yes}%</span><span>반대 {Math.round(1000-yes*10)/10}%</span></div>
        </article>
      })}
    </div>
    <p>월요일 0시부터 일요일까지 받은 찬반 표를 합산해요. 마감된 이슈도 포함해요.</p>
  </section>
}
