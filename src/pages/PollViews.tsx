import { useRef, useState } from 'react'
import { Bookmark, ChartNoAxesColumn, ChevronDown, ChevronLeft, ChevronRight, Clock3, ExternalLink, MapPin, MessageCircle, ThumbsDown, ThumbsUp } from 'lucide-react'
import { provinces, type Category, type Choice, type Poll } from '../content'
import { KoreaMap, type LocationProps } from './KoreaMap'

export type OpenPoll = (poll:Poll, target:'comments'|'results')=>void
type ViewProps = {poll:Poll; open:OpenPoll; saved:boolean; toggle:()=>void}

export function Label({category}:{category:Category}) {
  return <span className="label court">{category}</span>
}

function Save({poll,saved,toggle}:ViewProps){
  return <button aria-label={`${poll.title} 북마크${saved?' 해제':''}`} className="bookmark" aria-pressed={saved} onClick={toggle}>
    <Bookmark fill={saved?'currentColor':'none'}/>
  </button>
}

function Meta({poll,open}:ViewProps){
  return <div className="meta">
    <span><ChartNoAxesColumn/>{poll.participants.toLocaleString()}표</span>
    <button onClick={()=>open(poll,'comments')}><MessageCircle/>댓글 {poll.comments.toLocaleString()}</button>
    {!poll.active&&<span>마감</span>}
  </div>
}

const outlets:Record<string,string>={'yna.co.kr':'연합뉴스','donga.com':'동아일보','ytn.co.kr':'YTN','imbc.com':'MBC','hani.co.kr':'한겨레','khan.co.kr':'경향신문','sbs.co.kr':'SBS','kbs.co.kr':'KBS','korea.kr':'정책브리핑'}
function publisher(url:string){
  const host=new URL(url).hostname
  return outlets[Object.keys(outlets).find(key=>host===key||host.endsWith('.'+key))??'']??host
}

export function Brief({poll,heading:Heading='h2'}:{poll:Poll;heading?:'h2'|'h3'}){
  const {positions,description,source_url:url,source_date:date}=poll
  return <section className="brief">
    <div className="brief-title">
      {positions&&<Heading>쉽게 보는 쟁점</Heading>}
      {url?<a className="source" href={url} title={poll.source_title??''} target="_blank" rel="noreferrer">
        {publisher(url)} <time dateTime={date??''}>{date?.replaceAll('-','.')}</time><ExternalLink size={13} aria-label="원문 새 창에서 보기"/>
      </a>:<span className="source">참여자가 만든 투표</span>}
    </div>
    {description&&<p className="poll-description">{description}</p>}
    {positions&&<div className="voices" role="group" aria-label="정치인 발언 요약">
      {(['yes','no'] as const).map(side=>{
        const row=positions[side],label=side==='yes'?'찬성':'반대'
        const citation=`${row.name} ${label} 입장 출처 · ${publisher(row.url)} ${row.date} (새 창)`
        return <div className="voice" key={side}>
          <a href={row.url} target="_blank" rel="noreferrer" title={citation} aria-label={`${row.party} ${citation}`}>
            <b className={side}>{label}</b><strong>{row.name}</strong><span>{row.party}</span><ExternalLink size={13} aria-hidden="true"/>
          </a>
          <p>{row.summary}</p>
        </div>
      })}
    </div>}
  </section>
}

function Round({poll,now}:{poll:Poll;now:number}){
  const left=Math.max(0,poll.round_start+86400-now)
  const mins=Math.ceil(left/60)
  const remaining=mins>=60?`${Math.floor(mins/60)}시간 ${mins%60}분`:mins?`${mins}분`:'0분'
  const reached=poll.round_votes>=1000
  return <div className="round" title="한국 시간 매일 0시에 전날 1,000표 미만은 마감하고, 1,000표 이상은 하루 연장해요. 누적 득표는 유지돼요.">
    <strong><Clock3 size={16} aria-hidden="true"/>자정까지 {remaining}</strong>
    <span>오늘 <b>{poll.round_votes.toLocaleString()}</b> / 1,000표</span>
    <div className="progress"><div style={{width:`${Math.min(100,poll.round_votes/10)}%`}}/></div>
    {reached&&<small>다음 24시간 연장이 확정됐어요.</small>}
  </div>
}

export function Opinions({poll}:{poll:Poll}){
  return <section className="opinions">
    <div className="opinions-heading"><h2>가장 많은 의견</h2><span>비슷한 의견을 묶어 3위까지 보여요.</span></div>
    <div className="opinion-cols">{(['yes','no'] as const).map(side=>{
      const rows=poll.opinions[side]
      return <div className={`side ${side}`} key={side}>
        <h3>{side==='yes'?<><ThumbsUp/>찬성 의견</>:<><ThumbsDown/>반대 의견</>}</h3>
        {rows.length===0?<p>아직 {side==='yes'?'찬성':'반대'} 의견이 없어요.</p>:
          <ol>{rows.map(({opinion,total},i)=><li key={opinion}><b>{i+1}위</b><span>{opinion}</span><strong>{total.toLocaleString()}건</strong></li>)}</ol>}
      </div>
    })}</div>
  </section>
}

function Totals({poll}:{poll:Poll}){
  const yes=poll.participants?Math.round(1000*poll.yes/poll.participants)/10:0
  const no=poll.participants?Math.round(1000-yes*10)/10:0
  return <section className="overall">
    <div className="overall-heading"><h2>전체 투표 결과</h2><span>총 {poll.participants.toLocaleString()}표</span></div>
    <div className="summary-percent"><span>찬성 <b>{yes}%</b></span><span><b>{no}%</b> 반대</span></div>
    <div className="bar" data-empty={!poll.participants}><div style={{width:`${yes}%`}}/></div>
    <div className="breakdown"><span>{poll.yes.toLocaleString()}표</span><span>{(poll.participants-poll.yes).toLocaleString()}표</span></div>
  </section>
}

type FeaturedProps = ViewProps & LocationProps & {
  index:number;length:number;slide:(i:number)=>void;
  vote:(choice:Choice,opinion:string)=>Promise<void>; offline:boolean;now:number
}

export function Featured(props:FeaturedProps){
  const {poll,open,index,length,slide,region,choose,vote,offline,now}=props
  const picker=useRef<HTMLSelectElement>(null)
  const input=useRef<HTMLTextAreaElement>(null)
  const [missing,setMissing]=useState('')
  const [feedback,setFeedback]=useState('')
  const [busy,setBusy]=useState(false)
  const select=(name:string)=>{if(!busy){choose(name);setMissing('');setFeedback('')}}
  async function cast(choice:Choice){
    if(busy)return
    setFeedback('')
    if(!region){setMissing('region');picker.current?.focus();return}
    const opinion=input.current?.value.trim()??''
    if(opinion&&!/[\p{L}\p{N}]/u.test(opinion)){setMissing('opinion');input.current?.focus();return}
    setMissing('');setBusy(true)
    try {
      await vote(choice,opinion)
      if(input.current)input.current.value=''
      setFeedback(`${region} ${choice==='yes'?'찬성':'반대'} 1표${opinion?'와 의견을':'를'} 반영했어요.`)
    }catch(err){setFeedback((err as Error).message);setMissing('submit')}
    finally{setBusy(false)}
  }
  return <><div className="dashboard">
    <article className="vote-box">
      <div className="featured court">
        <div className="scenery" aria-hidden="true"><div className="skyline"/><div className="mist"/>
          <img className="hero-art" src="/art/court.webp" width="900" height="766" alt="" fetchPriority="high"/>
        </div>
        <div className="hero-copy">
          <div className="feature-tags">
            <strong><svg width="20" height="22" viewBox="0 0 22 24" aria-hidden="true"><path fill="#ff6834" d="M10.2 0C13 2 17 6.5 16 11c1.6-.6 2.4-2.3 2.6-3.7C26 18 17.4 24 11 24 1.4 24-2 15 4.5 7.3c-.5 2.6.6 3.9 1.6 4.3C5.4 6.4 12 6.3 10.2 0Z"/><path fill="#ffce4f" d="M11 12c.2 3.2-5 4.5-4 8a4.2 4.2 0 0 0 8.2-1c-.3-2.6-2.3-5.3-4.2-7Z"/></svg>정치 이슈</strong>
            <Save {...props}/>
          </div>
          <h1><button onClick={()=>open(poll,'results')}>{poll.title}</button></h1>
          <Meta {...props}/>
        </div>
        {length>1 && <div className="pager">
          <button aria-label="이전 이슈" onClick={()=>slide((index+length-1)%length)}><ChevronLeft/></button>
          <span><b>{index+1}</b> / {length}</span>
          <button aria-label="다음 이슈" onClick={()=>slide((index+1)%length)}><ChevronRight/></button>
        </div>}
      </div>
      <div className="vote-form">
        <Brief poll={poll}/>
        <Round poll={poll} now={now}/>
        <label className="location-field"><MapPin size={20}/><span>투표 지역 <i>*</i></span>
          <select ref={picker} name="region" autoComplete="off" aria-label="투표 지역" disabled={busy} required aria-invalid={missing==='region'} value={region} onChange={e=>select(e.target.value)}>
            <option value="" disabled>지역을 선택해 주세요</option>
            {provinces.map(name=><option key={name}>{name}</option>)}
          </select>
          <ChevronDown size={19}/>
        </label>
        {missing==='region'&&<p className="field-error" role="alert">먼저 투표할 지역을 선택해 주세요.</p>}
        <label className="write-opinion"><span>투표 의견 (선택)</span><small>익명 공개 · 최대 200자</small>
          <textarea ref={input} autoComplete="off" name="opinion" aria-label="투표 의견" aria-invalid={missing==='opinion'}
            maxLength={200} rows={2} disabled={busy} onInput={()=>{setMissing('');setFeedback('')}} placeholder="의견 없이도 투표할 수 있어요…"/>
        </label>
        {missing==='opinion'&&<p className="field-error" role="alert">글자나 숫자를 포함하거나 의견을 비워 주세요.</p>}
        <div className="choices">
          <button className="yes" disabled={busy} onClick={()=>cast('yes')}><ThumbsUp/>찬성 <span>{poll.yes.toLocaleString()}</span></button>
          <button className="no" disabled={busy} onClick={()=>cast('no')}><ThumbsDown/>반대 <span>{(poll.participants-poll.yes).toLocaleString()}</span></button>
        </div>
        <p className="test-note" role="status" data-warning={missing==='submit'}>{busy?'투표를 집계하고 있어요…':feedback||'매일 한국 시간 0시, 1,000표 미만은 마감하고 1,000표 이상은 하루 연장해요.'}</p>
      </div>
    </article>
    <KoreaMap poll={poll} region={region} choose={select} details={()=>open(poll,'results')} offline={offline}/>
    <Totals poll={poll}/>
  </div><Opinions poll={poll}/></>
}

export function PollCard(props:ViewProps & {show:()=>void}){
  return <article className="topic-row">
    <Save {...props}/>
    <div className="topic-text"><h3><button onClick={props.show}>{props.poll.title}</button></h3><Meta {...props}/></div>
    <button className="show-vote" onClick={props.show}>{props.poll.active?'투표 보기':'결과 보기'}<ChevronRight size={17}/></button>
  </article>
}
