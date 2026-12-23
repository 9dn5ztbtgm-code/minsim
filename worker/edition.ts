import type { Position, Positions } from '../src/content'

export type Issue={title:string; description:string; url:string; headline:string; date:string; positions:Positions}
export const keyOf=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^가-힣a-z0-9]/g,'').replace(/(에|을|를)?찬성하시나요$/,'')

const yna=(id:string)=>`https://www.yna.co.kr/view/AKR${id}`
const stance=(name:string, party:string, summary:string, url:string, date:string):Position=>({name,party,summary,url,date})
const court=yna('20261210177200001'), honors=yna('20261120121451001'), special=yna('20261106131151001')
const judges=yna('20260227171652001'), prosecution=yna('20260320113651001')

// These are paraphrases of the speakers' positions at publication, not quotations.
export const firstEdition:Issue[]=[
  {title:'조희대 대법원장 탄핵소추에 찬성하시나요?',
    description:'탄핵소추는 국회가 헌법재판소에 공직자를 자리에서 물러나게 할지 판단해 달라고 요청하는 절차예요. 국회가 12월 10일 소추안을 통과시켰지만, 파면을 결정하는 건 헌법재판소예요.',
    url:court,headline:'조희대 탄핵안 국회 통과…헌정사상 첫 대법원장 탄핵심판 개시',date:'2026-12-10',
    positions:{
      yes:stance('양부남','더불어민주당','재판 결과가 아니라 대법원장의 직무상 위법 여부를 따지는 일이며, 책임을 물을 수단은 탄핵소추뿐이라고 봤어요.',yna('20261213027551001')+'?section=politics%2Fnational-assembly','2026-12-13'),
      no:stance('정점식','국민의힘','대법원장을 탄핵해 판사들에게 정치권의 뜻을 따르라는 압력을 가하면 사법부의 독립이 흔들린다고 봤어요.','https://www.donga.com/news/Politics/article/all/20261210/135179626/1','2026-12-10')
    }},
  {title:'민주유공자 예우법에 찬성하시나요?',
    description:'민주화운동으로 숨지거나 실종된 사람, 장해를 입은 사람 중 법에서 정한 기준을 충족하면 민주유공자로 등록하는 법이에요. 본인과 가족에게 의료비와 요양비 등을 지원해요.',
    url:honors,headline:'민주유공자법, 與주도 국회 통과…국힘 “운동권 특혜법” 반발',date:'2026-11-20',
    positions:{
      yes:stance('우원식','더불어민주당','민주화에 기여한 이들을 국가가 유공자로 인정하는 일이 대한민국의 정체성을 세우는 데 중요하다고 봤어요.',honors,'2026-11-20'),
      no:stance('김태규','국민의힘','인정 기준이 모호하고 이미 보상을 받은 사람에게 의료·요양 지원까지 더해질 수 있다고 지적했어요.',honors,'2026-11-20')
    }},
  {title:'조작기소 의혹 특검에 찬성하시나요?',
    description:'특검은 특정 사건을 따로 맡는 특별검사예요. 이 법은 이재명 대통령 관련 사건 등에서 윤석열 정부 당시 수사기관이 증거나 혐의를 조작해 재판에 넘겼다는 의혹을 수사하도록 해요.',
    url:special,headline:'조작기소 특검법안, 與주도로 국회통과…국힘 “이재명 방탄악법”',date:'2026-11-06',
    positions:{
      yes:stance('양부남','더불어민주당','수사기관의 잘못이 드러나면 처벌해 같은 일이 반복되지 않도록 하는 게 특검의 목적이라고 설명했어요.','https://www.ytn.co.kr/_ln/0101_202611061036040043','2026-11-06'),
      no:stance('주진우','국민의힘','대통령과 관련된 사건을 다루는데 민주당이 후보를 추천하고 대통령이 특검을 임명하면 이해가 충돌한다고 봤어요.',special,'2026-11-06')
    }},
  {title:'기소를 맡는 공소청 신설에 찬성하시나요?',
    description:'기소는 범죄 혐의가 있는 사람을 재판에 넘기는 일이에요. 공소청법은 한 기관에 모여 있던 수사와 기소를 분리해 공소청 검사가 기소와 재판 진행을 맡도록 하는 법이에요.',
    url:prosecution,headline:'공소청법, 與주도로 본회의 통과…중수청법도 내일 의결 전망',date:'2026-03-20',
    positions:{
      yes:stance('정청래','더불어민주당','수사와 기소를 나누면 검찰이 독점하던 권한을 분산할 수 있다고 평가했어요.','https://www.donga.com/news/Politics/article/all/20260320/133571781/2','2026-03-20'),
      no:stance('이달희','국민의힘','공소청과 중대범죄수사청을 두는 개편으로 검사와 수사관이 정치권의 영향 아래 놓일 수 있다고 봤어요.',prosecution,'2026-03-20')
    }},
  {title:'대법관을 14명에서 26명으로 늘리는 데 찬성하시나요?',
    description:'대법관은 대법원에서 사건을 최종 판단하는 법관이에요. 국회를 통과한 개정안은 2028년부터 3년 동안 매년 4명씩 늘려 대법관을 26명으로 정했어요.',
    url:yna('20260228046251001'),headline:'대법관 14→26명 증원법, 與주도 국회 통과',date:'2026-02-28',
    positions:{
      yes:stance('김용민','더불어민주당','대법관이 너무 적어 업무가 몰리고 재판이 늦어져 국민이 피해를 본다며 증원이 필요하다고 했어요.',judges,'2026-02-27'),
      no:stance('송석준','국민의힘','정권에 유리한 인물을 대법관으로 임명해 재판에 영향을 미치려는 시도라고 비판했어요.',judges,'2026-02-27')
    }}
]

function debate(id:string, title:string, description:string, headline:string, yes:[string,string,string],no:[string,string,string]):Issue{
  const url=`https://www.yna.co.kr/view/${id}`,date=`${id.slice(3,7)}-${id.slice(7,9)}-${id.slice(9,11)}`
  return {title,description,url,headline,date,positions:{yes:stance(...yes,url,date),no:stance(...no,url,date)}}
}

export const standby=[
  debate('MYH20261220000600038','더 걷힌 세금으로 국민배당을 지급하는 데 찬성하시나요?',
    '국민배당은 반도체 호황으로 예상보다 많이 걷힌 세금 일부를 국민에게 나눠 주자는 구상이에요. 12월 20일 보도 당시 지급 대상과 방식은 정해지지 않았어요.',
    'K-보너스 범여권 갑론을박…野 “민심 나락 돈풀기”',
    ['김민석','더불어민주당','반도체 호황의 혜택이 가계에 충분히 돌아가지 않는다며 초과 세수를 활용한 배당을 제안했어요.'],
    ['정점식','국민의힘','국민의 불만을 돈으로 잠재우려는 인기 위주의 정책이라고 비판했어요.']),
  debate('AKR20261022098651001','가상자산 소득에 대한 과세를 더 미루지 않는 데 찬성하시나요?',
    '가상자산을 거래해 얻은 소득에 세금을 매기는 제도예요. 2026년 10월 국정감사에서는 2027년 1월로 예정된 시행을 더 미룰지가 쟁점이었어요.',
    '與 “가상자산 과세 더 유예 안돼”·野 “인프라 미비”…국감 공방',
    ['윤후덕','더불어민주당','국회가 합의해 정한 과세를 계속 미루면 정책에 대한 신뢰가 흔들린다고 봤어요.'],
    ['임이자','국민의힘','해외 거래소의 거래 자료를 확보하기 어려워 국내 거래자만 세금을 내는 문제가 생길 수 있다고 지적했어요.']),
  debate('AKR20260909097300001','공공이 주택 공급을 주도하는 데 찬성하시나요?',
    '주택을 더 많이 짓기 위해 공공이 먼저 사업을 이끌고 민간의 참여를 끌어내는 방식이에요. 민간이 주도하고 공공은 부족한 부분만 채우는 방식과 차이가 있어요.',
    '여야, 부동산 이견 여전…“공공이 마중물”·“민간 고밀개발로”',
    ['민병덕','더불어민주당','주택 공급이 줄어든 상황에서 공공이 먼저 나서 민간의 투자와 참여를 이끌어야 한다고 봤어요.'],
    ['김은혜','국민의힘','도심 주택 공급은 민간에 맡기고 공공은 시장이 해결하지 못하는 부분을 보완해야 한다고 봤어요.']),
  {title:'검사의 직접 보완수사권 폐지에 찬성하시나요?',
    description:'보완수사권은 처음 수사에서 빠진 부분을 검사가 직접 조사할 수 있는 권한이에요. 국회에서 논의한 개정안은 검사가 직접 조사하는 대신 경찰에 추가 수사를 요청하도록 했어요.',
    url:yna('20260730154352001'),headline:'여야, 檢보완수사 폐지 본회의 격돌',date:'2026-07-30',positions:{
      yes:stance('김승원','더불어민주당','수사권과 기소권을 나누면 피해자의 권리와 공정한 재판을 받을 권리를 더 잘 지킬 수 있다고 봤어요.',yna('20260730154352001'),'2026-07-30'),
      no:stance('박형수','국민의힘','초기 수사에서 놓친 점을 다시 확인하는 장치가 사라지면 인권 보호에 빈틈이 생길 수 있다고 봤어요.',yna('20260727111200001'),'2026-07-27')
    }},
  {title:'법원의 확정판결에 대한 재판소원에 찬성하시나요?',
    description:'재판소원은 법원의 확정판결이 기본권을 침해했는지 헌법재판소에 판단을 요청하는 제도예요. 법에 정한 절차를 거치지 않은 경우 등 요건을 충족해야 해요.',
    url:judges,headline:'재판소원제법 與주도 본회의 통과',date:'2026-02-27',positions:{
      yes:stance('김기표','더불어민주당','헌법재판과 일반 재판은 성격이 달라 재판소원을 허용해도 같은 사건을 네 번 재판하는 건 아니라고 봤어요.',yna('20260211100351001'),'2026-02-11'),
      no:stance('나경원','국민의힘','정치권이 법원의 확정판결까지 뒤집을 수 있게 돼 사법부의 독립을 위협한다고 봤어요.',yna('20260211100351001'),'2026-02-11')
    }}
]

export function reserve(db:D1Database,issue:Issue,priority:number){
  return db.prepare(`INSERT OR IGNORE INTO issue_pool(issue_key,title,description,source_url,source_title,source_date,positions,priority)
    VALUES (?,?,?,?,?,?,?,?)`).bind(keyOf(issue.title),issue.title,issue.description,issue.url,issue.headline,issue.date,JSON.stringify(issue.positions),priority)
}
