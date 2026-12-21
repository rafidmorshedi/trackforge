import {Card, Group, Text, Stack, Badge} from '@mantine/core';
import type {Project} from './model';
import {fmt, type Analysis} from './engine';
import {useState} from 'react';
export function Section({p,a}:{p:Project;a:Analysis}) {
 const [view,setView]=useState<'section'|'response'>('section');
 const d=a.configuration,s=p.sleepers.find(r=>r.id===d.sleeperId)!; const top=s.length/2+p.costs.shoulder,wide=Math.max(top+1.5*d.ballast,p.costs.formationWidth*500,s.length/2),scale=Math.min(270/wide,155/(s.height+172+d.ballast+d.capping+d.fill+100)),cx=300,base=200-(d.ballast+d.capping+d.fill)*scale/2;
 const x=(n:number)=>cx+n*scale,y=(n:number)=>base-n*scale;const rect=(w:number,h:number,z:number,color:string)=> <rect x={x(-w/2)} y={y(z)} width={w*scale} height={Math.max(0,h*scale)} fill={color}/>;
 const c=a.cases[0]; const plot=c?.plot||[], mx=Math.max(0.1,...plot.map(pt=>Math.abs(pt.moment))), minX=plot[0]?.x||0,maxX=plot.at(-1)?.x||1;
 const path=plot.map((pt,i)=>(i?'L':'M')+(45+(pt.x-minX)/(maxX-minX)*510)+','+(108-pt.moment/mx*75)).join(' ');
 return <Card withBorder padding="lg" radius="lg" className="diagram-card">
  <Group justify="space-between" mb="md"><div><Text fw={650}>Track preview</Text><Text c="dimmed" size="xs">Live model · schematic</Text></div><div className="view-switch"><button className={view==='section'?'active':''} onClick={()=>setView('section')}>Section</button><button className={view==='response'?'active':''} onClick={()=>setView('response')}>Response</button></div></Group>
  {view==='section'?<svg viewBox="0 0 600 275" role="img" aria-label="Schematic cross section of rail, sleepers, ballast, capping and fill" className="track-svg">
   <defs><pattern id="stones" width="23" height="18" patternUnits="userSpaceOnUse"><path d="M1 2L8 1 12 7 7 10 1 7ZM15 8L21 7 23 14 18 17 12 13Z" fill="#b5b9b2" stroke="#737d75" strokeWidth=".65"/></pattern><pattern id="earth" width="17" height="12" patternUnits="userSpaceOnUse"><path d="M0 12L12 0M12 12L17 7" stroke="#d0c0a7" strokeWidth="1"/></pattern></defs>
   <rect width="600" height="275" rx="12" fill="#f2f5f1"/>
   <path d="M25 246H575" stroke="#a9b7ab" strokeDasharray="4 5"/>
   {rect(wide*2,40,-d.ballast-d.capping-d.fill,'#a38c70')}
   {rect(p.costs.formationWidth*1000,d.fill,-d.ballast-d.capping,'#d3b895')}
   {rect(p.costs.formationWidth*1000,d.capping,-d.ballast,'#c4cfb6')}
   <path d={`M${x(-top)} ${y(0)}H${x(top)}L${x(top+1.5*d.ballast)} ${y(-d.ballast)}H${x(-top-1.5*d.ballast)}Z`} fill="#9ba69d" stroke="#6e7c72" strokeWidth="1"/>
   <path d={`M${x(-top)} ${y(0)}H${x(top)}L${x(top+1.5*d.ballast)} ${y(-d.ballast)}H${x(-top-1.5*d.ballast)}Z`} fill="url(#stones)"/>
   <rect x={x(-s.length/2)} y={y(s.height)} width={s.length*scale} height={s.height*scale} fill="#d9dfd9" stroke="#829087" rx="4"/>
   {[-p.gauge/2,p.gauge/2].map((r,i)=><g key={i} transform={`translate(${x(r)},${y(s.height)}) scale(${scale})`}><path d="M-75 0H75V-17L12 -25V-145L37 -150V-172H-37V-150L-12 -145V-25L-75 -17Z" fill="#3d5149" stroke="#243a31" strokeWidth={2/scale}/><rect x="-92" y="-2" width="184" height="9" rx="2" fill="#34483f"/></g>)}
   <g stroke="#56675c" strokeWidth="1" fill="none"><path d={`M${x(-p.gauge/2)} ${y(s.height+172)-10}v-16H${x(p.gauge/2)}v16`}/><path d={`M${x(-p.gauge/2)} ${y(s.height+172)-29}l6 3 -6 3M${x(p.gauge/2)} ${y(s.height+172)-29}l-6 3 6 3`}/></g>
   <text x={cx} y={y(s.height+172)-32} textAnchor="middle" fill="#43554b" fontSize="19">{fmt(p.gauge,0)} mm rail centres</text>
   <text x="18" y="261" fill="#617066" fontSize="15">Relative layer thickness · rail shape illustrative</text>
  </svg>:<svg viewBox="0 0 600 275" className="track-svg" role="img" aria-label="First traffic class rail bending response versus distance">
   <rect width="600" height="275" rx="12" fill="#f2f5f1"/><text x="45" y="24" fill="#455c50" fontSize="12">Rail bending moment · {c?.name} · kN·m</text>
   {[33,108,183].map((v,i)=><g key={v}><line x1="45" y1={v} x2="555" y2={v} stroke="#c8d1c9" strokeDasharray="3 4"/><text x="37" y={v+4} textAnchor="end" fontSize="10" fill="#617066">{fmt((1-i)*mx,1)}</text></g>)}
   {c?.positions.map((pt,i)=><g key={i}><line x1={45+(pt-minX)/(maxX-minX)*510} y1="32" x2={45+(pt-minX)/(maxX-minX)*510} y2="190" stroke="#a7b7aa" strokeDasharray="5 4"/></g>)}<path d={path} fill="none" stroke="#176b50" strokeWidth="2.4" strokeLinejoin="round"/>
   <text x="45" y="212" fontSize="11" fill="#56675c">{fmt(minX,1)} m</text><text x="555" y="212" textAnchor="end" fontSize="11" fill="#56675c">{fmt(maxX,1)} m</text><text x="45" y="250" fontSize="11" fill="#56675c">Dashed lines mark axle positions; sampled beam response.</text>
  </svg>}
  <Stack gap={9} mt="md">{[['Rail profile',p.rails.find(r=>r.id===d.railId)!.name,'#3d5149'],['Sleeper spacing',fmt(d.spacing,0)+' mm','#d9dfd9'],['Ballast',fmt(d.ballast,0)+' mm','#9ba69d'],['Capping',fmt(d.capping,0)+' mm','#c4cfb6'],['Structural fill',fmt(d.fill,0)+' mm','#d3b895']].map(([label,value,color])=><Group key={label} justify="space-between" wrap="nowrap"><Group gap={8} wrap="nowrap"><span className="swatch" style={{background:color}}/><Text size="sm" c="dimmed">{label}</Text></Group><Text size="sm" fw={550}>{value}</Text></Group>)}</Stack>
 </Card>
}
export function Snapshot({p,a}:{p:Project;a:Analysis}){return <Card withBorder radius="lg" padding="lg"><Group justify="space-between"><Text fw={650}>Live assessment</Text><Badge variant="light" color={a.feasible?'green':'orange'}>{a.feasible?'Within model limits':'Review required'}</Badge></Group><Text size="xs" c="dimmed" mt={4}>Preliminary model, not compliance approval</Text><div className="snapshot-cost"><Text size="xs" c="dimmed">Capital cost per metre</Text><Group align="baseline" gap="xs"><Text fw={730} size="xl" className="big-number">{fmt(a.cost.capital,0)}</Text><Text size="sm" c="dimmed">{p.currency}/m</Text></Group></div><Stack gap="xs">{[...a.checks].sort((x,y)=>y.ratio-x.ratio).slice(0,4).map(c=><div key={c.name}><Group justify="space-between" gap={4}><Text size="xs" fw={550}>{c.name}</Text><Text size="xs" c={c.ratio>1?'orange.8':'dimmed'}>{fmt(c.ratio*100,0)}%</Text></Group><div className="util-track"><span style={{width:Math.min(100,c.ratio*100)+'%',background:c.ratio>1?'#c87638':'#3e8d68'}}/></div></div>)}</Stack></Card>}
