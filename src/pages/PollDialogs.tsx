import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { MapPin, MessageCircle, X } from 'lucide-react'
import { combined, provinces, type Count, type Detail, type Poll } from '../content'
import { api } from '../lib/api'
import { Label, Opinions, Brief } from './PollViews'

function Dialog({children,close}:{children:ReactNode;close:()=>void}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const dialog=ref.current!
    dialog.showModal()
    return ()=>dialog.close()
  },[])
  return <dialog ref={ref} className="sheet" onCancel={close} aria-labelledby="sheet-title" onClick={e=>{if(e.target===ref.current) close()}}>
    <div className="sheet-content">
      <button aria-label="닫기" className="close" onClick={close}><X/></button>
      {children}
    </div>
  </dialog>
}

export function CreatePoll({close,created}:{close:()=>void;created:(id:number|null)=>void}) {
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.currentTarget))
    if (String(data.title).trim().length<4) return setError('질문을 네 글자 이상 적어 주세요.')
    setError(''); setBusy(true)
    try {
      const {id}=await api<{id:number|null}>('/api/polls',{method:'POST',body:JSON.stringify(data)})
      created(id)
    } catch(err) {setError((err as Error).message);setBusy(false)}
  }
  return <Dialog close={close}><h2 id="sheet-title">정치 투표 만들기</h2>
    <form className="make" autoComplete="off" onSubmit={submit}>
      <label>투표 질문<input name="title" placeholder="찬성 또는 반대로 답할 수 있는 질문을 적어 주세요" maxLength={80} minLength={4} required/></label>
      <label>설명 <span>(선택)</span><textarea name="description" placeholder="어떤 내용인지 간단히 소개해 주세요" maxLength={500} rows={4}/></label>
      <p>질문과 설명은 익명으로 공개돼요. 진행 중인 투표가 5개면 빈자리가 생길 때 등록 순서대로 시작해요. 대기 중인 질문은 내 투표에서 볼 수 있어요.</p>
      {error && <p role="alert">{error}</p>}
      <button disabled={busy} className="primary">{busy?'등록 중…':'투표 등록하기'}</button>
    </form>
  </Dialog>
}

function Bar({counts}:{counts:Count}) {
  const yes = Math.round(counts.yes/(counts.yes+counts.no)*1000)/10
  const no = Math.round((100-yes)*10)/10
  return <div className="bar-group">
    <div className="bar-numbers"><span>찬성 {yes}%</span><span>반대 {no}%</span></div>
    <div className="bar"><div style={{width:`${yes}%`}}/></div>
  </div>
}

function Results({poll}:{poll:Poll}) {
  const counts={yes:poll.yes,no:poll.participants-poll.yes}
  const regions=poll.regions
  const [all,setAll]=useState(false)
  const rows = [...regions]
  if(all) for(const region of provinces) if(!rows.some(row=>row.region===region)) rows.push({region,total:0,counts:null})
  return <section className="results">
    <div className="total"><h3>전체 결과 <span>{poll.participants.toLocaleString()}표</span></h3>{poll.participants?<Bar counts={counts}/>:<p>아직 투표가 없어요.</p>}
      <div className="breakdown"><span>{counts.yes.toLocaleString()}표</span><span>{counts.no.toLocaleString()}표</span></div>
    </div>
    <Opinions poll={poll}/>
    <div className="result-title"><h3><MapPin size={19}/>지역별 결과</h3><button onClick={()=>setAll(v=>!v)}>{all?'참여 지역만':'전국 16개 지역 보기'}</button></div>
    <p>참여자가 직접 선택한 지역별 결과예요. 전남과 광주는 전남광주통합특별시로 합산해요.</p>
    <div className="region-table">{rows.map(({region,total,counts})=><div className="region-row" key={region}>
      <strong>{region===combined?<>전남광주<wbr/>통합특별시</>:region}</strong>{counts?<Bar counts={counts}/>:<span>아직 투표가 없어요</span>}<span>{total.toLocaleString()}표</span>
    </div>)}</div>
    <p>테스트 중인 민심에서는 중복 투표도 포함해요.</p>
  </section>
}

export type Panel = {poll:Poll;target?:'comments'|'results'}
export function PollDialog({panel,close,update}:{panel:Panel;close:()=>void;update:(poll:Poll)=>void}) {
  const {target}=panel
  const [detail,setDetail]=useState<Detail>()
  const [tab,selectTab]=useState(target==='comments'?'comments':'vote')
  const [message,setMessage]=useState('')
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const poll=panel.poll
  const url=`/api/polls/${poll.id}`
  const accept = (d:Detail)=>{setDetail(d);update(d.poll)}
  useEffect(()=>{
    let active=true
    const timer=window.setTimeout(()=>{
      api<Detail>(url).then(d=>{if(active)accept(d)},err=>{if(active)setError(err.message)})
    },0)
    return ()=>{active=false;window.clearTimeout(timer)}
  },[url])
  async function send() {
    setBusy(true); setError('')
    try {
      await api(`${url}/comments`,{method:'POST',body:JSON.stringify({message})})
      setMessage('')
      const result=await api<Detail>(url)
      accept(result)
    } catch(err) {setError((err as Error).message)} finally {setBusy(false)}
  }
  return <Dialog close={()=>{if(!busy)close()}}>
    <Label category={poll.category}/>
    <h2 id="sheet-title">{poll.title}</h2>
    <Brief poll={poll} heading="h3"/>
    <nav className="tabs">
      <button onClick={()=>selectTab('vote')} aria-pressed={tab==='vote'}>투표 결과</button>
      <button onClick={()=>selectTab('comments')} aria-pressed={tab==='comments'}><MessageCircle size={17}/>댓글 {poll.comments}</button>
    </nav>
    {error && <p role="alert">{error}</p>}
    {tab==='vote' ? <Results poll={poll}/> : <section className="discussion">
        <form onSubmit={e=>{e.preventDefault();void send()}}>
          <textarea name="comment" autoComplete="off" aria-label="댓글 내용" value={message} onChange={e=>setMessage(e.target.value)} placeholder="서로 존중하며 의견을 남겨 주세요" maxLength={500} rows={3} required/>
          <div><span>익명으로 공개돼요</span><button className="primary" disabled={!message.trim()||busy}>댓글 등록</button></div>
        </form>
        {detail?.comments.length===0 && <p>아직 댓글이 없어요. 첫 의견을 남겨 보세요.</p>}
        {detail?.poll && detail.poll.comments>50 && <p>최근 댓글 50개를 표시해요.</p>}
        {detail?.comments.map(c=><article key={c.id}><b>익명</b><time>{new Date(c.created_at).toLocaleString('ko-KR',{dateStyle:'medium',timeStyle:'short'})}</time><p>{c.message}</p></article>)}
      </section>}
  </Dialog>
}
