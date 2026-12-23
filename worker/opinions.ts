import type { Choice } from '../src/content'

// Keep the actual text for the representative opinion. Only the grouping key
// is normalised. Compare within the same question and the same side only.
export function opinionKey(text:string){
  const key=text.normalize('NFKC').toLowerCase()
    .replace(/[.!?~\s]+$/,'')
    .replace(/((이?라고|다고)\s*생각(해요|합니다)|것\s*같(아요|습니다)|때문(이에요|입니다))$/,'')
    .replace(/(합니다|됩니다|이에요|입니다|습니다|해요|하다|한다|돼요|된다|이죠|예요|아요|어요|다|요)$/,'')
    .replace(/(세금|재정|예산|비용|부담|안전|효과|지원|청년|주거|경제|서민|혜택|국민|제도|규제|복지|정책|안정|폐지|도입|확대|낭비|도움)(을|를|이|가|도|은|는|에|의)(?=\s|[가-힣]|$)/g,'$1')
    .replace(/[^\p{L}\p{N}]/gu,'')
    .replace(/세금|혈세|재정/g,'예산').replace(/늘려|늘리|확충|증가/g,'확대')
    .replace(/절감|줄이|줄여|줄어들/g,'감소').replace(/공평/g,'공정')
    .replace(/(너무|매우|정말|굉장히)/g,'').replace(/(커|큽니|크)$/,'큼')
    .replace(/(필요|중요|부족|공정)(하|해)$/,'$1').replace(/(되|인것|이기)$/,'')
  return key||text.toLowerCase()
}

function pairs(key:string){
  const chunks=new Set<string>()
  for(let i=1;i<key.length;i++)chunks.add(key.slice(i-1,i+1))
  return chunks
}

export async function groupFor(db:D1Database,id:string,choice:Choice,text:string){
  const key=opinionKey(text)
  if(key.length<4)return key
  const matches=await db.prepare(`SELECT opinion_group AS name, count(*) AS total FROM votes
    WHERE poll_id=? AND choice=? AND opinion<>'' GROUP BY opinion_group ORDER BY total DESC, min(rowid) LIMIT 300`)
    .bind(id,choice).all<{name:string}>()
  const parts=pairs(key)
  const negative=/(않|없|안된|안돼|못|말아|반대|불필요|아니|부족|어렵|어려|줄어|감소|나쁘)/
  let best=key,score=.72
  for(const {name} of matches.results){
    if(name===key)return key
    if(negative.test(key)!==negative.test(name)||name.match(/\d+/g)?.join()!==key.match(/\d+/g)?.join())continue
    const other=pairs(name)
    let common=0
    for(const part of other)if(parts.has(part))common++
    const similarity=2*common/(parts.size+other.size)
    if(similarity>score){score=similarity;best=name}
  }
  return best
}
