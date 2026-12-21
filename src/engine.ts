import {type Project,type Configuration,parseOffsets,OP35} from './model';
export type Trace={id:string;title:string;source:string;formula:string;latex?:string;inputs:string;substitution:string;result:number;unit:string;assumptions:string};
export type Check={name:string;value:number;limit:number;unit:string;ratio:number;status:'within'|'exceeds';detail:string};
export type CaseResult={name:string;wheel:number;dynamic:number;cycles:number;beta:number;moment:number;deflection:number;seat:number;stress:number;range:number;fatigue:number;ballast:number;formation:number;settlement:number;positions:number[];momentPeakX:number;deflectionPeakX:number;sampleCount:number;plot:{x:number;moment:number;deflection:number}[]};
export type Analysis={configuration:Configuration;checks:Check[];notes:string[];trace:Trace[];cases:CaseResult[];cost:{rail:number;sleepers:number;fastenings:number;ballast:number;capping:number;fill:number;installation:number;capital:number;lifecycle:number;maintenance:number;renewal:number};modulus:number;maxRatio:number;feasible:boolean;governing:string;layerStress:{name:string;depth:number;stress:number;limit:number}[]};
const round=(n:number)=>Number(n.toPrecision(7)).toString();
const src=(p:number,eq:string)=>'Doyle (1980), OP35, printed p. '+p+', '+eq+'; '+OP35;
const derived='TrackForge v0.1.0 — derived screening expression (not a verbatim OP35 equation)';
export const fmt=(n:number,d=2)=>Number.isFinite(n)?n.toLocaleString('en-AU',{maximumFractionDigits:d}):'Not finite';
export function growthSum(growth:number,years:number){const g=growth/100;const n=Math.floor(years),f=years-n;return (Math.abs(g)<1e-12?n:Math.expm1(n*Math.log1p(g))/g)+f*Math.pow(1+g,n)}
export function axleCycles(mgt:number,mass:number,growth:number,years:number){return mgt*1e6/mass*growthSum(growth,years)}
export function green(P:number,beta:number,x:number,k:number){const b=beta*Math.abs(x),e=Math.exp(-b),c=Math.cos(b),s=Math.sin(b);return {moment:P/(4*beta)*e*(c-s),deflection:P*beta/(2*k)*e*(c+s)}}
function sumAt(P:number,beta:number,x:number,k:number,axles:number[]){let moment=0,deflection=0;for(const a of axles){const r=green(P,beta,x-a,k);moment+=r.moment;deflection+=r.deflection}return {moment,deflection}}
const tan=(d:number)=>Math.tan(d*Math.PI/180);
export function analyse(p:Project,d:Configuration=p.design,detail=true):Analysis{
 const rail=p.rails.find(r=>r.id===d.railId)!,s=p.sleepers.find(r=>r.id===d.sleeperId)!;
 if(!rail||!s||d.spacing<=s.width||s.length<=p.gauge||d.ballast<0||d.capping<0||d.fill<0)throw Error('Incompatible track configuration');
 const traces:Trace[]=[],checks:Check[]=[],cases:CaseResult[]=[];
 const add=(id:string,title:string,source:string,formula:string,inputs:string,substitution:string,result:number,unit:string,assumptions:string,latex?:string)=>{if(detail)traces.push({id,title,source,formula,inputs,substitution,result,unit,assumptions,latex});return result};
 const check=(name:string,value:number,limit:number,unit:string,detail:string)=>{const ratio=limit===0?(value===0?0:Infinity):value/limit;checks.push({name,value,limit,unit,ratio,status:Number.isFinite(ratio)&&ratio<=1?'within':'exceeds',detail})};
 const A=s.length/2*s.bearing, B=s.width; // effective rectangular bearing patch per seat, mm
 const g=p.ground,C=p.criteria,S=d.spacing;
 let aa=A,bb=B,compliance=1/(g.padK*1000)+1/(g.subgradeK*1000);
 const layerParams=[{name:'Ballast',h:d.ballast,E:g.ballastE,angle:g.ballastAngle,limit:g.cappingLimit},{name:'Capping',h:d.capping,E:g.cappingE,angle:g.cappingAngle,limit:g.fillLimit},{name:'Structural fill',h:d.fill,E:g.fillE,angle:g.fillAngle,limit:g.subgradeLimit}];
 for(const l of layerParams){if(l.h){const aMid=aa+l.h*tan(l.angle),bMid=bb+l.h*tan(l.angle);const comp=l.h/(l.E*aMid*bMid);compliance+=comp;add('STIFF-'+l.name,l.name+' compliance',derived,'c = h/(E A_mid B_mid)','h mm; E MPa; A_mid, B_mid mm',round(l.h)+'/('+round(l.E)+' × '+round(aMid)+' × '+round(bMid)+')',comp,'mm/N','Series-spring approximation; effective area increases through layer.');aa+=2*l.h*tan(l.angle);bb+=2*l.h*tan(l.angle)}}
 const k=g.fixedModulus?g.trackModulus:1/(compliance*S); // N/mm2
 add('STIFF','Track modulus',derived,g.fixedModulus?'k = specified measured modulus':'k = 1/(s × sum(c_i))','k N/mm²; s mm; pad, layers and soil compliance mm/N',g.fixedModulus?round(k):'1/('+S+' × '+round(compliance)+')',k,'N/mm²','Approximate spring assembly inspired by OP35 Appendix A; fixed modulus is an external input. Natural layers below formation do not independently modify spring stiffness.');
 const I=rail.I*1e4,Z=rail.Z*1000,beta=Math.pow(k/(4*rail.E*I),.25);
 add('OP35-3.32-beta','Characteristic parameter',src(44,'Eq. 3.32'),'beta = (k/(4 E I))^(1/4)','k N/mm²; E N/mm²; I mm⁴','('+round(k)+'/(4 × '+rail.E+' × '+I+'))^(1/4)',beta,'1/mm','Uniform linear elastic continuous foundation; consistent N and mm.',String.raw`\beta=\left(\frac{k}{4EI}\right)^{1/4}`);
 // Spread a rectangular uniformly distributed seat force through granular layers. Overlap multiplier is a conservative lattice-envelope approximation.
 function stressAt(q:number,a:number,b:number){const overlapLong=Math.max(1,Math.ceil(b/S-1e-10));const overlapAcross=a>p.gauge?2:1;return {stress:q/(a*b)*1000*overlapLong*overlapAcross,overlapLong,overlapAcross};} // q N / mm² × 1000 -> kPa
 const layerGeometry:{name:string;depth:number;a:number;b:number;limit:number}[]=[];
 let dep=0;aa=A;bb=B;
 for(let i=0;i<layerParams.length;i++){
 const l=layerParams[i];dep+=l.h;aa+=2*l.h*tan(l.angle);bb+=2*l.h*tan(l.angle);
 const next=layerParams.slice(i+1).find(x=>x.h>0);
 if(l.h>0)layerGeometry.push({name:'Below '+l.name,depth:dep,a:aa,b:bb,limit:next?.name==='Capping'?g.cappingLimit:next?.name==='Structural fill'?g.fillLimit:g.subgradeLimit});
 }
 if(!layerGeometry.length)layerGeometry.push({name:'Formation surface',depth:0,a:aa,b:bb,limit:g.subgradeLimit});
 const form=layerGeometry.at(-1)!;
 // Additional site layers are evaluated at the top of each layer, under granular spread; they are not multilayer elastic FEA.
 for(const l of g.layers){layerGeometry.push({name:'Top of '+l.name,depth:dep,a:aa,b:bb,limit:l.limit});dep+=l.thickness;aa+=2*l.thickness*tan(l.spread);bb+=2*l.thickness*tan(l.spread)}
 const layerStress=layerGeometry.map(l=>({name:l.name,depth:l.depth,stress:0,limit:l.limit}));
 let fatigue=0,settlementEquivalent=0,worstForm=0,worstRailStress=0,worstDef=0,worstSeat=0,worstBal=0,worstMoment=0,worstCentre=0;
 for(const t of p.traffic){
 const offsets=parseOffsets(t.offsets).map(x=>x*1000),wheel=t.axle*1000*9.80665/2,P=wheel*t.impact,cycles=axleCycles(t.annual,t.axle,t.growth,p.life);
 add(t.id+'-P','Static wheel force — '+t.name,derived,'P_static = m g/2','axle mass kg; gravity 9.80665 m/s²',t.axle*1000+' × 9.80665 /2',wheel/1000,'kN','Equal wheel loads; no load transfer.',String.raw`P_s=\frac{mg}{2}`);
 add(t.id+'-D','Dynamic wheel force — '+t.name,derived,'P_dynamic = P_static × phi','phi is user-entered design dynamic multiplier',round(wheel/1000)+' × '+t.impact,P/1000,'kN','Speed recorded but no automatic impact factor inferred.');
 add(t.id+'-N','Design lifetime axle passages — '+t.name,derived,'N = 10^6 × MGT × sum((1+growth)^y)/m_axle','MGT/yr, tonnes/axle, annual growth fraction, years',t.annual+'e6 / '+t.axle+' × '+round(growthSum(t.growth,p.life)),cycles,'axles','Uniform mass within traffic class, fractional final year prorated.');
 const span=6/beta, xmin=-span,xmax=offsets.at(-1)!+span;
 const step=Math.min(S/8,1/(beta*16));const n=Math.min(5000,Math.max(1,Math.ceil((xmax-xmin)/step)));
 let maxM=0,minM=0,maxW=0,maxMX=xmin,minMX=xmin,maxWX=xmin;const plot:CaseResult['plot']=[];
 const pts=Array.from({length:n+1},(_,i)=>xmin+(xmax-xmin)*i/n).concat(offsets);
 for(let i=0;i<pts.length;i++){const x=pts[i],v=sumAt(P,beta,x,k,offsets);if(v.moment>maxM){maxM=v.moment;maxMX=x}if(v.moment<minM){minM=v.moment;minMX=x}if(Math.abs(v.deflection)>maxW){maxW=Math.abs(v.deflection);maxWX=x}if(detail&&i<=n&&i%Math.max(1,Math.floor(n/140))===0)plot.push({x:x/1000,moment:v.moment/1e6,deflection:v.deflection})}
 const M=Math.max(maxM,-minM),sigma=M/Z,range=(maxM-minM)/Z,q=maxW*k*S*C.supportFactor; // conservative continuous reaction using same absolute max disp
 add(t.id+'-M','Peak rail bending moment — '+t.name,src(44,'Eqs. 3.32–3.33'),'M(x)=sum[P/(4 beta) e^(-beta |x-a|) (cos(beta |x-a|)-sin(beta |x-a|))]','P N; beta 1/mm; x,a mm; axles '+t.offsets+' m','Sample '+pts.length+' locations; peak abs='+round(M/1e6),M/1e6,'kN·m','Superposed wheel loads; sampled envelope. Finite resolution, no discrete support or wheel/rail contact effects.',String.raw`M(x)=\sum_i\frac{P_i}{4\beta}e^{-\beta |x-a_i|}\left(\cos\beta |x-a_i|-\sin\beta |x-a_i|\right)`);
 add(t.id+'-W','Peak rail displacement — '+t.name,src(44,'BEF model (derived deflection solution)'),'y(x)=sum[P beta/(2 k) e^(-beta |x-a|)(cos()+sin())]','P, beta, k, axle offsets','Sample '+pts.length+' locations; max abs='+round(maxW),maxW,'mm','Vertical elastic, continuous support; uplift absolute value conservatively included.');
 add(t.id+'-S','Rail bending stress — '+t.name,derived,'sigma = |M|max / Z','M N mm; minimum section modulus mm³',round(M)+'/'+Z,sigma,'MPa','Only vertical bending; no residual/thermal/contact stress.');
 add(t.id+'-Q','Rail seat force — '+t.name,src(132,'Eq. 4.6 (continuous reaction approximation)'),'Q = k × s × |y|max × F','k N/mm²; spacing mm; y mm; support factor F',round(k)+' × '+S+' × '+round(maxW)+' × '+C.supportFactor,q/1000,'kN','Peak reaction density times tributary length; conservative peak absolute displacement. Not discrete spring FEA.');
 const mr=q*(s.length-p.gauge)/2/1e6,mc=q*Math.abs((2*p.gauge-s.length)/4)/1e6;
 add(t.id+'-MR','Sleeper rail seat moment — '+t.name,src(153,'Eq. 4.19'),'M_r = Q × (L-g)/2','Q N; L and rail centres g mm',round(q)+' × ('+s.length+'−'+p.gauge+')/2',mr,'kN·m','End-bound upper-bound couple; compare user-verified capacity for this support case.');
 add(t.id+'-MC','Sleeper centre moment — '+t.name,src(157,'Eq. 4.23'),'M_c = |Q × (2g-L)/4|','Q N; g,L mm',round(q)+' × abs(2 × '+p.gauge+'−'+s.length+')/4',mc,'kN·m','Uniform support idealisation; other support conditions and sign-specific capacities not evaluated.');
 const pressure=q/(A*B)*1000;
 add(t.id+'-BP','Sleeper / ballast bearing pressure — '+t.name,derived,'p = 1000 Q/(A B)','Q N; patch A,B mm; p kPa',round(q)+' × 1000/('+round(A)+' × '+B+')',pressure,'kPa','Uniform effective patch under each rail seat.');
 for(let i=0;i<layerGeometry.length;i++){const l=layerGeometry[i],r=stressAt(q,l.a,l.b);layerStress[i].stress=Math.max(layerStress[i].stress,r.stress);
 add(t.id+'-L'+i,l.name+' pressure — '+t.name,derived,'p_z = 1000 Q/(A_z B_z) × n_long × n_cross','Spread lengths at depth; overlap factor ceil(B_z/s) × up to 2 seats',round(q)+' × 1000/('+round(l.a)+' × '+round(l.b)+') × '+r.overlapLong+' × '+r.overlapAcross,r.stress,'kPa','Rectangular spread; assumes every overlapping seat is loaded at peak Q, conservative envelope, not multilayer stress tensor.');}
 const fp=stressAt(q,form.a,form.b).stress;
 const damage=C.fatigue?cycles/C.fatigueCycles*Math.pow(range/C.fatigueStress,C.fatigueSlope):0;
 if(C.fatigue)add(t.id+'-F','Rail fatigue screening — '+t.name,derived,'D = N/N_ref × (Delta_sigma/sigma_ref)^m','N axle passages; stress range MPa; user S-N curve',round(cycles)+'/'+C.fatigueCycles+' × ('+round(range)+'/'+C.fatigueStress+')^'+C.fatigueSlope,damage,'damage','Miner-type screening; approximates full sampled moment range as one cycle per axle; no contact fatigue or load-spectrum cycle counting.');
 if(C.cyclic){
 // Equivalent-cycle accumulation at unit deviator stress ratio, based on user-calibrated proxy; not a validated Li–Selig implementation.
 const ratio=C.deviatorRatio*fp/C.soilStrength;
 const eqCycles=cycles*Math.pow(ratio,C.soilM/C.soilB);
 settlementEquivalent+=eqCycles;
 add(t.id+'-CY','Equivalent cyclic exposure — '+t.name,derived,'N_eq=N × (r × p_z / soil_strength)^(m/b)','User-calibrated proxy for deviator stress, r; power-law coefficients',round(cycles)+' × ('+round(ratio)+')^('+C.soilM+'/'+C.soilB+')',eqCycles,'equiv. cycles','Experimental scalar proxy only; not a full Li–Selig model. Requires calibrated cyclic test parameters.');
 }
 fatigue+=damage;worstForm=Math.max(worstForm,fp);worstRailStress=Math.max(worstRailStress,sigma);worstDef=Math.max(worstDef,maxW);worstSeat=Math.max(worstSeat,q/1000);worstBal=Math.max(worstBal,pressure);worstMoment=Math.max(worstMoment,mr);worstCentre=Math.max(worstCentre,mc);
 cases.push({name:t.name,wheel:wheel/1000,dynamic:P/1000,cycles,beta,moment:M/1e6,deflection:maxW,seat:q/1000,stress:sigma,range,fatigue:damage,ballast:pressure,formation:fp,settlement:0,positions:offsets.map(a=>a/1000),momentPeakX:maxM>=-minM?maxMX:minMX,deflectionPeakX:maxWX,sampleCount:pts.length,plot});
 }
 check('Rail bending stress',worstRailStress,C.railStress,'MPa','Maximum modelled vertical bending stress.');
 check('Rail displacement',worstDef,C.deflection,'mm','Elastic vertical displacement.');
 check('Rail seat force',worstSeat,C.railSeat,'kN','User-defined permissible rail seat force.');
 check('Sleeper rail-seat moment',worstMoment,s.seatCap,'kN·m','End-bound support case.');
 check('Sleeper centre moment',worstCentre,s.centreCap,'kN·m','Uniform support case.');
 check('Ballast bearing pressure',worstBal,C.ballastPressure,'kPa','Uniform bearing-pressure model.');
 for(const l of layerStress)check(l.name+' pressure',l.stress,l.limit,'kPa','Approximate conservative rectangular-spread screening.');
 const zmin=Math.max(0,(S-B)/(2*tan(g.ballastAngle)));
 add('OP35-5.16','Ballast spread overlap depth',src(191,'Eq. 5.16'),'z_min = (s-B)/(2 tan(theta))','s/B mm; theta degrees', '('+S+'−'+B+')/(2 tan('+g.ballastAngle+'°))',zmin,'mm','Schramm overlap criterion: specified ballast spread angle assumed equal to the internal friction angle. Independent user minimum enforced.');
 check('Ballast spread depth',Math.max(zmin,C.minBallast),d.ballast,'mm','Required minimum / provided depth.');
 check('Minimum capping depth',C.minCapping,d.capping,'mm','Required / provided depth.');
 check('Minimum structural fill',C.minFill,d.fill,'mm','Required / provided depth.');
 if(C.fatigue)check('Rail bending fatigue',fatigue,1,'damage','Cumulative approximate Miner damage.');
 if(C.cyclic){const settle=C.soilA*Math.pow(settlementEquivalent,C.soilB)*C.activeDepth;add('CY-SUM','Cumulative deformation proxy',derived,'delta = a × (sum(N_eq))^b × H','Calibrated strain coefficient a (fraction), depth H mm',C.soilA+' × ('+round(settlementEquivalent)+')^'+C.soilB+' × '+C.activeDepth,settle,'mm','Uniform active depth; proxy stress, not verified Li–Selig or differential settlement.');check('Cumulative deformation proxy',settle,C.settlementLimit,'mm','Experimental user-calibrated cyclic model.');}
 // Cost per metre; ballast volume as trapezoid, 1.5H:1V assumed; capping and fill rectangular.
 const co=p.costs,top=(s.length+2*co.shoulder)/1000,bh=d.ballast/1000,volume=(top+1.5*bh)*bh;
 const railCost=2*rail.mass*rail.price,sleeperCost=s.price/(S/1000),fast=co.fastening/(S/1000),ballast=volume*co.ballast,capping=d.capping/1000*co.formationWidth*co.capping,fill=d.fill/1000*co.formationWidth*co.fill,extraLayers=g.layers.reduce((total,l)=>total+l.thickness/1000*co.formationWidth*l.unitCost,0);
 const capital=railCost+sleeperCost+fast+ballast+capping+fill+co.installation+extraLayers;
 let maintenance=0;for(let y=1;y<=Math.ceil(p.life);y++){const fraction=Math.min(1,p.life-y+1);const mgt=p.traffic.reduce((a,t)=>a+t.annual*Math.pow(1+t.growth/100,y-1),0);maintenance+=fraction*(co.annualMaintenance+co.trafficMaintenance*mgt)/Math.pow(1+co.discount/100,y)}
 const renewal=co.renewalYear>0&&co.renewalYear<=p.life?capital*co.renewalFraction/Math.pow(1+co.discount/100,co.renewalYear):0;
 for(const [id,title,expr,input,sub,val] of [
 ['C-RAIL','Rails','2 × mass × rate','kg/m and currency/kg','2 × '+rail.mass+' × '+rail.price,railCost],
 ['C-SLEEPER','Sleepers','unit price/s','currency/sleeper and m',''+s.price+'/'+(S/1000),sleeperCost],
 ['C-FAST','Fastenings','unit price/s','currency/sleeper set and m',''+co.fastening+'/'+(S/1000),fast],
 ['C-BALLAST','Ballast','(top + 1.5 h) × h × rate','m² cross section, currency/m³',round(volume)+' × '+co.ballast,ballast],
 ['C-CAP','Capping','width × depth × rate','m, m, currency/m³',co.formationWidth+' × '+d.capping/1000+' × '+co.capping,capping],
 ['C-FILL','Fill and additional layers','sum(width × depth × rate)','m, m, currency/m³',round(fill)+' + '+round(extraLayers),fill+extraLayers],
 ['C-INSTALL','Installation','user rate','currency/m',''+co.installation,co.installation],
 ['C-CAPITAL','Capital cost','sum(all components)','currency/m',round(railCost)+' + '+round(sleeperCost)+' + '+round(fast)+' + '+round(ballast)+' + '+round(capping)+' + '+round(fill+extraLayers)+' + '+co.installation,capital],
 ['C-MAINT','Discounted maintenance','sum((base + traffic rate × annual MGT)/(1+r)^year)','annual costs, traffic growth, discount rate','Annual maintenance '+co.annualMaintenance+'; traffic rate '+co.trafficMaintenance+'; discount '+co.discount+'%',maintenance],
 ['C-RENEW','Discounted renewal','CAPEX × fraction/(1+r)^year','user-defined single renewal',round(capital)+' × '+co.renewalFraction+' / (1+'+co.discount/100+')^'+co.renewalYear,renewal],
 ['C-LCC','Lifecycle present cost','CAPEX + PV maintenance + PV renewal','currency/m',round(capital)+' + '+round(maintenance)+' + '+round(renewal),capital+maintenance+renewal]
 ] as [string,string,string,string,string,number][])add(id,title,derived,expr,input,sub,val,p.currency+'/m','Illustrative user rates; no deterioration-dependent maintenance prediction. Lifecycle ranking is limited by the simple cost model.');
 const footprint=top+3*bh;
 add('GEOM-WIDTH','Ballast footprint width',derived,'w = L + 2 shoulder + 3 h','all dimensions m; ballast batter 1.5 horizontal to 1 vertical',round(top)+' + 3 × '+round(bh),footprint,'m','Simple trapezoid geometry; drainage and earthworks bench geometry not included.');
 check('Ballast footprint width',footprint,co.formationWidth,'m','Ballast toe-to-toe width must fit the modelled formation.');
 const governing=checks.reduce((a,b)=>b.ratio>a.ratio?b:a,checks[0]);
 const notes=['SCREENING ONLY — not a certified design or network compliance check. All default allowable limits, costs, sleeper capacities and geotechnical properties are illustrative.','OP35 (1980) is a historical review of rails, sleepers and ballast above formation; only selected equations implemented. Formation pressure and support stiffness are separate approximations. No verification against full Chapter 6 worked examples yet.','Not evaluated: wheel/rail contact and wear, lateral/longitudinal loads, buckling, fastening capacities, sleeper shear/other support conditions, welds, transition zones, drainage, slope stability and ground bearing failure, construction standards and network acceptance.','The vertical foundation stress model is not layered elastic analysis; stiffness and overlap approximations need calibration. No actual formation settlement prediction unless a user-calibrated proxy is explicitly enabled.','Vehicle axle pattern assumes uniform axle weights in each class. Speed is metadata; dynamic factor is an explicit input. Finite sampled envelopes may miss local extrema.','Maintenance is an input cost model, not a physical deterioration forecast.'];if(!C.fatigue)notes.push('Cumulative rail fatigue is NOT evaluated. Changing traffic volume does not change elastic checks; it changes lifecycle cost and any enabled cumulative damage checks.');if(!C.cyclic)notes.push('Cumulative geotechnical deformation is NOT evaluated; use independent cyclic assessment.');
 return {configuration:d,checks,notes,trace:traces,cases,cost:{rail:railCost,sleepers:sleeperCost,fastenings:fast,ballast,capping,fill:fill+extraLayers,installation:co.installation,capital,lifecycle:capital+maintenance+renewal,maintenance,renewal},modulus:k,maxRatio:governing.ratio,governing:governing.name,feasible:checks.every(c=>c.status==='within'),layerStress};
}
