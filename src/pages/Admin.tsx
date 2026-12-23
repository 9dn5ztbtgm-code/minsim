import { useEffect, useState } from 'react'
import { content } from '../content'
import { OwnerGate, useOwner } from '../owner/OwnerGate'
import type { Row } from '../lib/data'

type Entry = Row & { title: string; message?: string; hidden: number }

export default function Admin() {
  return <OwnerGate title={content.owner.title}><Moderation /></OwnerGate>
}

function Moderation() {
  const { data, leave } = useOwner()
  const [tab, change] = useState('polls')
  const [rows, setRows] = useState<Entry[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let active = true
    setRows([])
    setError('')
    data.list<Entry>(tab).then(r => { if (active) setRows(r) }, e => { if (active) setError(e.message) })
    return () => { active = false }
  }, [data, tab])
  async function toggle(entry: Entry) {
    setBusy(true)
    setError('')
    try {
      const { hidden } = await data.update<Entry>(tab, entry.id, { hidden: 1 - entry.hidden })
      setRows(old => old.map(r => r.id === entry.id ? {...r, hidden} : r))
    } catch(e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  return <main className="max-w-3xl mx-auto p-6">
    <div className="flex justify-between mb-6"><h1 className="font-bold text-2xl">{content.owner.title}</h1><button onClick={leave}>나가기</button></div>
    <nav className="flex gap-4 mb-4">{['polls','comments'].map((t,i) => <button key={t} disabled={busy} className={tab===t?'text-blue-700 font-bold':''} onClick={() => change(t)}>{i?'댓글':'투표'}</button>)}</nav>
    {error && <p role="alert">{error}</p>}
    {!rows.length && <p>표시할 항목이 없어요.</p>}
    {rows.map(r => <div key={r.id} className="flex items-center justify-between gap-3 bg-white border-b border-gray-200 p-4">
      <div className="min-w-0 wrap-anywhere"><b>{r.title}</b><p>{r.message}</p></div>
      <button disabled={busy} onClick={() => toggle(r)} className="shrink-0 text-blue-700">{r.hidden?'다시 공개':'숨기기'}</button>
    </div>)}
  </main>
}
