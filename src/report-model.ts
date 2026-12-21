import {type Project,type Configuration,parseOffsets,VERSION} from './model';
import {type Analysis,type Trace,growthSum,green} from './engine';
import {texNum as n,texUnit} from './report-format';
import {parameterRegister,type Parameter} from './report-parameters';
export type Equation={title:string;purpose:string;form:string;worked:string[];result:string;source:string;note:string;id:string;parameters:Parameter[]};
const derived='Derived TrackForge screening method';
const src=(eq:string,page:number)=>'Doyle (1980), OP35, '+eq+', printed p. '+page+'.';
const val=(t:Trace)=>n(t.result)+'\\;'+texUnit(t.unit);
const mul=(...v:number[])=>v.map(x=>n(x)).join('\\times ');
const unit=(x:number,u:string)=>n(x)+'\\;\\mathrm{'+u+'}';
const frac=(a:string,b:string)=>'\\frac{'+a+'}{'+b+'}';
const eq=(id:string,title:string,purpose:string,form:string,worked:string[],t:Trace,source=derived,note=t.id.startsWith('C-')?'':t.assumptions):Equation=>({id,title,purpose,form,worked,result:val(t),source,note,parameters:[]});
/** Presentation only. Exact results come from the engine trace, not a second solver. */
export function reportEquations(p:Project,a:Analysis):Equation[] {
 const d=a.configuration,r=p.rails.find(x=>x.id===d.railId)!,s=p.sleepers.find(x=>x.id===d.sleeperId)!,g=p.ground,c=p.criteria,co=p.costs;
 const T=(id:string)=>{const t=a.trace.find(x=>x.id===id);if(!t)throw Error('Missing calculation trace '+id);return t};
 const list:Equation[]=[];
 const make=(id:string,title:string,purpose:string,form:string,worked:string[],source?:string,note?:string)=>list.push(eq(id,title,purpose,form,worked,T(id),source,note));
 const A=s.length*s.bearing/2,B=s.width;
 const layers=[{name:'Ballast',h:d.ballast,E:g.ballastE,angle:g.ballastAngle},{name:'Capping',h:d.capping,E:g.cappingE,angle:g.cappingAngle},{name:'Structural fill',h:d.fill,E:g.fillE,angle:g.fillAngle}];
 let ax=A,by=B;
 const layerGeometry:{name:string;A:number;B:number;depth:number}[]=[];
 let depth=0;
 for(const l of layers){
  if(l.h>0){
   const spread=l.h*Math.tan(l.angle*Math.PI/180),midA=ax+spread,midB=by+spread;
   make('STIFF-'+l.name,l.name+' flexibility','The layer is treated as a spring. Flexibility (compliance) is displacement per unit force; a thicker or softer material deflects more. The bearing patch expands with depth.','c_i=\\frac{h_i}{E_i\\,a_{m,i}\\,b_{m,i}}',[
    'a_{m,i}=a_0+h_i\\tan\\theta_i='+n(ax)+'+'+n(l.h)+'\\tan('+n(l.angle)+'^{\\circ})='+n(midA)+'\\;\\mathrm{mm}',
    'b_{m,i}=b_0+h_i\\tan\\theta_i='+n(by)+'+'+n(l.h)+'\\tan('+n(l.angle)+'^{\\circ})='+n(midB)+'\\;\\mathrm{mm}',
    'c_i='+frac(n(l.h),mul(l.E,midA,midB))+'='+val(T('STIFF-'+l.name))
   ],derived,'The layer stiffness uses the area at its mid-depth, not a true layered-elastic solution. The dimensions a and b are the transverse and longitudinal patch widths in mm.');
   ax+=2*spread;by+=2*spread;depth+=l.h;layerGeometry.push({name:'Below '+l.name,A:ax,B:by,depth});
  }
 }
 if(!layerGeometry.length)layerGeometry.push({name:'Formation surface',A:ax,B:by,depth:0});
 for(const l of g.layers){layerGeometry.push({name:'Top of '+l.name,A:ax,B:by,depth});depth+=l.thickness;ax+=2*l.thickness*Math.tan(l.spread*Math.PI/180);by+=2*l.thickness*Math.tan(l.spread*Math.PI/180)}
 const cs=1/(g.padK*1000)+1/(g.subgradeK*1000)+a.trace.filter(x=>x.id.startsWith('STIFF-')).reduce((s,x)=>s+x.result,0);
 make('STIFF','Track modulus: stiffness of the support','The track modulus relates vertical rail displacement to supporting reaction per unit rail length. Individual spring flexibilities are added in series, then divided by sleeper pitch in the stiffness expression.',g.fixedModulus?'k=k_{\\mathrm{specified}}':'k=\\frac{1}{s\\left(c_{\\mathrm{pad}}+\\sum_i c_i+c_{\\mathrm{soil}}\\right)}',g.fixedModulus?['k='+val(T('STIFF'))]:[
 'c_{\\mathrm{pad}}='+frac('1',mul(1000,g.padK))+'='+unit(1/(1000*g.padK),'mm/N'),
 'c_{\\mathrm{soil}}='+frac('1',mul(1000,g.subgradeK))+'='+unit(1/(1000*g.subgradeK),'mm/N'),
 '\\sum c='+unit(cs,'mm/N'),
 'k='+frac('1',mul(d.spacing,cs))+'='+val(T('STIFF'))
 ],derived,'Spring assembly is an approximation inspired by OP35 Appendix A. Additional site strata below formation do not independently modify stiffness. A measured modulus may be specified instead.');
 make('OP35-3.32-beta','Rail characteristic parameter','The parameter beta describes how quickly bending and displacement decay away from a wheel. A stiffer rail distributes a wheel load over more track length.','\\beta=\\left(\\frac{k}{4EI}\\right)^{1/4}',[
 'I='+n(r.I)+'\\times10^{4}='+unit(r.I*1e4,'mm^4'),
 '\\beta=\\left('+frac(n(a.modulus),mul(4,r.E,r.I*1e4))+'\\right)^{1/4}='+val(T('OP35-3.32-beta'))
 ],src('Eq. 3.32',44),'E is steel elastic modulus (MPa); I is second moment of area about the horizontal axis (mm⁴); k is track modulus (N/mm²).');
 for(let ti=0;ti<p.traffic.length;ti++){
  const t=p.traffic[ti],cr=a.cases[ti],id=t.id+'-',P=cr.dynamic*1000,Q=cr.seat*1000;
  const offsets=parseOffsets(t.offsets).map(v=>v*1000);
  const termsM=offsets.map(v=>green(P,cr.beta,cr.momentPeakX-v,a.modulus).moment/1e6);
  const termsW=offsets.map(v=>green(P,cr.beta,cr.deflectionPeakX-v,a.modulus).deflection);
  // For long vehicle patterns the complete axle list stays in the traffic input table;
  // worked summation is broken into short groups to preserve printed font size.
  const summed=(v:number[])=>Array.from({length:Math.ceil(v.length/5)},(_,i)=>v.slice(i*5,i*5+5).map((x,j)=>j>0&&x>=0?'+'+n(x):n(x)).join(''));
  make(id+'P','Static wheel force','A vehicle axle is supported by two wheels. Convert its mass in tonnes to kilograms, multiply by gravitational acceleration and divide equally between the two rails.','P_s=\\frac{m_a g_0}{2}',[
   'P_s='+frac(mul(t.axle,1000,9.80665),'2')+'\\times10^{-3}='+val(T(id+'P'))
  ],derived,'g₀ = 9.80665 m/s²; equal loading of each wheel; result in kN.');
  make(id+'D','Design wheel force','The dynamic load factor allows for impacts due to speed, wheel condition and track irregularities. The factor is supplied by the designer rather than inferred from speed.','P_d=\\phi\\,P_s',[
   'P_d='+mul(t.impact,cr.wheel)+'='+val(T(id+'D'))
  ]);
  make(id+'N','Lifetime axle passages','Convert annual gross tonnage into the number of axle passages; allow for the traffic growth over the specified design life. This is exposure, not a prediction of damage.','N=\\frac{10^6G_0}{m_a}\\left[\\sum_{j=0}^{n_y-1}(1+g)^j+f(1+g)^{n_y}\\right]',[
   'N='+frac(n(t.annual)+'\\times10^6',n(t.axle))+'\\times '+n(growthSum(t.growth,p.life))+'='+val(T(id+'N'))
  ],derived,'G₀: initial annual gross tonnage (million tonnes); mₐ: axle mass (t); g: annual growth as a fraction; nᵧ: full design years; f: fractional last year.');
  make(id+'M','Rail bending moment','Each wheel bends the rail. The continuous elastic-foundation solution gives the moment at any point; moments from all axles in one vehicle pattern are added before selecting the largest absolute value.','M(x)=\\sum_{i=1}^{n_a}\\frac{P_d}{4\\beta}e^{-\\beta|x-a_i|}\\left[\\cos(\\beta|x-a_i|)-\\sin(\\beta|x-a_i|)\\right]',[
    'P_d='+unit(P,'N')+',\\quad\\beta='+unit(cr.beta,'mm^{-1}'),
    'x_*='+unit(cr.momentPeakX,'mm')+',\\quad M_{\\max}=|M(x_*)|',
    ...summed(termsM).map((v,i)=>'\\sum M_i\\;\\text{(group '+(i+1)+')}='+v+'\\;\\mathrm{kN\\,m}'),
    'M_{\\max}='+val(T(id+'M'))
  ],src('Eqs. 3.32-3.33',44),'aᵢ are axle positions (input offsets converted from m to mm), x is longitudinal position. Contributions at the controlling sampled position are shown above in axle order. '+cr.sampleCount+' locations were evaluated. The envelope is sampled, not a discrete sleeper-beam or contact model.');
  make(id+'W','Rail displacement','The same beam solution also predicts how far the rail moves vertically. The largest absolute displacement is used to estimate the peak support reaction.','y(x)=\\sum_{i=1}^{n_a}\\frac{P_d\\beta}{2k}e^{-\\beta|x-a_i|}\\left[\\cos(\\beta|x-a_i|)+\\sin(\\beta|x-a_i|)\\right]',[
    'k='+unit(a.modulus,'N/mm^2')+',\\quad P_d='+unit(P,'N'),
    'x_*='+unit(cr.deflectionPeakX,'mm')+',\\quad y_{\\max}=|y(x_*)|',
    ...summed(termsW).map((v,i)=>'\\sum y_i\\;\\text{(group '+(i+1)+')}='+v+'\\;\\mathrm{mm}'),
    'y_{\\max}='+val(T(id+'W'))
  ],'Derived elastic-foundation displacement solution, consistent with OP35 p. 44.','Contributions at the controlling sampled position are shown in axle order. '+cr.sampleCount+' locations evaluated. Absolute maximum includes upward movement.');
  make(id+'S','Rail extreme-fibre bending stress','Bending moment is converted into stress using the minimum section modulus of the rail. The section modulus measures the rail cross-section’s resistance to bending.','\\sigma_r=\\frac{M_{\\max}}{Z}',[
   'Z='+n(r.Z)+'\\times10^3='+unit(r.Z*1000,'mm^3'),
   '\\sigma_r='+frac(n(cr.moment)+'\\times10^6',n(r.Z*1000))+'='+val(T(id+'S'))
  ],derived,'This is vertical bending stress only. Residual, thermal, contact and lateral stress are not included.');
  make(id+'Q','Force transferred to one rail seat','The rail seat is the point where the rail rests on a sleeper. Estimate its peak downward force from reaction per unit rail length, the sleeper pitch, and the support factor.','Q=k\\,s\\,y_{\\max}\\,F_s',[
   'Q='+mul(a.modulus,d.spacing,cr.deflection,c.supportFactor)+'\\times10^{-3}='+val(T(id+'Q'))
  ],src('Eq. 4.6, continuous reaction approximation',132),'Fₛ is a user-specified support multiplier; converts the continuous foundation reaction to an approximate peak seat force.');
  make(id+'MR','Sleeper bending at rail seat','The rail-seat force bends the sleeper. The end-bound support idealisation assumes the reaction acts at the sleeper ends and gives an upper-bound couple for that support case.','M_r=Q\\frac{L-g_r}{2}',[
   'M_r='+n(Q)+'\\times'+frac(n(s.length)+'-'+n(p.gauge),'2')+'\\times10^{-6}='+val(T(id+'MR'))
  ],src('Eq. 4.19',153),'L is sleeper length; gᵣ is the transverse rail centre distance. Q in N and lever arm in mm; result converted to kN·m.');
  make(id+'MC','Sleeper bending at centre','For the assumed uniform-support pattern, estimate the magnitude of the bending moment at the midpoint of the sleeper.','M_c=\\left|Q\\frac{2g_r-L}{4}\\right|',[
   'M_c=\\left|'+n(Q)+'\\times'+frac('2\\times '+n(p.gauge)+'-'+n(s.length),'4')+'\\right|\\times10^{-6}='+val(T(id+'MC'))
  ],src('Eq. 4.23',157),'Actual sleeper support and sign-specific bending capacity must be checked independently.');
  make(id+'BP','Pressure transmitted to ballast','The bearing pressure is the seat force divided by the effective rectangular sleeper/ballast contact patch.','a_0=\\frac{L}{2}\\eta,\\quad b_0=B,\\qquad p_0=\\frac{Q}{a_0b_0}\\times10^3',[
   'a_0='+frac(n(s.length),'2')+'\\times '+n(s.bearing)+'='+unit(A,'mm')+',\\quad b_0='+unit(B,'mm'),
   'p_0='+frac(n(Q)+'\\times10^3',mul(A,B))+'='+val(T(id+'BP'))
  ],derived,'η is the effective bearing fraction. The predicted pressure assumes uniform loading over the patch, not individual ballast particle contacts.');
  for(let i=0;i<layerGeometry.length;i++){
   const l=layerGeometry[i],long=Math.max(1,Math.ceil(l.B/d.spacing-1e-10)),across=l.A>p.gauge?2:1;
   make(id+'L'+i,l.name+' - vertical pressure','Load is spread over a larger patch down through the trackbed. Adjacent sleeper and opposite-rail patches may overlap; the model adds the overlapping peak pressures.','p_z=\\frac{10^3 Q}{a_zb_z}\\,n_{\\ell}\\,n_t',[
     'z='+unit(l.depth,'mm')+',\\quad a_z='+unit(l.A,'mm')+',\\quad b_z='+unit(l.B,'mm'),
     'n_{\\ell}='+long+',\\quad n_t='+across,
     'p_z='+frac(n(Q)+'\\times10^3',mul(l.A,l.B))+'\\times '+long+'\\times '+across+'='+val(T(id+'L'+i))
   ],derived,'For each layer: a(z+h)=a(z)+2h tan θ, b(z+h)=b(z)+2h tan θ. nℓ is ceil(b_z / s) (minimum 1); nₜ = 2 if the transverse patch exceeds the rail centre distance, otherwise 1. All overlapping seats are assigned peak Q. Not a verified conservative stress tensor.');
  }
  if(c.fatigue)make(id+'F','Rail fatigue screening','A Miner-type damage proxy sums stress-range damage over the lifetime passages. The stress range is derived from maximum and minimum bending stress.','D_i=\\frac{N_i}{N_{\\mathrm{ref}}}\\left(\\frac{\\Delta\\sigma_i}{\\sigma_{\\mathrm{ref}}}\\right)^m',[
   'D_i='+frac(n(cr.cycles),n(c.fatigueCycles))+'\\left('+frac(n(cr.range),n(c.fatigueStress))+'\\right)^{'+n(c.fatigueSlope)+'}='+val(T(id+'F'))
  ],derived,'User-calibrated S-N curve. Full sampled range assumed once per axle; no contact fatigue or load-cycle counting.');
  if(c.cyclic)make(id+'CY','Equivalent cyclic exposure','The experimental deformation proxy converts repeated loads to equivalent cycles using pressure relative to user-specified soil strength.','N_{\\mathrm{eq},i}=N_i\\left(\\frac{r_d p_z}{S_{\\mathrm{soil}}}\\right)^{m/b}',[
   'N_{\\mathrm{eq},i}='+n(cr.cycles)+'\\left('+frac(mul(c.deviatorRatio,cr.formation),n(c.soilStrength))+'\\right)^{'+frac(n(c.soilM),n(c.soilB))+'}='+val(T(id+'CY'))
  ],derived,'Experimental scalar proxy; r_d is deviator ratio, m and b fitted exponents; requires site calibration. Not Li-Selig.');
 }
 make('OP35-5.16','Minimum ballast thickness for load spread','A minimum thickness is required for load spread from adjacent sleepers to overlap. The provided ballast depth must also meet the separately specified minimum.','z_{\\mathrm{overlap}}=\\frac{s-B}{2\\tan\\theta_b}',[
  'z_{\\mathrm{overlap}}='+frac(n(d.spacing)+'-'+n(s.width),'2\\tan('+n(g.ballastAngle)+'^{\\circ})')+'='+val(T('OP35-5.16')),
  'z_{\\mathrm{required}}=\\max('+n(T('OP35-5.16').result)+','+n(c.minBallast)+')='+unit(Math.max(T('OP35-5.16').result,c.minBallast),'mm')
 ],src('Eq. 5.16',191),'Schramm overlap criterion. Assumes specified spread angle equals ballast internal friction angle.');
 if(c.cyclic){const N=p.traffic.reduce((sum,t)=>sum+T(t.id+'-CY').result,0);make('CY-SUM','Cumulative deformation screening','Combine equivalent cycles across traffic classes and estimate the displacement of the active soil depth.','\\delta=a_s\\left(\\sum_i N_{\\mathrm{eq},i}\\right)^b H',[
   '\\delta='+n(c.soilA)+'\\times ('+n(N)+')^{'+n(c.soilB)+'}\\times '+n(c.activeDepth)+'='+val(T('CY-SUM'))
 ],derived,'Uniform active depth H (mm), calibrated strain coefficient a_s. Experimental proxy, not a validated settlement prediction.')}
 const m=d.spacing/1000,h=d.ballast/1000,top=(s.length+2*co.shoulder)/1000,area=(top+1.5*h)*h;
 make('GEOM-WIDTH','Ballast toe-to-toe width','The full ballast bank must fit within the available formation. The assumed side slopes add 1.5 horizontal units per vertical unit on each side.','w_b=L+2w_s+3h_b',[
   'w_b='+n(s.length/1000)+'+2\\times '+n(co.shoulder/1000)+'+3\\times '+n(h)+'='+val(T('GEOM-WIDTH'))
 ],derived,'All dimensions in metres; drainage, earthworks benches and slopes beyond formation are not included.');
 make('C-RAIL','Rail material','Two rails are required per metre of track. Multiply the linear mass by the rate per kilogram.','C_r=2\\mu_r R_r',['C_r='+mul(2,r.mass,r.price)+'='+val(T('C-RAIL'))]);
 make('C-SLEEPER','Sleepers','The number of sleepers per metre is the reciprocal of the pitch in metres.','C_s=\\frac{R_s}{s_m}',['C_s='+frac(n(s.price),n(m))+'='+val(T('C-SLEEPER'))]);
 make('C-FAST','Fastenings','One fastening set per sleeper is assumed.','C_f=\\frac{R_f}{s_m}',['C_f='+frac(n(co.fastening),n(m))+'='+val(T('C-FAST'))]);
 make('C-BALLAST','Ballast material and placement','The trapezoidal transverse ballast area, in square metres, is the volume of ballast per metre of track.','A_b=\\left(w_{\\mathrm{top}}+1.5h_b\\right)h_b,\\qquad C_b=A_bR_b',[
   'A_b=('+n(top)+'+1.5\\times '+n(h)+')\\times '+n(h)+'='+unit(area,'m^2'),
   'C_b='+mul(area,co.ballast)+'='+val(T('C-BALLAST'))
 ]);
 make('C-CAP','Capping material and placement','Use the rectangular formation width, capping depth and unit rate.','C_c=w_{\\mathrm{form}}h_cR_c',['C_c='+mul(co.formationWidth,d.capping/1000,co.capping)+'='+val(T('C-CAP'))]);
 const extra=g.layers.reduce((v,l)=>v+l.thickness/1000*co.formationWidth*l.unitCost,0);
 make('C-FILL','Structural fill and additional layers','Compute each modelled material cost from its volume per metre and the unit rate. Add any fixed additional layer costs.','C_e=w_{\\mathrm{form}}\\left(h_eR_e+\\sum_i h_iR_i\\right)',[
  'C_e='+mul(co.formationWidth,d.fill/1000,co.fill)+'+'+n(extra)+'='+val(T('C-FILL'))
 ]);
 make('C-INSTALL','Installation allowance','Use the designer-supplied installation cost per metre, excluding separately priced items.','C_i=R_i',['C_i='+val(T('C-INSTALL'))]);
 make('C-CAPITAL','Total initial construction cost','Add all material, fastening and installation allowances to obtain the capital cost per metre.','C_0=C_r+C_s+C_f+C_b+C_c+C_e+C_i',[
  'C_0='+[a.cost.rail,a.cost.sleepers,a.cost.fastenings,a.cost.ballast,a.cost.capping,a.cost.fill,a.cost.installation].map(v=>n(v)).join('+')+'='+val(T('C-CAPITAL'))
 ]);
 make('C-MAINT','Present value of maintenance','Discount each annual maintenance allowance to today’s value. Annual gross tonnage for all traffic classes grows at its specified rate.','C_{\\mathrm{maint}}=\\sum_{y=1}^{\\lceil T\\rceil}\\frac{f_y\\left(R_0+R_G G_y\\right)}{(1+r)^y}',[
  'G_y=\\sum_i G_{0,i}(1+g_i)^{y-1},\\quad f_y=\\min(1,T-y+1)',
  'R_0='+n(co.annualMaintenance)+',\\quad R_G='+n(co.trafficMaintenance)+',\\quad r='+n(co.discount/100)+',\\quad T='+n(p.life)+'\\;\\mathrm{yr}',
  'C_{\\mathrm{maint}}='+val(T('C-MAINT'))
 ],derived,'R₀ is the annual base maintenance rate per metre, R_G is additional maintenance per million gross tonnes, r is the discount rate as a decimal. Final partial year is prorated.');
 make('C-RENEW','Present value of renewal','Renewal is modelled as a single allowance, as a fraction of initial capital cost, at the specified year.','C_{\\mathrm{renew}}=\\begin{cases}\\dfrac{C_0 f_R}{(1+r)^{y_R}}&0<y_R\\leq T\\\\0&\\text{otherwise}\\end{cases}',[
  co.renewalYear>0&&co.renewalYear<=p.life?'C_{\\mathrm{renew}}='+frac(mul(a.cost.capital,co.renewalFraction),'(1+'+n(co.discount/100)+')^{'+n(co.renewalYear)+'}')+'='+val(T('C-RENEW')):'C_{\\mathrm{renew}}=0'
 ]);
 make('C-LCC','Lifecycle present cost','Combine initial and discounted future costs. This is an economic comparison, not a physical degradation prediction.','C_{\\mathrm{life}}=C_0+C_{\\mathrm{maint}}+C_{\\mathrm{renew}}',[
  'C_{\\mathrm{life}}='+[a.cost.capital,a.cost.maintenance,a.cost.renewal].map(v=>n(v)).join('+')+'='+val(T('C-LCC'))
 ]);
 // Keep a one-to-one audit trail for every engine equation.
 const covered=new Set(list.map(x=>x.id));
 const missing=a.trace.filter(x=>!covered.has(x.id));if(missing.length)throw Error('Uncovered report equations: '+missing.map(x=>x.id).join(', '));
 const parameters=parameterRegister(p,a);
 for(const e of list){const rows=parameters.get(e.id);if(!rows?.length)throw Error('Missing parameter explanation for '+e.id);e.parameters=rows}
 return list;
}
