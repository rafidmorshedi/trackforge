export const VERSION = '0.4.0';
export const OP35 = 'https://www.bitre.gov.au/sites/default/files/op_035.pdf';
export type Rail={id:string;name:string;mass:number;I:number;Z:number;E:number;price:number;source:string};
export type Sleeper={id:string;name:string;length:number;width:number;height:number;bearing:number;seatCap:number;centreCap:number;price:number;source:string};
export type Traffic={id:string;name:string;axle:number;annual:number;growth:number;speed:number;impact:number;offsets:string};
export type Layer={id:string;name:string;thickness:number;modulus:number;limit:number;unitCost:number;spread:number};
export type Configuration={railId:string;sleeperId:string;spacing:number;ballast:number;capping:number;fill:number};
export type Project={
 schema:1;name:string;length:number;life:number;currency:string;gauge:number;traffic:Traffic[];
 rails:Rail[];sleepers:Sleeper[];design:Configuration;
 ground:{ballastE:number;cappingE:number;fillE:number;ballastAngle:number;cappingAngle:number;fillAngle:number;subgradeK:number;padK:number;subgradeLimit:number;cappingLimit:number;fillLimit:number;layers:Layer[];fixedModulus:boolean;trackModulus:number};
 criteria:{railStress:number;deflection:number;ballastPressure:number;railSeat:number;supportFactor:number;minBallast:number;minCapping:number;minFill:number;fatigue:boolean;fatigueStress:number;fatigueCycles:number;fatigueSlope:number;cyclic:boolean;soilStrength:number;soilA:number;soilM:number;soilB:number;deviatorRatio:number;activeDepth:number;settlementLimit:number};
 costs:{ballast:number;capping:number;fill:number;installation:number;fastening:number;formationWidth:number;shoulder:number;discount:number;annualMaintenance:number;trafficMaintenance:number;renewalYear:number;renewalFraction:number};
 search:{spacingMin:number;spacingMax:number;spacingStep:number;ballastMin:number;ballastMax:number;ballastStep:number;cappingMin:number;cappingMax:number;cappingStep:number;fillMin:number;fillMax:number;fillStep:number;maxCandidates:number};
 notes:string;
};
export const uid=()=>Math.random().toString(36).slice(2,10);
const assumed='Demonstration assumption only; replace with supplier or project-verified data.';
export function initialProject():Project{return {
 schema:1,name:'Regional freight line',length:1000,life:30,currency:'AUD',gauge:1500,
 traffic:[{id:'freight',name:'Freight',axle:22.5,annual:10,growth:0,speed:80,impact:1.4,offsets:'0, 1.8, 8.2, 10'}],
 rails:[
 {id:'60E1',name:'60E1 (UIC60)',mass:60.21,I:3038.3,Z:333.6,E:210000,price:2.1,source:'EN 13674-1 profile data (nominal mass, Ix and head modulus; Z uses smaller head value). https://rails.arcelormittal.com/profiles/transport-rails/european-standards/ ; price and E are demonstration assumptions.'},
 {id:'54E1',name:'54E1 (UIC54)',mass:54.77,I:2337.9,Z:278.7,E:210000,price:2.1,source:'ArcelorMittal 54E1 drawing (nominal mass, Ix); head modulus derived from Ix and centroid distance 83.9 mm; price and E illustrative. https://projects.arcelormittal.com/cca/repo/FS/54E1_%28UIC54%29.pdf'},
 {id:'custom',name:'Custom light rail (example)',mass:45,I:1500,Z:190,E:210000,price:2.1,source:assumed}],
 sleepers:[
 {id:'concrete',name:'Concrete (example)',length:2500,width:250,height:220,bearing:.8,seatCap:33,centreCap:25,price:145,source:assumed},
 {id:'timber',name:'Timber (example)',length:2500,width:230,height:180,bearing:.8,seatCap:24,centreCap:18,price:125,source:assumed}],
 design:{railId:'60E1',sleeperId:'concrete',spacing:650,ballast:300,capping:150,fill:250},
 ground:{ballastE:150,cappingE:100,fillE:70,ballastAngle:35,cappingAngle:30,fillAngle:25,subgradeK:35,padK:120,subgradeLimit:120,cappingLimit:250,fillLimit:180,layers:[],fixedModulus:false,trackModulus:25},
 criteria:{railStress:160,deflection:4,ballastPressure:550,railSeat:160,supportFactor:1.15,minBallast:200,minCapping:100,minFill:0,fatigue:false,fatigueStress:120,fatigueCycles:2000000,fatigueSlope:3,cyclic:false,soilStrength:180,soilA:0.001,soilM:2,soilB:.15,deviatorRatio:.5,activeDepth:500,settlementLimit:10},
 costs:{ballast:100,capping:75,fill:55,installation:100,fastening:50,formationWidth:4.2,shoulder:300,discount:5,annualMaintenance:7,trafficMaintenance:.3,renewalYear:25,renewalFraction:.2},
 search:{spacingMin:550,spacingMax:800,spacingStep:50,ballastMin:200,ballastMax:450,ballastStep:50,cappingMin:100,cappingMax:250,cappingStep:50,fillMin:0,fillMax:500,fillStep:100,maxCandidates:100000},
 notes:'Illustrative inputs only. All permissible limits, costs, sleeper capacities, ground parameters and dynamic factors require project-specific verification. No compliance certification.'
};}
export function parseOffsets(s:string){return s.split(',').map(x=>x.trim()).filter(Boolean).map(Number)}
export function validate(p:Project):string[]{
 const errors:string[]=[]; const positive=(v:unknown,n:string,zero=false)=>{if(typeof v!=='number'||!Number.isFinite(v)||(zero?v<0:v<=0))errors.push(n+' must be '+(zero?'non-negative':'positive')+' and finite')};
 if(p.schema!==1)errors.push('Unsupported project schema');
 if(!p.name?.trim()) errors.push('Project name required');if(!p.currency?.trim())errors.push('Currency required');
 positive(p.length,'Track length');positive(p.life,'Design life');if(p.life>200)errors.push('Design life must be <= 200 years');positive(p.gauge,'Rail centre distance');
 if(!p.traffic.length)errors.push('Add at least one traffic class');
 if(p.traffic.length>20)errors.push('Maximum 20 traffic classes');
 for(const t of p.traffic){positive(t.axle,t.name+' axle mass');positive(t.annual,t.name+' annual tonnage',true);positive(t.speed,t.name+' speed',true);positive(t.impact,t.name+' dynamic factor');if(t.impact<1)errors.push(t.name+' dynamic factor must be >= 1');if(!Number.isFinite(t.growth)||t.growth<=-100||t.growth>100)errors.push(t.name+' growth must be > -100% and <= 100%');const a=parseOffsets(t.offsets);if(!a.length||a.length>16||a.some((v,i)=>!Number.isFinite(v)||v<0||(i>0&&v<=a[i-1]))||a[0]!==0)errors.push(t.name+' axle positions need 1–16 increasing offsets in metres starting at 0');if(a.at(-1)!>150)errors.push('Vehicle axle pattern length must be <=150 m');}
 for(const r of p.rails){for(const x of ['mass','I','Z','E','price'] as const)positive(r[x],r.name+' '+x,x==='price')}
 for(const s of p.sleepers){for(const x of ['length','width','height','bearing','seatCap','centreCap','price'] as const)positive(s[x],s.name+' '+x,x==='price');if(s.length<=p.gauge)errors.push(s.name+' length must exceed rail centre distance');if(s.bearing>1)errors.push(s.name+' bearing fraction must be <= 1')}
 if(!p.rails.some(r=>r.id===p.design.railId)||!p.sleepers.some(s=>s.id===p.design.sleeperId))errors.push('Select existing rail and sleeper');
 for(const x of ['spacing','ballast','capping','fill'] as const)positive(p.design[x],'Design '+x,x!=='spacing')
 const sleeper=p.sleepers.find(s=>s.id===p.design.sleeperId);if(sleeper&&p.design.spacing<=sleeper.width)errors.push('Sleeper spacing must exceed sleeper width');
 for(const [k,v] of Object.entries(p.ground))if(typeof v==='number'){positive(v,k);if(k.endsWith('Angle')&&v>=89)errors.push(k+' must be between 0 and 89 degrees')}
 for(const l of p.ground.layers){positive(l.thickness,l.name+' thickness');positive(l.modulus,l.name+' modulus');positive(l.limit,l.name+' allowable stress');positive(l.spread,l.name+' spread');if(l.spread>=89)errors.push('Layer spread angle must be <89');positive(l.unitCost,l.name+' unit cost',true)}
 for(const [k,v] of Object.entries(p.criteria))if(typeof v==='number')positive(v,k,k.startsWith('min')||k==='soilA');
 if(p.criteria.supportFactor<1)errors.push('Support factor must be >= 1');
 for(const [k,v] of Object.entries(p.costs))positive(v,k,true);
 if(p.costs.formationWidth<=0)errors.push('Formation width must be positive');
 if(p.costs.renewalFraction>1)errors.push('Renewal fraction must be <= 1');
 if(p.costs.discount>100)errors.push('Discount must be <= 100%');
 if(p.rails.length>100||p.sleepers.length>50||p.ground.layers.length>20)errors.push('Catalogue/layer limits exceeded');
 return errors;
}
export function loadProject(value:unknown):Project{
 if(!value||typeof value!=='object')throw Error('Invalid project JSON');
 const p=value as Project;
 const prototype=initialProject();
 function ensureShape(v:unknown,template:unknown,path:string):void {
  if(typeof template==='number'){if(typeof v!=='number'||!Number.isFinite(v))throw Error(path+' must be a finite number');return}
  if(typeof template==='string'||typeof template==='boolean'){if(typeof v!==typeof template)throw Error(path+' must be '+typeof template);return}
  if(Array.isArray(template)){if(!Array.isArray(v))throw Error(path+' must be an array');if(template.length)v.forEach((item,i)=>ensureShape(item,template[0],path+'['+i+']'));return}
  if(template&&typeof template==='object'){if(!v||typeof v!=='object'||Array.isArray(v))throw Error(path+' must be an object');for(const [k,t] of Object.entries(template))ensureShape((v as Record<string,unknown>)[k],t,path+'.'+k)}
 }
 ensureShape(value,prototype,'project');
 for(const l of p.ground.layers)ensureShape(l,{id:'',name:'',thickness:0,modulus:0,limit:0,unitCost:0,spread:0},'project.ground.layers');
 for(const entries of [p.traffic,p.rails,p.sleepers,p.ground.layers]){const ids=entries.map(x=>x.id);if(ids.some(x=>!x.trim())||new Set(ids).size!==ids.length)throw Error('Catalogue and traffic IDs must be nonempty and unique')}
 
 if(p.schema!==1||!Array.isArray(p.traffic)||!Array.isArray(p.rails)||!Array.isArray(p.sleepers)||!p.ground||!Array.isArray(p.ground.layers)||!p.criteria||!p.costs||!p.search||!p.design)throw Error('Expected a TrackForge schema 1 project');
 const errors=validate(p);if(errors.length)throw Error(errors.join('; '));return p;
}
