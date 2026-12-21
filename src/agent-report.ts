import {loadProject} from './model';
import {analyse} from './engine';
import {selectedSearch} from './agent-api';
import {report} from './report';
export function generateDesignReport(input:unknown):ArrayBuffer{
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Expected {project, objective?}');
 const a=input as Record<string,unknown>;
 if(a.objective!==undefined){
  const {p,search,selected}=selectedSearch(a.project,a.objective);
  if(!selected)throw Error('No feasible candidate. Omit objective to report the current (potentially failing) design.');
  return report(p,analyse(p,selected.design),search).output('arraybuffer');
 }
 const p=loadProject(a.project);
 return report(p,analyse(p)).output('arraybuffer');
}
