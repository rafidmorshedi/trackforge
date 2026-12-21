import {type Project,parseOffsets} from './model';
import {type Analysis,growthSum} from './engine';

/** Presentation metadata, derived directly from the current project and calculation
 * results. This does not infer engineering acceptance or site evidence. */
export type Parameter={symbol:string;meaning:string;adopted:string;basis:string};
const v=(x:number,u='')=>{
 const s=Number.isFinite(x)?(x!==0&&(Math.abs(x)<1e-3||Math.abs(x)>=1e9)?x.toExponential(5):x.toLocaleString('en-AU',{maximumSignificantDigits:7})):'Not finite';
 return s+(u?' '+u:'');
};
export function parameterRegister(p:Project,a:Analysis):Map<string,Parameter[]>{
 const d=a.configuration,r=p.rails.find(x=>x.id===d.railId)!,s=p.sleepers.find(x=>x.id===d.sleeperId)!,g=p.ground,c=p.criteria,co=p.costs;
 const m=new Map<string,Parameter[]>();
 const P=(symbol:string,meaning:string,value:number|string,units:string,basis:string):Parameter=>({symbol,meaning,adopted:typeof value==='number'?v(value,units):value+(units?' '+units:''),basis});
 const set=(id:string,...rows:Parameter[])=>m.set(id,rows);
 const input=(why:string)=>'Project input. '+why+' Basis requires verification.';
 const derived=(why:string)=>'Calculated. '+why;
 const config=(why:string)=>'Selected track configuration. '+why;
 const cat=(name:string,why:string)=>'Selected '+name+' catalogue entry. '+why+' See component source and verify entered properties.';
 const constant=(why:string)=>'Model constant. '+why;
 const econ=(why:string)=>'Entered cost assumption. '+why+' Not a verified quotation.';
 const result=(symbol:string,meaning:string,value:number,units:string,basis:string)=>P(symbol,meaning,value,units,'Result. '+basis);
 const trace=(id:string)=>{const found=a.trace.find(x=>x.id===id);if(!found)throw Error('Missing trace '+id);return found.result};
 const pitch=P('s','Sleeper pitch',d.spacing,'mm',config('Distance between consecutive sleeper centres; determines load-sharing length.'));
 const pitchM=P('s_m','Sleeper pitch in metres',d.spacing/1000,'m',derived('Selected sleeper pitch divided by 1,000.'));
 const L=P('L','Sleeper length',s.length,'mm',cat(s.name,'Overall length controls lever arm and bearing area.'));
 const B=P('B','Sleeper width along rail',s.width,'mm',cat(s.name,'Width of effective contact patch along track.'));
 const gauge=P('g_r','Rail centre-to-centre distance',p.gauge,'mm',input('Centre spacing controls sleeper bending; not the distance between inner rail faces.'));
 const eta=P('\\eta','Effective bearing fraction',s.bearing,'ratio',cat(s.name,'Assumed fraction of half sleeper length in contact; not a field measurement.'));
 const beta=P('\\beta','Characteristic beam parameter',a.cases[0].beta,'mm⁻¹',derived('Rail characteristic parameter calculation using track modulus and selected rail rigidity.'));
 const k=P('k','Vertical track modulus',a.modulus,'N/mm²',derived('Track modulus calculation; '+(g.fixedModulus?'specified input adopted directly.':'approximate series spring model.')));
 const A=s.length*s.bearing/2;
 const patchA=P('a_0','Bearing width transverse to rail',A,'mm',derived('Half sleeper length multiplied by effective bearing fraction.'));
 const patchB=P('b_0','Bearing width along rail',s.width,'mm',derived('Set equal to the selected sleeper width.'));
 const layers=[{name:'Ballast',h:d.ballast,E:g.ballastE,angle:g.ballastAngle},{name:'Capping',h:d.capping,E:g.cappingE,angle:g.cappingAngle},{name:'Structural fill',h:d.fill,E:g.fillE,angle:g.fillAngle}];
 let ax=A,by=s.width,depth=0;
 type SpreadLayer={name:string;h:number;angle:number};
 type Interface={name:string;A:number;B:number;depth:number;through:SpreadLayer[]};
 const interfaces:Interface[]=[],through:SpreadLayer[]=[];
 for(const l of layers){if(l.h>0){
  const spread=l.h*Math.tan(l.angle*Math.PI/180),midA=ax+spread,midB=by+spread;
  set('STIFF-'+l.name,
   P('i','Layer index',l.name,'','The relation is evaluated separately for each nonzero trackbed layer.'),
   P('h_i','Layer thickness',l.h,'mm',config('Adopted '+l.name.toLowerCase()+' thickness.')),
   P('E_i','Layer elastic modulus',l.E,'MPa',input('Represents assumed material stiffness; establish from relevant testing or calibrated model.')),
   P('a_0','Patch width at top of layer',ax,'mm',derived(through.length?'Spread through '+through.map(x=>x.name).join(', ')+'.':'Effective sleeper bearing width.')),
   P('b_0','Patch length at top of layer',by,'mm',derived(through.length?'Spread through overlying layers.':'Selected sleeper width.')),
   P('\\theta_i','Load-spread angle',l.angle,'°',input('Assumed load distribution through '+l.name.toLowerCase()+'; not independently calibrated.')),
   P('a_{m,i}','Patch width at mid-depth',midA,'mm',derived('Top width plus thickness × tan(spread angle).')),
   P('b_{m,i}','Patch length at mid-depth',midB,'mm',derived('Top length plus thickness × tan(spread angle).')),
   result('c_i','Layer flexibility',trace('STIFF-'+l.name),'mm/N','Thickness divided by modulus and mid-depth patch area.'));
  ax+=2*spread;by+=2*spread;depth+=l.h;through.push(l);interfaces.push({name:'Below '+l.name,A:ax,B:by,depth,through:[...through]});
 }}
 if(!interfaces.length)interfaces.push({name:'Formation surface',A:ax,B:by,depth:0,through:[]});
 for(const l of g.layers){interfaces.push({name:'Top of '+l.name,A:ax,B:by,depth,through:[...through]});depth+=l.thickness;ax+=2*l.thickness*Math.tan(l.spread*Math.PI/180);by+=2*l.thickness*Math.tan(l.spread*Math.PI/180);through.push({name:l.name,h:l.thickness,angle:l.spread});}
 const cp=1/(g.padK*1000),cs=1/(g.subgradeK*1000),layerTraces=a.trace.filter(x=>x.id.startsWith('STIFF-'));
 if(g.fixedModulus)set('STIFF',P('k_{\\mathrm{specified}}','Externally specified track modulus',g.trackModulus,'N/mm²',input('Fixed-modulus mode overrides the spring assembly; no measurement record is inferred.')),result('k','Adopted track modulus',a.modulus,'N/mm²','Specified value used directly.'));
 else set('STIFF',pitch,
  P('K_{\\mathrm{pad}}','Rail pad spring stiffness',g.padK,'kN/mm',input('Represents one rail-seat pad; confirm from supplier force-displacement data.')),
  P('c_{\\mathrm{pad}}','Rail pad flexibility',cp,'mm/N',derived('Reciprocal of pad stiffness after conversion to N/mm.')),
  ...layerTraces.map(t=>P('c_i',t.title,t.result,'mm/N',derived('Corresponding layer-flexibility calculation above.'))),
  P('K_{\\mathrm{soil}}','Subgrade spring stiffness',g.subgradeK,'kN/mm',input('Represents equivalent support per seat, not soil elastic modulus; verify against field response.')),
  P('c_{\\mathrm{soil}}','Subgrade flexibility',cs,'mm/N',derived('Reciprocal of assumed subgrade spring stiffness in N/mm.')),
  P('\\sum c','Total series flexibility',cp+cs+layerTraces.reduce((x,t)=>x+t.result,0),'mm/N',derived('Sum of rail pad, nonzero trackbed layers and subgrade flexibilities.')),
  result('k','Track modulus',a.modulus,'N/mm²','Reciprocal of the product of total flexibility and sleeper pitch.'));
 set('OP35-3.32-beta',k,
  P('E','Rail Young’s modulus',r.E,'MPa',cat(r.name,'Assumed elastic modulus of rail steel; check grade/material data.')),
  P('I','Rail second moment of area',r.I*1e4,'mm⁴',cat(r.name,'Entered '+v(r.I,'cm⁴')+' × 10,000; describes vertical bending rigidity.')),
  P('4','Beam solution coefficient',4,'',constant('Coefficient of the continuous elastic-foundation solution, not a fitted input.')),
  result('\\beta','Characteristic parameter',a.cases[0].beta,'mm⁻¹','Calculated decay rate for rail bending/displacement.'));
 const life=P('T','Analysis design life',p.life,'yr',input('Chosen economic and traffic exposure horizon.'));
 for(const [ti,t] of p.traffic.entries()){
  const cr=a.cases[ti],id=t.id+'-',offsets=parseOffsets(t.offsets).map(x=>x*1000),Q=cr.seat*1000;
  const staticF=P('P_s','Static force per wheel',cr.wheel,'kN',derived('Static wheel force calculation for '+t.name+'.'));
  const dyn=P('P_d','Design force per wheel',cr.dynamic*1000,'N',derived('Dynamic wheel force for '+t.name+' converted from kN to N.'));
  const mass=P('m_a','Axle mass',t.axle*1000,'kg',input('Traffic class '+t.name+' is specified as '+v(t.axle,'t per axle')+'; converted to kg. Confirm fleet loads.'));
  const cycles=P('N_i','Design lifetime axle passages',cr.cycles,'axles',derived('Traffic growth and axle mass calculation for '+t.name+'.'));
  const seat=P('Q','Force on one rail seat',Q,'N',derived('Peak rail-seat force for '+t.name+', converted from kN to N.'));
  const move=P('y_{\\max}','Peak absolute rail displacement',cr.deflection,'mm',derived('Sampled rail displacement envelope for '+t.name+'.'));
  const axles=[
    P('n_a','Number of axles in pattern',offsets.length,'',derived('Number of entered vehicle axle positions.')),
    P('a_i','Axle locations along rail',offsets.map(x=>v(x)).join(', '),'mm',input('Entered axle offsets '+t.offsets+' m, converted to mm from first axle. Verify actual wheelbase.')),
    P('i','Axle index','1 to '+offsets.length,'','Summation includes every entered axle, with equal force for this class.'),
    P('x','Longitudinal evaluation position','Sampled at '+cr.sampleCount+' points','',derived('Search along the rail including axle locations, with finite resolution.'))
  ];
  set(id+'P',mass,P('g_0','Gravitational acceleration',9.80665,'m/s²',constant('Conventional standard gravity.')),P('2','Wheels per axle',2,'',constant('Equal sharing between the two rails.')),result('P_s','Static force per wheel',cr.wheel,'kN','Force in N divided by 1,000.'));
  set(id+'D',staticF,P('\\phi','Dynamic load multiplier',t.impact,'ratio',input('Explicit designer allowance for impacts at '+v(t.speed,'km/h')+' recorded speed; not calculated from speed. Confirm vehicle and track conditions.')),result('P_d','Design force per wheel',cr.dynamic,'kN','Static force multiplied by dynamic factor.'));
  set(id+'N',P('G_0','Initial annual gross tonnage',t.annual,'MGT/yr',input('First-year traffic volume for '+t.name+'; verify forecast.')),P('m_a','Axle mass',t.axle,'t',input('Traffic class mass expressed in tonnes so it matches gross tonnage.')),
   P('g','Annual traffic growth',t.growth/100,'ratio',input('Entered '+v(t.growth,'%/yr')+' converted to a decimal.')),life,
   P('n_y','Completed design years',Math.floor(p.life),'yr',derived('Integer part of the design life.')),
   P('f','Fraction of final partial year',p.life-Math.floor(p.life),'ratio',derived('Design life minus completed years.')),
   P('j','Year index',Math.floor(p.life)===0?'No full years':'0 to '+(Math.floor(p.life)-1),'','Growth starts at zero elapsed years; full years only.'),
   P('10^6','Tonnes per MGT',1e6,'t/MGT',constant('Unit conversion.')),
   P('\\sum (1+g)^j','Growth multiplier incl. partial year',growthSum(t.growth,p.life),'',derived('Sum of yearly growth factors, with final fraction prorated.')),
   result('N','Lifetime axle passages',cr.cycles,'axles','Gross tonnage divided by axle mass, accumulated over design life.'));
  const beamCommon=[dyn,beta,...axles,P('e','Base of natural exponential',Math.E,'',constant('Mathematical exponential; trigonometric arguments are dimensionless radians.'))];
  set(id+'M',...beamCommon,P('x_*','Controlling sampled position',cr.momentPeakX,'mm',derived('Location with greatest absolute superposed moment.')),result('M_{\\max}','Peak absolute rail bending moment',cr.moment,'kN·m','Magnitude of superposed contributions; N·mm divided by 1,000,000.'));
  set(id+'W',...beamCommon,k,P('x_*','Controlling sampled position',cr.deflectionPeakX,'mm',derived('Location with greatest absolute superposed vertical displacement.')),result('y_{\\max}','Peak absolute displacement',cr.deflection,'mm','Magnitude of superposed displacement at controlling position.'));
  set(id+'S',P('M_{\\max}','Peak rail bending moment',cr.moment*1e6,'N·mm',derived('Rail bending envelope, converted from kN·m.')),P('Z','Minimum rail section modulus',r.Z*1000,'mm³',cat(r.name,'Entered '+v(r.Z,'cm³')+' × 1,000; represents resistance at extreme fibre.')),result('\\sigma_r','Vertical rail bending stress',cr.stress,'MPa','Moment divided by section modulus; 1 N/mm² = 1 MPa.'));
  set(id+'Q',k,pitch,move,P('F_s','Support multiplier',c.supportFactor,'ratio',input('Allows for departure from ideal continuous support; validate multiplier for sleeper track.')),result('Q','Peak rail-seat force',cr.seat,'kN','Distributed spring reaction × tributary length × factor, converted to kN.'));
  set(id+'MR',seat,L,gauge,P('(L-g_r)/2','End-to-seat lever arm',(s.length-p.gauge)/2,'mm',derived('Half the difference between sleeper length and rail-centre spacing.')),result('M_r','Rail-seat bending moment',trace(id+'MR'),'kN·m','End-supported idealisation.'));
  set(id+'MC',seat,L,gauge,P('(2g_r-L)/4','Centre lever arm',(2*p.gauge-s.length)/4,'mm',derived('Uniform support idealisation; signed before taking magnitude.')),result('M_c','Centre bending moment',trace(id+'MC'),'kN·m','Absolute moment for assumed support pattern.'));
  set(id+'BP',seat,L,eta,B,patchA,patchB,P('10^3','Pressure conversion',1000,'kPa/MPa',constant('Converts N/mm² to kPa.')),result('p_0','Ballast bearing pressure',cr.ballast,'kPa','Peak seat load uniformly distributed over effective patch.'));
  for(const [i,l] of interfaces.entries()){
   const long=Math.max(1,Math.ceil(l.B/d.spacing-1e-10)),across=l.A>p.gauge?2:1;
   set(id+'L'+i,seat,patchA,patchB,
    ...l.through.flatMap(layer=>[P('h_i',layer.name+' thickness',layer.h,'mm',config('Thickness of layer above interface; fixed custom strata are project inputs.')),P('\\theta_i',layer.name+' spread angle',layer.angle,'°',input('Assumed angle for area enlargement through this layer.'))]),
    P('z','Interface depth below sleeper',l.depth,'mm',derived('Sum of thicknesses through '+(l.through.map(x=>x.name).join(', ')||'no overlying layers')+'.')),
    P('a_z','Transverse pressure patch width',l.A,'mm',derived('Initial bearing width plus 2h tan θ for each traversed layer.')),
    P('b_z','Longitudinal pressure patch length',l.B,'mm',derived('Initial bearing length plus 2h tan θ for each traversed layer.')),
    pitch,gauge,P('n_{\\ell}','Longitudinal overlap multiplier',long,'',derived('Rounded-up patch length divided by sleeper pitch (minimum 1).')),
    P('n_t','Transverse overlap multiplier',across,'',derived(l.A>p.gauge?'Patch exceeds rail-centre distance; model assigns two seats.':'Patch does not exceed rail-centre distance; model assigns one seat.')),
    P('10^3','Pressure conversion',1000,'kPa/MPa',constant('Converts N/mm² to kPa.')),
    result('p_z','Vertical pressure at interface',trace(id+'L'+i),'kPa','Uniform rectangular spread with model overlap multipliers.'));
  }
  if(c.fatigue)set(id+'F',cycles,P('\\Delta\\sigma_i','Full sampled bending stress range',cr.range,'MPa',derived('Maximum signed moment minus minimum signed moment divided by rail section modulus.')),
   P('N_{\\mathrm{ref}}','Reference cycle count',c.fatigueCycles,'cycles',input('Reference point of user-calibrated stress-life curve.')),P('\\sigma_{\\mathrm{ref}}','Reference stress range',c.fatigueStress,'MPa',input('Stress range at the reference cycle count.')),
   P('m','Stress-life curve exponent',c.fatigueSlope,'',input('Slope of user-selected fatigue proxy; calibration required.')),result('D_i','Damage proxy for class',cr.fatigue,'ratio','Miner-type screening, not physical certification.'));
  if(c.cyclic)set(id+'CY',cycles,P('r_d','Deviator stress ratio',c.deviatorRatio,'ratio',input('Assumed fraction of vertical pressure used as deviator stress.')),
   P('p_z','Formation pressure for cyclic proxy',cr.formation,'kPa',derived('Pressure calculated at bottom of the modelled trackbed, before additional site strata.')),
   P('S_{\\mathrm{soil}}','Reference soil strength',c.soilStrength,'kPa',input('User-calibrated strength parameter; not an inferred geotechnical property.')),
   P('m','Stress exponent',c.soilM,'',input('Coefficient calibrated from cyclic soil testing.')),P('b','Cycle exponent',c.soilB,'',input('Coefficient calibrated from cyclic soil testing.')),result('N_{\\mathrm{eq},i}','Equivalent cycles for class',trace(id+'CY'),'cycles','Empirical pressure-ratio scaling.'));
 }
 set('OP35-5.16',pitch,B,P('\\theta_b','Ballast load-spread angle',g.ballastAngle,'°',input('Model treats the assumed spread angle as internal friction angle; confirm applicability to Schramm criterion.')),
  result('z_{\\mathrm{overlap}}','Required spread overlap depth',trace('OP35-5.16'),'mm','Geometric depth at which adjacent sleeper pressure patches meet.'),
  P('z_{\\mathrm{min}}','Independently specified minimum ballast',c.minBallast,'mm',input('Designer-entered minimum depth; verify network and construction requirements.')),
  result('z_{\\mathrm{required}}','Governing minimum depth',Math.max(trace('OP35-5.16'),c.minBallast),'mm','Larger of overlap depth and specified minimum.'));
 if(c.cyclic)set('CY-SUM',P('a_s','Calibrated strain coefficient',c.soilA,'ratio',input('Experimental soil deformation proxy.')),
  ...p.traffic.map(t=>P('N_{\\mathrm{eq},i}',t.name+' equivalent cycles',trace(t.id+'-CY'),'cycles',derived('Equivalent cyclic exposure for this class.'))),
  P('b','Cycle exponent',c.soilB,'',input('Fitted power-law coefficient.')),P('H','Active depth',c.activeDepth,'mm',input('Assumed thickness of uniformly deforming soil; verify ground model.')),
  result('\\delta','Cumulative deformation proxy',trace('CY-SUM'),'mm','Combined power-law equivalent-cycle calculation.'));
 const Lm=P('L','Sleeper length in metres',s.length/1000,'m',cat(s.name,'Length divided by 1,000.'));
 const shoulder=P('w_s','Ballast shoulder per side',co.shoulder/1000,'m',input('Entered shoulder width converted from mm; verify lateral stability requirements.'));
 const hb=P('h_b','Ballast depth',d.ballast/1000,'m',config('Selected depth divided by 1,000.'));
 const width=P('w_{\\mathrm{form}}','Formation width',co.formationWidth,'m',input('Entered width defines available footprint and rectangular material volume.'));
 set('GEOM-WIDTH',Lm,shoulder,hb,P('3','Combined slope width factor',3,'',constant('1.5H:1V slope on each side.')),result('w_b','Ballast toe-to-toe width',trace('GEOM-WIDTH'),'m','Top width plus combined slope run.'));
 const cur=p.currency,costUnit=cur+'/m',rate=(symbol:string,meaning:string,x:number,u:string,why:string)=>P(symbol,meaning,x,u,econ(why));
 const cost=(symbol:string,meaning:string,x:number,why:string)=>result(symbol,meaning,x,costUnit,why);
 const component=(symbol:string,meaning:string,x:number)=>P(symbol,meaning,x,costUnit,derived('Corresponding worked cost calculation.'));
 set('C-RAIL',P('2','Number of rails per track',2,'',constant('Two rails for each metre of single track.')),P('\\mu_r','Linear mass of one rail',r.mass,'kg/m',cat(r.name,'Nominal or user-entered mass per unit length.')),rate('R_r','Rail supply rate',r.price,cur+'/kg','Selected rail catalogue price.'),cost('C_r','Rail material cost',a.cost.rail,'Two rails × linear mass × supply rate.'));
 set('C-SLEEPER',rate('R_s','Sleeper unit price',s.price,cur+'/sleeper','Selected sleeper catalogue price.'),pitchM,cost('C_s','Sleeper cost',a.cost.sleepers,'Unit price divided by pitch.'));
 set('C-FAST',rate('R_f','Fastening set price',co.fastening,cur+'/set','One fastening set per sleeper assumed.'),pitchM,cost('C_f','Fastening cost',a.cost.fastenings,'Rate divided by pitch.'));
 const top=(s.length+2*co.shoulder)/1000,h=d.ballast/1000;
 set('C-BALLAST',Lm,shoulder,P('w_{\\mathrm{top}}','Ballast top width',top,'m',derived('Sleeper length plus two shoulder widths.')),hb,P('1.5','Ballast side slope (H/V)',1.5,'ratio',constant('Trapezoid cross-section assumes 1.5H:1V slope.')),P('A_b','Ballast cross-section area',(top+1.5*h)*h,'m²',derived('Trapezoid area; numerically the volume per track metre.')),rate('R_b','Placed ballast unit rate',co.ballast,cur+'/m³','Entered supply and placement rate.'),cost('C_b','Ballast cost',a.cost.ballast,'Volume per metre times rate.'));
 set('C-CAP',width,P('h_c','Capping thickness',d.capping/1000,'m',config('Selected depth divided by 1,000.')),rate('R_c','Placed capping unit rate',co.capping,cur+'/m³','Entered supply and placement rate.'),cost('C_c','Capping cost',a.cost.capping,'Rectangular volume per metre times rate.'));
 set('C-FILL',width,P('h_e','Structural fill thickness',d.fill/1000,'m',config('Selected fill depth divided by 1,000.')),rate('R_e','Placed structural fill unit rate',co.fill,cur+'/m³','Entered supply and placement rate.'),
  ...g.layers.flatMap(l=>[P('h_i',l.name+' thickness',l.thickness/1000,'m',input('Fixed custom stratum thickness converted from mm.')),rate('R_i',l.name+' unit rate',l.unitCost,cur+'/m³','Entered cost for fixed additional layer.')]),
  ...(g.layers.length?[]:[P('\\sum_i h_iR_i','Additional fixed layer term',0,cur+'/m²','No additional layers entered; sum is zero.')]),
  cost('C_e','Fill and additional layer cost',a.cost.fill,'All rectangular volumes times their respective rates.'));
 set('C-INSTALL',rate('R_i','Installation allowance',co.installation,costUnit,'Entered installation rate; excludes items separately costed.'),cost('C_i','Installation cost',a.cost.installation,'Direct allowance.'));
 const parts=[component('C_r','Rail cost',a.cost.rail),component('C_s','Sleeper cost',a.cost.sleepers),component('C_f','Fastening cost',a.cost.fastenings),component('C_b','Ballast cost',a.cost.ballast),component('C_c','Capping cost',a.cost.capping),component('C_e','Fill/layer cost',a.cost.fill),component('C_i','Installation cost',a.cost.installation)];
 set('C-CAPITAL',...parts,cost('C_0','Initial cost',a.cost.capital,'Sum of component costs per track metre.'));
 const discount=P('r','Annual discount rate',co.discount/100,'ratio',input('Entered '+v(co.discount,'%/yr')+' expressed as a decimal; verify economic basis.'));
 const G=(y:number)=>p.traffic.reduce((sum,t)=>sum+t.annual*Math.pow(1+t.growth/100,y-1),0);
 set('C-MAINT',life,discount,P('y','Maintenance year index','1 to '+Math.ceil(p.life),'','End-of-year discounting, including partial final year.'),
  rate('R_0','Annual fixed maintenance',co.annualMaintenance,cur+'/m/yr','Annual base allowance.'),rate('R_G','Traffic-related maintenance',co.trafficMaintenance,cur+'/m per MGT','Allowance per annual million gross tonnes.'),
  ...p.traffic.flatMap(t=>[P('G_{0,i}',t.name+' initial tonnage',t.annual,'MGT/yr',input('First-year traffic forecast.')),P('g_i',t.name+' annual growth',t.growth/100,'ratio',input('Entered traffic growth as decimal.'))]),
  P('G_y','Total annual traffic',v(G(1))+' (first), '+v(G(Math.ceil(p.life)))+' (last)','MGT/yr',derived('Sum of traffic classes at each year’s specified growth rate.')),
  P('f_y','Fraction of year','1 for full years; '+v(Math.min(1,p.life-Math.ceil(p.life)+1))+' final','',derived('Final year prorated to remaining design life.')),
  cost('C_{\\mathrm{maint}}','Present value of maintenance',a.cost.maintenance,'Discounted yearly cost sum.'));
 set('C-RENEW',component('C_0','Initial cost',a.cost.capital),P('f_R','Renewal fraction of initial cost',co.renewalFraction,'ratio',input('User-selected one-off renewal cost allowance.')),discount,P('y_R','Renewal year',co.renewalYear,'yr',input('Assumed renewal timing; not predicted from fatigue life.')),life,cost('C_{\\mathrm{renew}}','Present value of renewal',a.cost.renewal,'Discounted allowance if renewal year is inside design life; otherwise zero.'));
 set('C-LCC',component('C_0','Initial cost',a.cost.capital),component('C_{\\mathrm{maint}}','Present value of maintenance',a.cost.maintenance),component('C_{\\mathrm{renew}}','Present value of renewal',a.cost.renewal),cost('C_{\\mathrm{life}}','Total present lifecycle cost',a.cost.lifecycle,'Sum of initial and discounted future costs.'));
 return m;
}

export type RateRow={item:string;value:number;unit:string;basis:string};
export function optimisationRates(p:Project):RateRow[]{
 const cur=p.currency,co=p.costs;
 const row=(item:string,value:number,unit:string,basis:string):RateRow=>({item,value,unit,basis});
 return [
  ...p.rails.map(r=>row('Rail: '+r.name,r.price,cur+'/kg','Rail catalogue supply rate; two rails at '+v(r.mass,'kg/m')+' each.')),
  ...p.sleepers.map(s=>row('Sleeper: '+s.name,s.price,cur+'/sleeper','Sleeper catalogue unit rate; quantity is 1 / sleeper pitch in m.')),
  row('Fastening set',co.fastening,cur+'/set','One set per sleeper; quantity varies with pitch.'),
  row('Ballast',co.ballast,cur+'/m³','Supply and placement; trapezoidal cross-section volume.'),
  row('Capping',co.capping,cur+'/m³','Supply and placement; rectangular layer volume.'),
  row('Structural fill',co.fill,cur+'/m³','Supply and placement; rectangular layer volume.'),
  ...p.ground.layers.map(l=>row('Additional layer: '+l.name,l.unitCost,cur+'/m³','Fixed additional layer; rectangular volume.')),
  row('Installation',co.installation,cur+'/track m','Fixed allowance per metre, excluding priced components.'),
  row('Annual fixed maintenance',co.annualMaintenance,cur+'/m/yr','Base cost applied each design year.'),
  row('Traffic-related maintenance',co.trafficMaintenance,cur+'/m per MGT','Additional annual cost proportional to annual gross traffic.'),
  row('Renewal fraction',co.renewalFraction*100,'% of initial cost','Single renewal allowance in specified year.'),
  row('Discount rate',co.discount,'%/yr','Discounts maintenance and eligible renewal to present value.'),
  row('Renewal year',co.renewalYear,'yr','Allowance included only if inside design life.'),
 ];
}
export const optimisationRatesCSV=(p:Project)=>[['Item','Adopted value','Unit','Basis'],...optimisationRates(p).map(r=>[r.item,r.value,r.unit,r.basis])].map(row=>row.map(x=>'"'+String(x).replace(/"/g,'""')+'"').join(',')).join('\r\n');
