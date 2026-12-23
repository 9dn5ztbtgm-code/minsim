import { useMemo } from 'react'
import { ChevronRight, MapPin } from 'lucide-react'
import { combined, type Breakdown, type Poll } from '../content'
import { mapGeometry } from './mapGeometry'

function tint(margin:number,total:number,top:boolean) {
  if(!total)return top?'#e0e9f6':'#c9d8eb'
  const from=top?[241,243,252]:[220,224,239]
  const to=margin>0?(top?[80,143,255]:[29,83,226]):(top?[255,131,126]:[234,54,83])
  return `rgb(${from.map((v,i)=>Math.round(v+(to[i]-v)*Math.abs(margin)**.72)).join(',')})`
}

export type LocationProps = {region:string;choose:(name:string)=>void}

function Country({rows,region,choose}:{rows:Breakdown[]}&LocationProps) {
  const features=useMemo(()=>mapGeometry(rows),[rows])
  return <svg viewBox="-72 -25 612 686" className="korea" role="group" aria-label="대한민국 16개 지역 투표 지도">
    <defs>{features.map(f=><linearGradient key={f.id} id={`shade-${f.id}`} x1="0" y1="0" x2=".2" y2="1">
      <stop offset="0" stopColor={tint(f.margin,f.total,true)}/>
      <stop offset="1" stopColor={tint(f.margin,f.total,false)}/>
    </linearGradient>)}</defs>
    <g className="land">{features.map(f=><path key={f.id} data-area={f.name} fillRule="evenodd" d={f.path} fill={`url(#shade-${f.id})`}
      onClick={()=>choose(f.name)} className={f.name===region?'selected':''}/>)}</g>
    {features.map(({id,name,x,y,path,label,total,margin})=>{
      const [lx,ly]=label??[x,y]
      const side=lx<x?1:-1
      const dark=!label&&Math.abs(margin)>.57
      const selected=region===name
      const merged=name===combined
      const width=merged?151:label?106:80
      return <g key={id} className={'province'+(label?' metro':'')+(dark?' contrast':'')+(selected?' chosen':'')}>
        {selected&&<path className="area-ring" d={path}/>}
        {label&&<g className="leader">
          <path d={`M${lx+side*32},${ly} L${lx+side*(merged?80:57)},${ly} L${x},${y}`}/>
          <circle cx={x} cy={y} r="5"/>
        </g>}
        <g className="map-label" style={{transform:`translate(${lx}px, ${ly}px)`}}
          role="button" aria-label={`${name} ${total.toLocaleString()}표`} aria-pressed={selected} tabIndex={0}
          onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(name)}}} onClick={()=>choose(name)}>
          {label&&<rect className="hit" x={-width/2-6} y="-47" width={width+12} height="94"/>}
          <rect x={-width/2} y={merged?-36:label?-29:-23} width={width} height={merged?72:label?58:46} rx="18"/>
          <text y="1" textAnchor="middle" dominantBaseline="central">{merged?<><tspan x="0" y="-14">전남광주</tspan><tspan x="0" y="15">통합특별시</tspan></>:name}</text>
        </g>
      </g>
    })}
  </svg>
}

export function KoreaMap({poll,region,choose,details,offline}:{poll:Poll;details:()=>void;offline:boolean}&LocationProps){
  const row=poll.regions.find(r=>r.region===region)
  const {yes,no}=row?.counts??{yes:0,no:0}
  const pct=row?.total?Math.round(yes*1000/row.total)/10:0
  return <section className="atlas" aria-labelledby="map-title">
    <div className="atlas-top"><h2 id="map-title">지역별 민심 지도</h2><span className={offline?'live waiting':'live'}>{offline?'연결 대기':'실시간'}</span>
      <button onClick={details}>표로 보기<ChevronRight size={16}/></button>
    </div>
    <div className="map-canvas">
      <Country rows={poll.regions} region={region} choose={choose}/>
      <div className="legend"><span>찬성 우세</span><i/><span>반대 우세</span></div>
    </div>
    <div className="map-report" aria-live="polite">
      {region?<><strong><MapPin size={17}/>{region} <small>{(yes+no).toLocaleString()}표</small></strong>
        {row?<div className="ratios"><span>찬성 {yes.toLocaleString()}표 ({pct}%)</span><span>반대 {no.toLocaleString()}표 ({Math.round((100-pct)*10)/10}%)</span></div>:<span>아직 투표가 없어요.</span>}</>:
        <span className="map-tip"><MapPin size={17}/>지도에서 지역을 선택해 보세요.</span>}
    </div>
    <div className="map-notes"><span>표가 많을수록 지역이 커져요.</span><span>찬반 격차가 클수록 색이 진해져요.</span></div>
  </section>
}
