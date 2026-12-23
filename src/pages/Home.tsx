import { useEffect, useRef, useState } from 'react'
import { Blocks, Plus, Search, X } from 'lucide-react'
import { type Choice, type Feed, type Poll, type Week } from '../content'
import { api } from '../lib/api'
import { Featured, PollCard, type OpenPoll } from './PollViews'
import { CreatePoll, PollDialog, type Panel } from './PollDialogs'
import { WeeklyAward } from './WeeklyAward'
import './home.css'

const pages = ['투표 홈','내 투표','북마크']
const sorts = ['인기순','최신순','댓글순']
const score = (p:Poll)=>p.participants+p.comments
function loadBookmarks():number[] {
  try {
    const ids = JSON.parse(localStorage.getItem('hanpyo.saved:v1') || '[]')
    return Array.isArray(ids) ? ids.filter(Number.isInteger) : []
  } catch {return []}
}

// Ignore an older in-flight refresh if a click has already advanced the tally.
function reconcile(earlier:Poll|undefined,next:Poll){
  if(!earlier)return next
  if(earlier.participants>next.participants)return earlier
  if(earlier.participants===next.participants && earlier.comments===next.comments && earlier.choice===next.choice && earlier.active===next.active && earlier.round_start===next.round_start)return earlier
  return next
}

export default function Home() {
  const [polls,setPolls]=useState<Poll[]>([])
  const [loading,setLoading]=useState(true)
  const [networkError,setNetworkError]=useState('')
  const [error,setError]=useState('')
  const [region,setRegion]=useState('')
  const [weeks,setWeeks]=useState<Week[]>([])
  const [now,setNow]=useState(0)
  const [preparing,setPreparing]=useState(false)
  const [dailyError,setDailyError]=useState(false)
  const [daily,setDaily]=useState<Feed['daily']>()
  const [pending,setPending]=useState<Feed['pending']>([])
  const [page,go]=useState(0)
  const [myTab,setMyTab]=useState(0)
  const [sort,order]=useState(0)
  const [activeId,activate]=useState(0)
  const [query,search]=useState('')
  const [mobileSearch,showSearch]=useState(false)
  const [saved,setSaved]=useState(loadBookmarks)
  const [modal,setModal]=useState<Panel|'create'|null>(null)
  const searchInput=useRef<HTMLInputElement>(null)
  const version=useRef(0)
  const history=useRef(false)
  const checking=useRef(false)
  const refreshing=useRef(false)
  async function dailyIssues(){
    if(checking.current)return
    checking.current=true
    setPreparing(true);setDailyError(false)
    try {
      await api('/api/polls/daily',{method:'POST',body:'{}'})
      await refresh()
    } catch {setDailyError(true)}
    finally{checking.current=false;setPreparing(false)}
  }
  async function refresh() {
    refreshing.current=true
    const current=++version.current
    try {
      const {polls:data,weeks,now,daily,pending}=await api<Feed>(`/api/polls?feed=1${history.current?'&history=1':''}`)
      if(current!==version.current)return
      setNow(now);setWeeks(weeks);setDaily(daily);setPending(pending)
      if(daily.due)void dailyIssues()
      if(!history.current)setActive(data)
      setPolls(old=>{
        const byId=new Map(old.map(p=>[p.id,p]))
        const fresh=data.map(p=>reconcile(byId.get(p.id),p))
        return old.length===fresh.length && fresh.every((p,i)=>p===old[i])?old:fresh
      })
      setNetworkError('')
    } catch(err){if(current===version.current)setNetworkError((err as Error).message)}
    finally {if(current===version.current){refreshing.current=false;setLoading(false)}}
  }
  useEffect(()=>{
    const load=()=>{if(document.visibilityState==='visible'&&!refreshing.current)void refresh()}
    const initial=window.setTimeout(refresh,0)
    const interval=window.setInterval(load,3000)
    document.addEventListener('visibilitychange',load)
    return ()=>{clearTimeout(initial);clearInterval(interval);document.removeEventListener('visibilitychange',load)}
  },[])
  const midnight=now?now+86400-((now+32400)%86400):0
  useEffect(()=>{
    if(!midnight)return
    const delay=Math.max(50,midnight*1000-Date.now()+30)
    if(delay<86401000){
      const timer=window.setTimeout(()=>{if(document.visibilityState==='visible')void refresh()},delay)
      return ()=>clearTimeout(timer)
    }
  },[midnight])
  function setActive(rows:Poll[]){
    activate(id=>rows.some(p=>p.id===id&&p.active)?id:rows.find(p=>p.active)?.id??0)
  }
  function reset(i:number,id=0) {
    setError('');go(i);order(0);search('');activate(id);showSearch(false);setMyTab(0)
    if(history.current!==(i!==0)){history.current=i!==0;void refresh()}
    window.scrollTo(0,0)
  }
  function toggle(id:number) {
    const next=saved.includes(id)?saved.filter(n=>n!==id):[...saved,id]
    setSaved(next)
    try {localStorage.setItem('hanpyo.saved:v1',JSON.stringify(next))}
    catch {setError('브라우저 저장 공간을 사용할 수 없어 북마크는 이 화면에서만 유지돼요.')}
  }
  function update(result:Poll){
    setPolls(rows=>rows.map(p=>p.id===result.id?reconcile(p,result):p))
  }
  async function vote(poll:Poll,choice:Choice,opinion:string){
    try {
      const result=await api<Poll>(`/api/polls/${poll.id}/vote`,{method:'POST',body:JSON.stringify({choice,region,opinion})})
      update(result)
    } finally {void refresh()}
  }
  const open:OpenPoll=(poll,target)=>setModal({poll,target})
  const home=page===0&&!query.trim()
  const picks=polls.filter(p=>p.active)
  const index=Math.max(0,picks.findIndex(p=>p.id===activeId))
  const hero=home?picks[index]:null
  const list=polls.filter(p=>{
    if(page===0&&!p.active)return false
    if(page===1 && (myTab===0?!p.choice:!p.mine))return false
    if(page===2 && !saved.includes(p.id))return false
    return p.id!==hero?.id && `${p.title} ${p.description}`.toLowerCase().includes(query.trim().toLowerCase())
  }).sort((a,b)=>sort===1?b.id-a.id:(sort===0?score(b)-score(a):b.comments-a.comments)||a.id-b.id)
  const title=query.trim()?'검색 결과':page===0?'다른 정치 투표':pages[page]
  const waiting=page===1&&myTab===1?pending.filter(p=>p.title.includes(query.trim())):[]
  const viewProps=(poll:Poll)=>({poll,open,saved:saved.includes(poll.id),toggle:()=>toggle(poll.id)})
  return <div className="hanpyo">
    <a className="skip" href="#poll-feed">투표로 이동</a>
    <header className="top"><div className="wrap header-inner">
      <button className="brand" aria-label="민심 홈" onClick={()=>reset(0)}><img src="/mark.svg" width="39" height="39" alt=""/>민심</button>
      <nav aria-label="메뉴">{pages.map((p,i)=><button key={p} aria-current={page===i?'page':undefined} onClick={()=>reset(i)}>{p}</button>)}</nav>
      <div className={'search '+(mobileSearch?'opened':'')}><Search size={20}/>
        <input ref={searchInput} name="search" autoComplete="off" aria-label="투표 검색" placeholder="정치 이슈 검색" value={query} onChange={e=>search(e.target.value)}/>
        {(query||mobileSearch)&&<button aria-label="검색 지우기" onClick={()=>{search('');showSearch(false)}}><X size={18}/></button>}
      </div>
      <button className="open-search" aria-label="검색창 열기" onClick={()=>{showSearch(true);requestAnimationFrame(()=>searchInput.current?.focus())}}><Search/></button>
      <button className="primary create" onClick={()=>setModal('create')}><Plus size={19} strokeWidth={2.5}/>투표 만들기</button>
    </div></header>
    <main id="poll-feed" className="wrap feed">
      {networkError&&<div className="error" role="alert">{networkError}<button onClick={refresh}>다시 시도</button></div>}
      {error&&<div className="error" role="alert">{error}</div>}
      {hero && <Featured key={hero.id} {...viewProps(hero)} region={region} choose={setRegion}
        index={index} length={picks.length} slide={i=>activate(picks[i].id)} now={now}
        offline={!!networkError} vote={(choice,opinion)=>vote(hero,choice,opinion)}/>}
      {home&&!hero&&!networkError&&<div className="empty waiting-issue" role="status"><Blocks/>
        {loading?'투표를 불러오고 있어요…':'투표할 새 정치 이슈를 준비하고 있어요.'}
      </div>}
      {home&&<WeeklyAward weeks={weeks}/>}
      {home&&daily&&daily.count<5&&<div className="daily-note" role="status">
        {preparing?'새 이슈의 배경과 정치인 양측 발언을 확인하고 있어요…':dailyError?'새 이슈를 불러오지 못했어요. 잠시 후 다시 확인해요.':!daily.available?'자동으로 이슈를 찾으려면 앱용 AI 키가 필요해요.':`진행 중 ${daily.count}개 · 양측 발언과 출처를 확인한 뒤 남은 ${5-daily.count}개를 채워요.`}
      </div>}
      {(!home||list.length>0)&&<div className="feed-head"><h2 aria-live="polite">{title} <span>{list.length+waiting.length}</span></h2>
        {list.length>1&&<div className="sort">{sorts.map((s,i)=><button key={s} aria-pressed={sort===i} onClick={()=>order(i)}>{s}</button>)}</div>}
      </div>}
      {page===1&&<nav className="my-tabs">{['참여한 투표','내가 만든 투표'].map((t,i)=><button key={t} aria-pressed={myTab===i} onClick={()=>setMyTab(i)}>{t}</button>)}</nav>}
      {waiting.length>0&&<div className="topic-list" role="status">{waiting.map(p=><article key={p.id} className="topic-row"><span className="label">등록 대기</span><div className="topic-text"><h3>{p.title}</h3><p>빈자리가 생기면 순서대로 투표를 시작해요.</p></div></article>)}</div>}
      <div className="topic-list">{list.map(p=><PollCard key={p.id} {...viewProps(p)} show={()=>p.active?reset(0,p.id):open(p,'results')}/>)}</div>
      {!home&&!list.length&&!waiting.length&&!networkError&&<div className="empty"><Blocks/>
        {loading?'투표를 불러오고 있어요…':query.trim()?'조건에 맞는 투표가 없어요.':page===1?(myTab?'아직 만든 투표가 없어요.':'아직 참여한 투표가 없어요.'):page===2?'투표의 북마크 아이콘을 눌러 여기에 저장해 보세요.':'아직 다른 투표가 없어요.'}
        {!loading&&!home && <button onClick={()=>reset(0)}>전체 투표 보기</button>}
      </div>}
      <footer>민심은 참여자가 직접 선택한 지역으로 집계해요. 테스트 중에는 중복 투표도 포함하며, 결과는 전체 여론을 대표하지 않아요.
        <small>한국 시간 매일 0시에 전날 1,000표 이상을 받은 투표만 연장해요. 새 이슈는 AI가 보도를 바탕으로 정리하며, 정치인 이름을 누르면 발언 출처를 볼 수 있어요.</small>
        <small>지도 원본 <a href="https://mapsvg.com/maps/south-korea">MapSVG</a> · <a href="https://github.com/VictorCazanave/svg-maps/tree/master/packages/south-korea">Victor Cazanave</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>) · 경계 변형 및 색상·지명 추가</small>
      </footer>
    </main>
    {modal==='create'?<CreatePoll close={()=>setModal(null)} created={id=>{setModal(null);if(id)reset(0,id);else{reset(1);setMyTab(1)}void refresh()}}/>:
      modal&&<PollDialog panel={{...modal,poll:polls.find(p=>p.id===modal.poll.id)??modal.poll}} close={()=>setModal(null)} update={update}/>}
  </div>
}
