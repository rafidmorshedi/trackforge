import type {Project} from './model';
import type {SearchResult} from './optimizer';
export function saveBlob(blob:Blob,name:string){const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=name;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),5000)}
export function projectJSON(p:Project){return JSON.stringify(p,null,2)}
const csvCell=(v:unknown)=>'"'+String(v??'').replace(/"/g,'""')+'"';
export function candidateCSV(result:SearchResult){return [['rail','sleeper','spacing_mm','ballast_mm','capping_mm','fill_mm','capital_per_m','lifecycle_per_m','max_ratio','within_model_limits','governing','error'],...result.candidates.map(c=>[c.design.railId,c.design.sleeperId,c.design.spacing,c.design.ballast,c.design.capping,c.design.fill,Number.isFinite(c.capital)?c.capital:'',Number.isFinite(c.lifecycle)?c.lifecycle:'',Number.isFinite(c.ratio)?c.ratio:'',c.feasible,c.governing,c.error??''])].map(r=>r.map(csvCell).join(',')).join('\n')}
