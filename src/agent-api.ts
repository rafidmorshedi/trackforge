/** Shared, dependency-free calculation interface for agents and scripts. */
import {initialProject,loadProject,VERSION,OP35,type Project} from './model';
import {analyse,type Analysis} from './engine';
import {grid,optimise} from './optimizer';
import {reportEquations} from './report-model';
import {optimisationRates} from './report-parameters';

export const LIMITATION='Preliminary vertical-track structural screening only. Sample material properties, rates and acceptance criteria are illustrative; verify project-specific inputs, applicable standards, omitted checks and engineering approvals before use.';
export const version=VERSION;
export const methodology={version:VERSION,source:OP35,scope:'Selected Doyle OP35 beam-on-elastic-foundation methods and clearly labelled derived approximations.',limitations:LIMITATION,optimisation:'Exhaustive explicitly bounded finite grid, not a continuous global optimum. Traffic, geotechnical and cost assumptions must be supplied; speed does not automatically set dynamic factor.',units:'All inputs use the field units in project.schema.json. Costs are in the specified currency. No automatic unit conversions.'};

const units:Record<string,string>={
 length:'m (track length); sleeper length: mm',life:'years',gauge:'mm (rail centre distance)',axle:'tonnes per axle',annual:'million gross tonnes per year (MGT/year)',growth:'% per year',speed:'km/h',impact:'dimensionless dynamic load multiplier ≥ 1',offsets:'Comma-separated increasing axle offsets in metres, starting at 0',mass:'kg/m per rail',I:'cm⁴',Z:'cm³',E:'MPa',price:'Rail: currency/kg; sleeper: currency/unit',width:'mm',height:'mm',bearing:'effective bearing fraction, 0–1',seatCap:'kN·m',centreCap:'kN·m',spacing:'mm',ballast:'Design: mm; cost: currency/m³',capping:'Design: mm; cost: currency/m³',fill:'Design: mm; cost: currency/m³',ballastE:'MPa',cappingE:'MPa',fillE:'MPa',ballastAngle:'degrees',cappingAngle:'degrees',fillAngle:'degrees',subgradeK:'kN/mm per seat',padK:'kN/mm per seat',subgradeLimit:'kPa',cappingLimit:'kPa',fillLimit:'kPa',thickness:'mm',modulus:'MPa',limit:'kPa',unitCost:'currency/m³ (recorded; natural layers not costed)',spread:'degrees',fixedModulus:'Use supplied track modulus instead of approximate spring assembly',trackModulus:'N/mm²',railStress:'MPa',deflection:'mm',ballastPressure:'kPa',railSeat:'kN',supportFactor:'dimensionless ≥ 1',minBallast:'mm',minCapping:'mm',minFill:'mm',fatigueStress:'MPa',fatigueCycles:'cycles',fatigueSlope:'dimensionless S–N slope',soilStrength:'kPa',soilA:'dimensionless calibrated strain coefficient',soilM:'dimensionless exponent',soilB:'dimensionless exponent',deviatorRatio:'dimensionless',activeDepth:'mm',settlementLimit:'mm',installation:'currency/m',fastening:'currency per sleeper',formationWidth:'m',shoulder:'mm',discount:'real % per year',annualMaintenance:'currency/m/year',trafficMaintenance:'currency/m/year per annual MGT',renewalYear:'years',renewalFraction:'fraction of capital cost',maxCandidates:'integer candidate budget ≤ 100,000',schema:'TrackForge project schema version (1)',currency:'Currency code e.g. AUD',source:'Traceable source / basis',notes:'Basis of design, assumptions and unresolved issues'
};
type Schema=Record<string,unknown>;
function schema(v:unknown,key='',path=''):Schema{
 const description=key==='length'?(path.includes('sleepers')?'Sleeper length, mm':'Track length, m'):key==='price'?(path.includes('sleepers')?'Currency/sleeper':'Currency/kg of rail'):['ballast','capping','fill'].includes(key)?(path.includes('costs')?'Currency/m³':'Thickness, mm'):units[key]??(/(?:Min|Max|Step)$/.test(key)?'mm':undefined);
 const annotation=description?{description}:{};
 if(Array.isArray(v)){const example=v[0]??{id:'',name:'',thickness:0,modulus:0,limit:0,unitCost:0,spread:0};return {type:'array',items:schema(example,'',path+'[]'),...annotation};}
 if(v!==null&&typeof v==='object'){const entries=Object.entries(v);return {type:'object',properties:Object.fromEntries(entries.map(([k,val])=>[k,schema(val,k,path+'.'+k)])),required:entries.map(([k])=>k),...annotation};}
 return {type:typeof v==='number'?(key==='schema'||key==='maxCandidates'?'integer':'number'):typeof v,...(key==='schema'?{const:1}:{}),...annotation};
}
export const projectSchema=schema(initialProject());
const objectiveSchema={type:'string',enum:['capital','lifecycle'],description:'Cost objective; defaults to capital.'};
const args=(properties:Record<string,unknown>={},required:string[]=[])=>({type:'object',properties,required,additionalProperties:false});
const projectArgs=args({project:projectSchema},['project']);
export const toolDefinitions=[
 {name:'get_example_project',description:'Get a complete illustrative project JSON template (not a verified design).',inputSchema:args()},
 {name:'get_methodology',description:'Get method, scope, units and limitations.',inputSchema:args()},
 {name:'validate_project',description:'Validate a complete project and optimisation grid. Does not establish engineering adequacy.',inputSchema:projectArgs},
 {name:'analyse_design',description:'Assess the current design and return all checks, costs, calculation traces, parameter explanations and assumptions.',inputSchema:projectArgs},
 {name:'optimise_track',description:'Search the explicit bounded grid for the cheapest configuration within implemented screening limits. Returns both cost optima, selected design and its full calculations. Never silently treats an infeasible candidate as a recommendation.',inputSchema:args({project:projectSchema,objective:objectiveSchema,includeCandidates:{type:'boolean',description:'Include all enumerated candidates; may be large. Default false.'}},['project'])},
 {name:'get_unit_rates',description:'Return all catalogue and shared unit-rate assumptions for the supplied project.',inputSchema:projectArgs}
] as const;
export function getExampleProject(){return initialProject();}
export function validateProject(project:unknown){try{const p=loadProject(project);let searchError:string|null=null;let combinations:number|null=null;try{combinations=grid(p).total}catch(e){searchError=String(e)}return {valid:true,errors:[],searchValid:!searchError,searchError,combinations};}catch(e){return {valid:false,errors:[e instanceof Error?e.message:String(e)],searchValid:false,searchError:null,combinations:null};}}
function calculation(p:Project,a:Analysis){return {modelVersion:VERSION,scope:LIMITATION,project:{...p,design:a.configuration},analysis:a,equations:reportEquations(p,a),unitRates:optimisationRates(p)}}
export function analyseDesign(project:unknown){const p=loadProject(project);return calculation(p,analyse(p));}
export function selectedSearch(project:unknown,objective:unknown='capital'){
 if(objective!=='capital'&&objective!=='lifecycle')throw Error('objective must be capital or lifecycle');
 const p=loadProject(project),search=optimise(p);
 const selected=objective==='lifecycle'?search.bestLifecycle:search.bestCapital;
 return {p,search,selected,objective};
}
export function optimiseTrack(project:unknown,objective:unknown='capital',includeCandidates=false){
 const {p,search,selected,objective:chosen}=selectedSearch(project,objective);
 const {candidates,...summary}=search;
 return {modelVersion:VERSION,scope:LIMITATION,objective:chosen,status:selected?'within_model_limits':'no_feasible_candidate',search:includeCandidates?{...summary,candidates}:summary,selected,result:selected?calculation(p,analyse(p,selected.design)):null};
}
export function getUnitRates(project:unknown){const p=loadProject(project);return {currency:p.currency,unitRates:optimisationRates(p)};}
export function invokeTool(name:string,input:unknown={}){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Tool arguments must be a JSON object');
 const a=input as Record<string,unknown>;
 switch(name){
  case 'get_example_project':return getExampleProject();
  case 'get_methodology':return methodology;
  case 'validate_project':return validateProject(a.project);
  case 'analyse_design':return analyseDesign(a.project);
  case 'optimise_track':if(a.includeCandidates!==undefined&&typeof a.includeCandidates!=='boolean')throw Error('includeCandidates must be boolean');return optimiseTrack(a.project,a.objective,a.includeCandidates===true);
  case 'get_unit_rates':return getUnitRates(a.project);
  default:throw Error('Unknown tool: '+name);
 }
}
