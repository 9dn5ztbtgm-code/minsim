import { Hono } from 'hono'
import { getCookie, setCookie } from 'hono/cookie'
import { bodyLimit } from 'hono/body-limit'
import { type Bindings, bad, clean, describeError, ownerOnly, rateLimited, sha256 } from './lib'
import { provinces, type PollComment } from '../src/content'
import { availability, ensureFeed, fillToday, myQueue, release } from './daily'
import { nowSec, weeks, weeklyQuery } from './calendar'
import { assemble, cast, periods, pollQuery } from './tally'
import { groupFor } from './opinions'

type Identity = { author: string; voter: string }
const app = new Hono<{ Bindings: Bindings; Variables: Identity }>().basePath('/api')
const session = '__Host-hanpyo'

app.use('*', async (c,next) => {
  if (c.req.method !== 'GET' && !c.req.header('content-type')?.startsWith('application/json')) return bad(c,'요청 형식을 확인해 주세요.')
  await next()
  c.header('Cache-Control','private, no-store')
  c.header('X-Robots-Tag','noindex')
})
app.use('*', bodyLimit({maxSize: 12000, onError: c => bad(c,'입력 내용이 너무 길어요.')}))
app.get('/health', c => c.json({ok:true}))
app.get('/admin/summary',ownerOnly,c => c.json({ok:true}))

app.use('/polls/*',async (c,next) => {
  const member = c.req.header('x-baze-user')
  let id = getCookie(c,session) ?? ''
  if (!member && !/^[a-f0-9-]{36}$/.test(id)) {
    if (c.req.method !== 'GET') return bad(c,'쿠키를 허용하고 새로고침한 뒤 다시 시도해 주세요.',403)
    id = crypto.randomUUID()
    setCookie(c,session,id,{httpOnly:true,secure:true,path:'/',sameSite:'None',partitioned:true,maxAge:31536000})
  }
  const identity = member ? `member:${member}` : `anon:${id}`
  const [author,voter] = await Promise.all([sha256(`author:${identity}`),sha256(`vote:${identity}`)])
  c.set('author',author)
  c.set('voter',voter)
  await next()
})

app.post('/polls/daily',async c=>{
  const added=await fillToday(c.env)
  return c.json({added})
})

app.get('/polls',async c => {
  const now=nowSec(),db=c.env.DB
  const status=await ensureFeed(db,now)
  const query=pollQuery(db,now,c.var,null,c.req.query('history')==='1')
  if(!c.req.query('feed'))return c.json(assemble(await query.all()))
  const [info,awards,queue]=await db.batch([query,weeklyQuery(db,now),myQueue(db,c.var.author)])
  const daily=availability(c.env,now,status)
  return c.json({polls:assemble(info),weeks:weeks(now,awards),now,daily,pending:queue.results})
})
app.post('/polls',async c => {
  const body = await c.req.json().catch(()=>null)
  const title = clean(body?.title,81).replace(/\s+/g,' ')
  const description = clean(body?.description,501)
  if (title.length < 4 || title.length>80 || description.length>500) return bad(c,'질문은 4~80자, 설명은 500자 이내로 작성해 주세요.')
  if (await rateLimited(c,`create:${c.var.author}`,10,600)) return bad(c,'잠시 후 다시 만들어 주세요.',429)
  const db=c.env.DB,key='user:'+crypto.randomUUID()
  await ensureFeed(db,nowSec())
  const [,,live]=await db.batch([
    db.prepare('INSERT INTO issue_pool (issue_key,title,description,author,priority) VALUES (?,?,?,?,1)').bind(key,title,description,c.var.author),
    release(db,nowSec()),db.prepare('SELECT id FROM polls WHERE issue_key=?').bind(key)
  ])
  return c.json({id:(live.results[0] as {id:number}|undefined)?.id??null},201)
})

app.get('/polls/:id',async c => {
  const id = c.req.param('id')
  const db = c.env.DB
  const [info,comments] = await db.batch([
    pollQuery(db,nowSec(),c.var,id,true),
    db.prepare('SELECT id,message,created_at FROM comments WHERE poll_id=? AND hidden=0 ORDER BY id DESC LIMIT 50').bind(id),
  ])
  const [poll] = assemble(info)
  if (!poll) return bad(c,'찾을 수 없는 투표예요.',404)
  return c.json({poll,comments:comments.results as PollComment[],
    counts:{yes:poll.yes,no:poll.participants-poll.yes},regions:poll.regions})
})

app.post('/polls/:id/vote',async c => {
  const {choice,region,opinion:input} = await c.req.json().catch(()=>null) ?? {}
  if (choice !== 'yes' && choice !== 'no') return bad(c,'찬성 또는 반대를 선택해 주세요.')
  if (!provinces.includes(region)) return bad(c,'투표할 시·도를 선택해 주세요.')
  const opinion=clean(input,12001).replace(/[\p{Cf}\p{Cc}]+/gu,' ').replace(/\s+/g,' ').trim()
  if(opinion&&(!/[\p{L}\p{N}]/u.test(opinion)||opinion.length>200))return bad(c,'의견은 글자나 숫자를 포함해 200자 이내로 적거나 비워 주세요.')
  const id=c.req.param('id'),db=c.env.DB
  const group=opinion?await groupFor(db,id,choice,opinion):''
  const now=nowSec()
  const [result,info]=await db.batch([
    cast(db,now,id,c.var.voter,choice,region,opinion,group),
    pollQuery(db,now,c.var,id),
  ])
  if (!result.meta.changes) return bad(c,'마감됐거나 참여할 수 없는 투표예요.',409)
  return c.json(assemble(info)[0])
})
app.post('/polls/:id/comments',async c => {
  const body = await c.req.json().catch(()=>null)
  const message = clean(body?.message,501)
  if (!message || message.length>500) return bad(c,'댓글은 1~500자로 작성해 주세요.')
  if (await rateLimited(c,`comment:${c.var.author}`,25,300)) return bad(c,'잠시 뒤에 다시 댓글을 남겨 주세요.',429)
  const result = await c.env.DB.prepare('INSERT INTO comments(poll_id,message) SELECT id,? FROM polls WHERE id=? AND hidden=0').bind(message,c.req.param('id')).run()
  if (!result.meta.changes) return bad(c,'댓글을 달 수 없는 투표예요.',404)
  return c.json({ok:true},201)
})

app.get('/admin/polls',ownerOnly,async c=>{
  const { results } = await c.env.DB.prepare('SELECT id,title,description AS message,hidden FROM polls ORDER BY id DESC').all()
  return c.json({rows:results})
})
app.get('/admin/comments',ownerOnly,async c=>{
  const { results } = await c.env.DB.prepare('SELECT c.id,p.title,c.message,c.hidden FROM comments c JOIN polls p ON c.poll_id=p.id ORDER BY c.id DESC').all()
  return c.json({rows:results})
})
app.patch('/admin/:kind/:id',ownerOnly,async c=>{
  const {kind,id}=c.req.param()
  const {hidden}=await c.req.json().catch(()=>null) ?? {}
  if ((kind!=='polls' && kind!=='comments') || ![0,1].includes(hidden)) return bad(c,'항목을 확인해 주세요.')
  if(kind==='polls'&&!hidden){
    const db=c.env.DB,now=nowSec()
    const [restored]=await db.batch([
      db.prepare(`${periods} UPDATE polls SET hidden=0 WHERE id=?3 AND (
        hidden=0 OR (SELECT count(*) FROM eligible WHERE active=1)<5 OR
        (edition IS NOT NULL AND NOT EXISTS(SELECT 1 FROM issue_pool WHERE issue_key=polls.issue_key)) OR
        (unixepoch(created_at)<?4 AND (SELECT count(*) FROM votes WHERE poll_id=?3 AND created_at>=?4-86400 AND created_at<?4)<1000)) RETURNING id,hidden`)
        .bind(now,null,id,now-((now+32400)%86400))
    ])
    if(!restored.results.length)return bad(c,'진행 중인 투표가 5개예요. 자리가 비거나 투표가 마감되면 다시 공개할 수 있어요.',409)
    return c.json({row:restored.results[0]})
  }
  const row=await c.env.DB.prepare(`UPDATE ${kind} SET hidden=? WHERE id=? RETURNING id,hidden`).bind(hidden,id).first()
  if (!row) return bad(c,'항목을 찾을 수 없어요.',404)
  return c.json({row})
})
app.notFound(c=>bad(c,'찾을 수 없는 요청이에요.',404))
app.onError((err,c)=>{
  console.error({path:c.req.path,error:describeError(err)})
  return c.json({error:'잠시 뒤 다시 시도해 주세요.'},500)
})
export default app
