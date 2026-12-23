import map from '@svg-maps/south-korea'
import { combined, type Breakdown } from '../content'

type Point = [number,number]
type Shape = { id:string; path:string }
type Region = { name:string; center:Point; radius:number; label?:Point }

// Anchors in MapSVG's 524 × 631 coordinate space. Offset the metro labels
// so small cities have their own readable, touchable targets at phone sizes.
const regions:Record<string,Region> = {
  'north-gyeongsang':{name:'경북',center:[321,248],radius:87},
  'south-gyeongsang':{name:'경남',center:[265,379],radius:56},
  'north-jeolla':{name:'전북',center:[165,344],radius:56},
  'south-jeolla':{name:combined,center:[152,431],radius:62,label:[26,511]},
  'north-chungcheong':{name:'충북',center:[223,216],radius:46},
  'south-chungcheong':{name:'충남',center:[129,263],radius:50},
  gangwon:{name:'강원',center:[276,109],radius:85},
  gyeonggi:{name:'경기',center:[181,164],radius:61},
  jeju:{name:'제주',center:[111,609],radius:41,label:[223,609]},
  incheon:{name:'인천',center:[119,133],radius:23,label:[-6,130]},
  seoul:{name:'서울',center:[152,127],radius:25,label:[-6,30]},
  sejong:{name:'세종',center:[176,247],radius:21,label:[-6,230]},
  daejeon:{name:'대전',center:[191,272],radius:22,label:[-6,330]},
  daegu:{name:'대구',center:[300,335],radius:27,label:[472,255]},
  ulsan:{name:'울산',center:[362,365],radius:30,label:[472,355]},
  busan:{name:'부산',center:[345,400],radius:27,label:[472,455]},
}

// The source contains only relative polygon rings (m ... z). Keep shared
// boundary vertices in one coordinate system through the entire animation.
function outlines(path:string) {
  let x=0,y=0
  return path.split('m').slice(1).map(ring=>{
    const numbers=(ring.match(/-?\d+(?:\.\d+)?/g)??[]).map(Number)
    const points:Point[]=[]
    for(let i=0;i<numbers.length;i+=2){
      x+=numbers[i];y+=numbers[i+1]
      points.push([x,y])
    }
    if(ring.includes('z')) [x,y]=points[0]
    return points
  })
}

const shapes=(map.locations as Shape[]).filter(shape=>shape.id!=='gwangju').map(({id,path})=>{
  // Remove the inner Gwangju ring as well as its separate polygon.
  const rings=outlines(path).filter(ring=>id!=='south-jeolla'||!ring.every(([x,y])=>x>122&&x<159&&y>394&&y<422))
  return {...regions[id],id,rings}
})

export function mapGeometry(results:Breakdown[]) {
  const rows=new Map(results.map(row=>[row.region,row]))
  const areas=shapes.map(shape=>({...shape,total:rows.get(shape.name)?.total??0}))
  const domestic=areas.reduce((sum,a)=>sum+a.total,0)
  // A smooth radial cartogram: expand the voted area and move all neighboring
  // edges by the same field, instead of scaling separate, overlapping cutouts.
  const lenses:{x:number;y:number;falloff:number;strength:number}[]=[]
  function project([px,py]:Point):Point {
    let x=px,y=py
    for(const lens of lenses){
      const dx=x-lens.x,dy=y-lens.y
      const scale=lens.strength*Math.exp(-(dx*dx+dy*dy)*lens.falloff)
      x+=dx*scale;y+=dy*scale
    }
    return [Math.round(x*10)/10,Math.round(y*10)/10]
  }
  for(const area of [...areas].sort((a,b)=>b.radius-a.radius)){
    if(!area.total)continue
    const [x,y]=project(area.center)
    const weight=.8*(1-1/(1+.52*Math.log1p(area.total)))+.2*Math.sqrt(area.total/domestic)
    lenses.push({x,y,falloff:1/(2*area.radius**2),strength:weight*(area.radius<32?1.45:.61)})
  }
  return areas.map(({id,name,rings,center,label,total})=>{
    const path=rings.map(ring=>'M'+ring.map(pt=>project(pt).join(',')).join(' ')+'Z').join('')
    const [x,y]=project(center)
    const counts=rows.get(name)?.counts
    const margin=counts&&total?(counts.yes-counts.no)/total:0
    return {id,name,x,y,label,total,path,margin}
  })
}
