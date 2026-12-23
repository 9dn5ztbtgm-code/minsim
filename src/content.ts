export const content = {
  title: '민심 | 오늘의 정치 투표와 이주의 화제상',
  description: '오늘의 정치 이슈에 의견을 남기고 지역별 민심과 이주의 화제상을 확인해 보세요.',
  owner: { title: '민심 커뮤니티 관리' },
}

export const categories = ['정치'] as const
export type Category = typeof categories[number]
export type Choice = 'yes' | 'no'
export type Position = { name:string; party:string; summary:string; url:string; date:string }
export type Positions = Record<Choice, Position>
export type Poll = {
  id: number; category: Category; title: string; description: string; created_at: string;
  mine: number; choice: Choice | null; participants: number; yes: number; comments: number; regions: Breakdown[]
  source_url:string|null; source_title:string|null; source_date:string|null
  positions:Positions|null
  active:number; round_start:number; round_votes:number; opinions:Record<Choice,RankedOpinion[]>
}
export type RankedOpinion = { opinion:string; total:number }
export type Winner = { id:number; title:string; total:number; yes:number }
export type Week = { start:string; end:string; winners:Winner[] }
export type Feed = { polls:Poll[]; weeks:Week[]; now:number; daily:{count:number; due:boolean; available:boolean}; pending:{title:string;id:number}[] }
export type Count = { yes: number; no: number }
export type Breakdown = { region: string; total: number; counts: Count | null }
export type PollComment = { id: number; message: string; created_at: string }
export type Detail = {
  poll: Poll; counts: Count | null; regions: Breakdown[]; comments: PollComment[]
}
export const combined = '전남광주통합특별시'
export const provinces = ['서울','경기','인천','강원','대전','세종','충북','충남','전북',combined,'대구','부산','울산','경북','경남','제주']
