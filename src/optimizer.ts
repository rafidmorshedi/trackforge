import {type Project,type Configuration,validate} from './model';
import {analyse} from './engine';
export type Candidate={design:Configuration;capital:number;lifecycle:number;ratio:number;governing:string;feasible:boolean;error?:string};
export type SearchResult={total:number;evaluated:number;feasible:number;rejected:number;invalid:number;seconds:number;bestCapital:Candidate|null;bestLifecycle:Candidate|null;nearest:Candidate|null;shortlist:Candidate[];candidates:Candidate[];objectiveNote:string};
function values(min:number,max:number,step:number){if(![min,max,step].every(Number.isFinite)||min<0||max<min||step<=0)throw Error('Invalid optimisation grid');const n=Math.floor((max-min)/step+1e-8)+1;if(n>500)throw Error('Each grid must have <=500 values');return Array.from({length:n},(_,i)=>min+i*step);}
export function grid(p:Project){const q=p.search;
 const spacing=values(q.spacingMin,q.spacingMax,q.spacingStep),ballast=values(q.ballastMin,q.ballastMax,q.ballastStep),capping=values(q.cappingMin,q.cappingMax,q.cappingStep),fill=values(q.fillMin,q.fillMax,q.fillStep);
 const total=p.rails.length*p.sleepers.length*spacing.length*ballast.length*capping.length*fill.length;
 if(total>Math.min(100000,q.maxCandidates)||!Number.isFinite(q.maxCandidates)||q.maxCandidates<=0)throw Error('Search exceeds candidate budget ('+total.toLocaleString()+' combinations); narrow the grid (maximum 100,000).');
 return {spacing,ballast,capping,fill,total};
}
export function optimise(p:Project,progress?:(done:number,total:number)=>void):SearchResult{
 const errs=validate(p);if(errs.length)throw Error(errs.join('; '));const axes=grid(p),start=performance.now(),candidates:Candidate[]=[];
 let feasible=0,invalid=0,bestCapital:Candidate|null=null,bestLifecycle:Candidate|null=null,nearest:Candidate|null=null;
 let done=0;const shortlist:Candidate[]=[];
 for(const r of p.rails)for(const s of p.sleepers)for(const spacing of axes.spacing)for(const ballast of axes.ballast)for(const capping of axes.capping)for(const fill of axes.fill){
 const design={railId:r.id,sleeperId:s.id,spacing,ballast,capping,fill};let c:Candidate;
 try{const a=analyse(p,design,false);c={design,capital:a.cost.capital,lifecycle:a.cost.lifecycle,ratio:a.maxRatio,governing:a.governing,feasible:a.feasible&&Number.isFinite(a.cost.capital)&&Number.isFinite(a.cost.lifecycle)};if(c.feasible){feasible++;if(!bestCapital||c.capital<bestCapital.capital)bestCapital=c;if(!bestLifecycle||c.lifecycle<bestLifecycle.lifecycle)bestLifecycle=c;shortlist.push(c);shortlist.sort((x,y)=>x.capital-y.capital||x.ratio-y.ratio);if(shortlist.length>10)shortlist.pop()}if(!nearest||c.ratio<nearest.ratio)nearest=c;}catch(e){invalid++;c={design,capital:NaN,lifecycle:NaN,ratio:NaN,feasible:false,governing:'Invalid configuration',error:String(e)}}
 candidates.push(c);done++;if(done%100===0||done===axes.total)progress?.(done,axes.total);
 }
 return {total:axes.total,evaluated:done,feasible,rejected:done-feasible-invalid,invalid,seconds:(performance.now()-start)/1000,bestCapital,bestLifecycle,nearest,shortlist,candidates,objectiveNote:'Exhaustive finite grid; best enumerated configuration satisfying implemented screening checks only. Not a continuous or standards-compliant global optimum. Maintenance assumptions may make lifecycle ranking identical to capital ranking.'}
}
