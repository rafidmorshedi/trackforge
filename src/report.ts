import {jsPDF} from 'jspdf';
import autoTable from 'jspdf-autotable';
import JSZip from 'jszip';
import {type Project, VERSION, OP35} from './model';
import {type Analysis, type CaseResult} from './engine';
import type {SearchResult} from './optimizer';
import {projectJSON,candidateCSV} from './files';
import {texVector,texNum as n} from './report-math';
import {reportEquations,type Equation} from './report-model';
import {optimisationRates,optimisationRatesCSV} from './report-parameters';
import serifFont from './report-fonts/DejaVuSerif.ttf?inline';
import sansFont from './report-fonts/DejaVuSans.ttf?inline';
import boldFont from './report-fonts/DejaVuSans-Bold.ttf?inline';
export {projectJSON,candidateCSV,saveBlob} from './files';
type RGB=[number,number,number];
const ink:RGB=[26,43,51],accent:RGB=[23,107,80],muted:RGB=[89,104,110],pale:RGB=[241,246,244],line:RGB=[214,224,220],warn:RGB=[164,83,35];
const LEFT=18,RIGHT=192,W=174,TOP=24,BOTTOM=278;
const clean=(v:unknown)=>String(v??'').replace(/[–—−‐‑]/g,'-');
const num=(v:number,d=3)=>Number.isFinite(v)?v.toLocaleString('en-AU',{maximumFractionDigits:d}):'Not finite';
const money=(v:number)=>Number.isFinite(v)?v.toLocaleString('en-AU',{minimumFractionDigits:2,maximumFractionDigits:2}):'Not finite';
const pct=(v:number)=>Number.isFinite(v)?num(v*100,1)+'%':'Undefined';
const group=(v:number)=>Number.isFinite(v)?v.toLocaleString('en-AU',{maximumSignificantDigits:6}):'Not finite';
const status=(v:boolean)=>v?'Within model limits':'Outside model limits';
const bodyUnits=(t:string)=>t.replace(/mm\^2/g,'mm²').replace(/mm\^4/g,'mm⁴').replace(/m\^3/g,'m³').replace(/cm\^4/g,'cm⁴').replace(/cm\^3/g,'cm³').replace(/kN\.m/g,'kN·m');
function registerFonts(doc:jsPDF){
 for(const [file,name,style,uri] of [['TFSerif.ttf','TFSerif','normal',serifFont],['TFSans.ttf','TFSans','normal',sansFont],['TFSansBold.ttf','TFSans','bold',boldFont]]){
  if(!uri.includes(','))throw Error('Report font was not bundled');
  doc.addFileToVFS(file,uri.split(',')[1]);doc.addFont(file,name,style);
 }
}
export function report(p:Project,a:Analysis,search?:SearchResult|null){
 const doc=new jsPDF({unit:'mm',format:'a4',compress:true,putOnlyUsedFonts:true,precision:4});
 registerFonts(doc);
 const d=a.configuration,r=p.rails.find(x=>x.id===d.railId)!,s=p.sleepers.find(x=>x.id===d.sleeperId)!,g=p.ground,c=p.criteria,co=p.costs;
 const equations=reportEquations(p,a),used=new Set<string>();
 let y=TOP,chapter='Design overview',eqNo=0,figureNo=0;
 const pageSection:string[]=[chapter];
 const contents:{number:string;title:string;page:number}[]=[];let mapPage=1,mapY=0;
 const font=(size=10,weight:'normal'|'bold'='normal',family:'TFSans'|'TFSerif'='TFSans',color:RGB=ink)=>{doc.setFont(family,weight);doc.setFontSize(size);doc.setTextColor(...color)};
 const newPage=()=>{doc.addPage();y=TOP;pageSection[doc.getNumberOfPages()-1]=chapter;};
 const ensure=(h:number)=>{if(y+h>BOTTOM)newPage()};
 const wrap=(text:unknown,width=W,size=10,family:'TFSans'|'TFSerif'='TFSerif',weight:'normal'|'bold'='normal')=>{font(size,weight,family);return doc.splitTextToSize(clean(text),width) as string[]};
 const pHeight=(text:unknown,size=10,width=W,family:'TFSans'|'TFSerif'='TFSerif')=>wrap(text,width,size,family).length*size*.47;
 function para(text:unknown,opt:{size?:number;color?:RGB;indent?:number;after?:number;family?:'TFSans'|'TFSerif'}={}){
  const size=opt.size??10.5,indent=opt.indent??0,family=opt.family??'TFSerif';
  const rows=wrap(text,W-indent,size,family);const leading=size*.47;
  for(const row of rows){ensure(leading+1);font(size,'normal',family,opt.color??ink);doc.text(row,LEFT+indent,y+size*.31);y+=leading}
  y+=opt.after??3;
 }
 function subheading(text:string,reserve=12){
  const rows=wrap(text,W,12,'TFSans','bold');ensure(rows.length*5.5+reserve);
  y+=2;font(12,'bold','TFSans',accent);for(const row of rows){doc.text(row,LEFT,y+4);y+=5.6}y+=2;
 }
 function section(number:string,title:string,intro?:string,newSheet=false){
  chapter=number+'  '+title;
  if((newSheet&&y>TOP+1)||y+88>BOTTOM)newPage();else if(y>TOP+1)y+=7;
  if(!pageSection[doc.getNumberOfPages()-1])pageSection[doc.getNumberOfPages()-1]=chapter;
  contents.push({number,title,page:doc.getNumberOfPages()});
  doc.outline.add(null,chapter,{pageNumber:doc.getNumberOfPages()});
  ensure(25);font(10,'bold','TFSans',accent);doc.text(number,LEFT,y+3.3);
  y+=6;font(20,'bold','TFSans',ink);const rows=wrap(title,W,20,'TFSans','bold');font(20,'bold');for(const row of rows){doc.text(row,LEFT,y+6);y+=8.8}y+=3;
  doc.setDrawColor(...accent);doc.setLineWidth(.55);doc.line(LEFT,y,RIGHT,y);y+=6;
  if(intro)para(intro);
 }
 const table=(headers:string[],body:(unknown[])[],widths?:number[],numeric:number[]=[])=>{
  ensure(18);const columnStyles:Record<string,{cellWidth?:number;halign?:'left'|'right'}>={};
  headers.forEach((_,i)=>columnStyles[i]={...(widths?{cellWidth:widths[i]}:{}),halign:numeric.includes(i)?'right':'left'});
  // Keep short tables together rather than orphaning a few rows on the next page.
  if(widths&&body.length<=5){
   const rowHeight=(row:unknown[],head=false)=>Math.max(...row.map((v,i)=>wrap(bodyUnits(clean(v)),widths[i]-4.6,head?8.5:8.8,'TFSans',head?'bold':'normal').length*3.65))+3.4;
   ensure(rowHeight(headers,true)+body.reduce((h,row)=>h+rowHeight(row),0)+4);
  }
  const prior=doc.getNumberOfPages();
  autoTable(doc,{startY:y,head:[headers.map(clean)],body:body.map(row=>row.map(v=>bodyUnits(clean(v)))),margin:{left:LEFT,right:210-RIGHT,top:TOP,bottom:297-BOTTOM},tableWidth:W,
    styles:{font:'TFSans',fontSize:8.8,cellPadding:{top:1.55,bottom:1.55,left:2.3,right:2.3},overflow:'linebreak',textColor:ink,lineColor:line,lineWidth:{bottom:.18},valign:'middle'},
    headStyles:{fillColor:accent,textColor:[255,255,255],fontStyle:'bold',lineWidth:0,fontSize:8.5},alternateRowStyles:{fillColor:[247,249,248]},columnStyles,rowPageBreak:'avoid',showHead:'everyPage'});
  for(let i=prior;i<=doc.getNumberOfPages();i++)if(!pageSection[i-1])pageSection[i-1]=chapter;
  y=(doc as any).lastAutoTable.finalY+5;
 };
 function info(label:string,text:string,color:RGB=accent){
  const rows=wrap(text,W-12,9.7,'TFSans');const h=rows.length*4.55+13;ensure(h+3);
  doc.setFillColor(...pale);doc.roundedRect(LEFT,y,W,h,1.4,1.4,'F');doc.setFillColor(...color);doc.rect(LEFT,y,1.5,h,'F');
  font(9.5,'bold','TFSans',color);doc.text(label,LEFT+5,y+5);font(9.7,'normal','TFSans',ink);rows.forEach((row,i)=>doc.text(row,LEFT+5,y+10+i*4.55));y+=h+4;
 }
 function equation(e:Equation){
  const f=texVector(e.form,W-15,11.6),work=e.worked.map(t=>texVector(t,W-15,11.1));
  const pH=pHeight(e.purpose),titleH=wrap(e.title,W,12,'TFSans','bold').length*5.65;
  // Keep the heading, relation and beginning of the parameter register together.
  ensure(titleH+pH+f.height+50);
  used.add(e.id);eqNo++;subheading(e.title);para(e.purpose,{after:2});
  const relationH=f.height+11;
  doc.setFillColor(...pale);doc.roundedRect(LEFT,y,W,relationH,1.6,1.6,'F');
  font(8,'bold','TFSans',muted);doc.text('RELATION',LEFT+4,y+4);
  f.draw(doc,LEFT+5,y+7);font(8,'normal','TFSans',muted);doc.text('('+eqNo+')',RIGHT-4,y+7+Math.min(f.height,5),{align:'right'});y+=relationH+3;
  // Symbols are actual TeX vectors; explanations and adopted numeric values remain searchable.
  const vectors=e.parameters.map(p=>texVector(p.symbol,16.5,10));
  const prior=doc.getNumberOfPages();
  autoTable(doc,{startY:y,head:[['Symbol','Parameter meaning','Adopted value','Source and reason for adoption']],
   body:e.parameters.map(p=>['',bodyUnits(clean(p.meaning)),bodyUnits(clean(p.adopted)),bodyUnits(clean(p.basis))]),
   margin:{left:LEFT,right:210-RIGHT,top:TOP+7,bottom:297-BOTTOM},tableWidth:W,
   styles:{font:'TFSans',fontSize:8.5,cellPadding:{top:1.6,bottom:1.6,left:2,right:2},overflow:'linebreak',textColor:ink,lineColor:line,lineWidth:{bottom:.16},valign:'middle'},
   headStyles:{fillColor:accent,textColor:[255,255,255],fontStyle:'bold',lineWidth:0,fontSize:8.2},alternateRowStyles:{fillColor:[247,249,248]},
   columnStyles:{0:{cellWidth:21},1:{cellWidth:44},2:{cellWidth:35},3:{cellWidth:74}},rowPageBreak:'avoid',showHead:'everyPage',
   willDrawPage:(data)=>{if(data.pageNumber>1){font(8.5,'bold','TFSans',muted);doc.text('Equation '+eqNo+' | '+e.title+' — parameter register continued',LEFT,TOP+3,{maxWidth:W})}},
   didParseCell:(data)=>{if(data.section==='body'&&data.column.index===0){data.cell.styles.minCellHeight=vectors[data.row.index].height+3.6}},
   didDrawCell:(data)=>{if(data.section==='body'&&data.column.index===0){const sym=vectors[data.row.index];sym.draw(doc,data.cell.x+2,data.cell.y+(data.cell.height-sym.height)/2)}}
  });
  for(let i=prior;i<=doc.getNumberOfPages();i++)if(!pageSection[i-1])pageSection[i-1]=chapter;
  y=(doc as any).lastAutoTable.finalY+3;
  // The worked calculation may follow a long table onto the next page. Repeat the
  // equation title in its label so it is identifiable independently of pagination.
  const mathH=work.reduce((sum,w)=>sum+w.height+2.6,0)+8;
  ensure(Math.min(mathH+3,45));
  let first=true;
  for(let i=0;i<work.length;){
   if(y+work[i].height+12>BOTTOM)newPage();
   const start=y;let h=8,j=i;
   while(j<work.length&&start+h+work[j].height+2.6<=BOTTOM){h+=work[j].height+2.6;j++}
   if(j===i)throw Error('Worked equation exceeds printable page area: '+e.id);
   doc.setFillColor(...pale);doc.roundedRect(LEFT,start,W,h,1.6,1.6,'F');
   font(8,'bold','TFSans',muted);doc.text('EQ. '+eqNo+' | '+e.title+' — '+(first?'substitution and result':'continued'),LEFT+4,start+4,{maxWidth:W-8});
   y=start+7;
   while(i<j){work[i].draw(doc,LEFT+5,y);y+=work[i].height+2.6;i++}y=start+h+2;first=false;
  }
  if(e.note)para(e.note,{size:9,indent:1,color:muted,family:'TFSans',after:1.1});
  para('Method: '+e.source,{size:8.1,indent:1,color:muted,family:'TFSans',after:3});
 }
 const show=(id:string)=>{const e=equations.find(e=>e.id===id);if(!e)throw Error('Missing report equation '+id);equation(e)};
 function caption(text:string){figureNo++;para('Figure '+figureNo+'. '+text,{size:8.8,color:muted,family:'TFSans',after:4})}
 function lineDiagram(){
  ensure(62);const h=55;doc.setFillColor(248,250,249);doc.roundedRect(LEFT,y,W,h,2,2,'F');
  const base=y+25,cx=LEFT+W*.46,wide=co.formationWidth*1000,top=s.length/2+co.shoulder,foot=top+1.5*d.ballast,total=d.ballast+d.capping+d.fill;const scale=Math.min(106/Math.max(wide,2*foot),13/Math.max(total,1));const x=(v:number)=>cx+v*scale;
  const renderLayer=(th:number,start:number,color:RGB)=>{if(th>0){doc.setFillColor(...color);doc.rect(x(-wide/2),base+start*scale,wide*scale,th*scale,'F')}};
  renderLayer(d.fill,d.ballast+d.capping,[207,180,144]);renderLayer(d.capping,d.ballast,[189,205,185]);
  doc.setFillColor(149,163,155);doc.setDrawColor(108,124,116);
  doc.lines([[2*top*scale,0],[(foot-top)*scale,d.ballast*scale],[-2*foot*scale,0],[(foot-top)*scale,-d.ballast*scale]],x(-top),base,[1,1],'FD',true);
  const sleeperH=Math.max(3,s.height*scale);doc.setFillColor(222,227,224);doc.setDrawColor(122,143,133);doc.rect(x(-s.length/2),base-sleeperH,s.length*scale,sleeperH,'FD');
  const railY=base-sleeperH;for(const pos of [-p.gauge/2,p.gauge/2]){
   doc.setFillColor(52,77,67);const c=x(pos);doc.rect(c-2.7,railY-.8,5.4,.8,'F');doc.rect(c-.55,railY-6.2,1.1,5.4,'F');doc.rect(c-2,railY-7.1,4,.9,'F');
   doc.setDrawColor(...accent);doc.setLineWidth(.4);doc.line(c,railY-13,c,railY-8);doc.lines([[-1.4,-1.5],[2.8,0],[-1.4,1.5]],c,railY-8,[1,1],'F',true);
  }
  font(8,'bold','TFSans',accent);doc.text('Wheel loads',cx,y+6,{align:'center'});
  font(7.7,'normal','TFSans',muted);doc.text('Rail centres '+num(p.gauge,0)+' mm',cx,railY-8.8,{align:'center'});
  const legendX=RIGHT-42;let ly=y+13;for(const [label,v,col] of [['Ballast',d.ballast,[149,163,155]],['Capping',d.capping,[189,205,185]],['Fill',d.fill,[207,180,144]]] as [string,number,RGB][]){doc.setFillColor(...col);doc.rect(legendX,ly-2.8,3,3,'F');font(8.2,'normal','TFSans');doc.text(label+' '+num(v,0)+' mm',legendX+5,ly);ly+=6.2}
  doc.setDrawColor(105,115,105);doc.setLineWidth(.25);doc.line(x(-wide/2),base+total*scale+1,x(wide/2),base+total*scale+1);
  font(8,'normal','TFSans',muted);doc.text('Formation width '+num(co.formationWidth,2)+' m',cx,base+total*scale+6,{align:'center'});
  y+=h+2;caption('Selected track cross-section (schematic; rail shape and vertical details indicative). Ballast supports sleepers; capping and optional fill spread loads before they reach natural ground.');
 }
 function responsePlot(cr:CaseResult,field:'moment'|'deflection'){
  if(cr.plot.length<2)return;
  ensure(59);const bx=LEFT+12,by=y+9,pw=W-22,ph=36;const values=cr.plot.map(x=>x[field]);const lo=Math.min(0,...values),hi=Math.max(0,...values),range=Math.max(1e-9,hi-lo);const a0=cr.plot[0].x,a1=cr.plot.at(-1)!.x;
  const sx=(x:number)=>bx+(x-a0)/(a1-a0)*pw,sy=(v:number)=>by+ph-(v-lo)/range*ph;
  font(8,'bold','TFSans',ink);doc.text(field==='moment'?'Bending moment (kN·m)':'Vertical displacement (mm)',LEFT,y+4);
  for(let i=0;i<=3;i++){const v=lo+range*i/3,yy=sy(v);doc.setDrawColor(...line);doc.setLineWidth(.2);doc.line(bx,yy,bx+pw,yy);font(7.4,'normal','TFSans',muted);doc.text(num(v,2),bx-2,yy+.7,{align:'right'})}
  doc.setDrawColor(143,157,154);doc.setLineDashPattern([1,1],0);doc.line(bx,sy(0),bx+pw,sy(0));for(const pos of cr.positions)if(pos>=a0&&pos<=a1)doc.line(sx(pos),by,sx(pos),by+ph);doc.setLineDashPattern([],0);
  doc.setDrawColor(...accent);doc.setLineWidth(.55);for(let i=1;i<cr.plot.length;i++){const a=cr.plot[i-1],b=cr.plot[i];doc.line(sx(a.x),sy(a[field]),sx(b.x),sy(b[field]))}
  for(let i=0;i<=4;i++){const xx=a0+(a1-a0)*i/4;font(7.4,'normal','TFSans',muted);doc.text(num(xx,1),sx(xx),by+ph+4,{align:'center'})}
  font(7.8,'normal','TFSans',muted);doc.text('Position along rail (m); dashed vertical lines: axle positions',bx+pw/2,by+ph+8,{align:'center'});
  y=by+ph+12;caption('Elastic '+(field==='moment'?'bending moment':'vertical displacement')+' envelope for '+cr.name+'. The plotted samples illustrate the response; peak values use the calculation’s finer sampled envelope.');
 }
 // 1. Overview
 y=TOP+1;font(10,'bold','TFSans',accent);doc.text('TRACKFORGE  /  ENGINEERING DESIGN NOTE',LEFT,y+3);y+=12;
 font(26,'bold');const titleRows=wrap('Railway track design',W,26,'TFSans','bold');font(26,'bold');for(const t of titleRows){doc.text(t,LEFT,y+8);y+=11}
 font(17,'normal','TFSerif');const nameRows=wrap(p.name,W,17,'TFSerif');font(17,'normal','TFSerif');for(const t of nameRows){doc.text(t,LEFT,y+5.5);y+=8}
 y+=3;para('Preliminary structural and economic screening  |  '+new Date().toISOString().slice(0,10)+'  |  Version '+VERSION,{size:9.3,family:'TFSans',color:muted,after:4});
 info(status(a.feasible),a.feasible?'Every implemented check is within its nominated limit. This is not evidence of full design compliance or fitness for construction.':'One or more implemented checks exceed their nominated limits. The configuration requires review; it is not approved for construction.',a.feasible?accent:warn);
 const metrics=[['Initial capital',money(a.cost.capital),p.currency+' / track m'],['Lifecycle present cost',money(a.cost.lifecycle),p.currency+' / track m'],['Governing utilisation',pct(a.maxRatio),'Maximum check ratio']];
 const mw=(W-4)/3;ensure(28);metrics.forEach(([label,v,u],i)=>{const x=LEFT+i*(mw+2);doc.setFillColor(...pale);doc.roundedRect(x,y,mw,25,1.5,1.5,'F');font(8.1,'normal','TFSans',muted);doc.text(label,x+3,y+5.2);font(15,'bold','TFSans',ink);doc.text(v,x+3,y+14.3,{maxWidth:mw-6});font(8,'normal','TFSans',muted);doc.text(u,x+3,y+20.5)});y+=29;
 para('Governing check: '+a.governing+'. Total indicative initial construction cost over '+num(p.length,0)+' m: '+money(a.cost.capital*p.length)+' '+p.currency+'.',{size:10.6});
 lineDiagram();
 subheading('How to read this design note');
 para('Follow the wheel load through the rail, sleeper, ballast and ground, then verify limits and costs. Each numbered equation defines its symbols, adopted values and basis, followed by worked substitutions and results. Values are rounded for display.');
 ensure(38);font(9.5,'bold','TFSans',accent);doc.text('Report guide',LEFT,y+3.3);y+=6;mapPage=doc.getNumberOfPages();mapY=y;y+=34;
 // 2. Inputs
 section('01','Basis of design','The design is defined by the project inputs below. Unless identified as a source-based nominal component property, values are designer-provided assumptions and require independent verification. Parameter registers distinguish supplied inputs, selected configurations, catalogue values, prior calculations and model constants. A reason for use is not evidence that the chosen value is appropriate for a real site.',true);
 table(['Project parameter','Adopted input'],[['Track length',num(p.length,2)+' m'],['Design period',num(p.life,2)+' years'],['Rail centre-to-centre distance (not track gauge)',num(p.gauge,1)+' mm'],['Rail profile',r.name],['Sleeper type',s.name],['Sleeper pitch (longitudinal spacing)',num(d.spacing,1)+' mm'],['Ballast below sleeper',num(d.ballast,1)+' mm'],['Capping (granular layer between ballast and formation)',num(d.capping,1)+' mm'],['Structural fill thickness',num(d.fill,1)+' mm'],['Formation width',num(co.formationWidth,2)+' m'],['Ballast shoulder on each side',num(co.shoulder,1)+' mm']],[112,62]);
 subheading('Traffic inputs');
 table(['Traffic class','Axle mass (t)','Annual gross traffic (MGT)','Growth (%/yr)','Speed (km/h)','Dynamic factor'],p.traffic.map(t=>[t.name,num(t.axle),num(t.annual),num(t.growth),num(t.speed),num(t.impact)]),[43,25,32,25,25,24],[1,2,3,4,5]);
 for(const t of p.traffic)para(t.name+': axle positions along vehicle (m) = '+t.offsets+'.',{size:9.3,family:'TFSans',color:muted,after:1});
 para('MGT means million gross tonnes; gross traffic includes the mass of the vehicle and payload. Speed is recorded but does not determine the dynamic load factor automatically.');
 subheading('Material and project assumptions');para(p.notes||'No additional notes supplied.');
 section('01a','Component and ground properties','The selected rail is modelled as a beam; the sleepers transmit loads into granular materials and the ground. Strength and stiffness represent different behaviours: stiffness controls movement, while the allowable limits control screening.');
 table(['Rail property','Symbol','Value','Unit'],[['Mass per unit length','μᵣ',num(r.mass),'kg/m'],['Second moment of area (vertical bending)','I',num(r.I),'cm⁴'],['Minimum section modulus','Z',num(r.Z),'cm³'],['Young’s modulus of steel','E',num(r.E,0),'MPa']],[96,24,32,22],[2]);
 para('Rail source: '+r.source,{size:9.2,family:'TFSans',color:muted});
 table(['Sleeper property','Symbol','Value','Unit'],[['Length','L',num(s.length),'mm'],['Width (along rail)','B',num(s.width),'mm'],['Height','-',num(s.height),'mm'],['Effective bearing fraction','η',num(s.bearing),'ratio'],['Rail-seat moment capacity','Mᵣ,lim',num(s.seatCap),'kN·m'],['Centre moment capacity','M꜀,lim',num(s.centreCap),'kN·m']],[96,24,32,22],[2]);
 para('Sleeper source: '+s.source,{size:9.2,family:'TFSans',color:muted});
 table(['Material / support','Thickness (mm)','Elastic modulus (MPa)','Load-spread angle (°)'],[
 ['Ballast',d.ballast,g.ballastE,g.ballastAngle],['Capping',d.capping,g.cappingE,g.cappingAngle],['Structural fill',d.fill,g.fillE,g.fillAngle],...g.layers.map(x=>[x.name,x.thickness,x.modulus,x.spread])
 ].map(row=>row.map(v=>typeof v==='number'?num(v):v)),[63,33,40,38],[1,2,3]);
 table(['Support input','Value'],[['Rail pad stiffness per seat',num(g.padK)+' kN/mm'],['Subgrade spring stiffness per seat',num(g.subgradeK)+' kN/mm'],['Track modulus model',g.fixedModulus?'User-specified: '+num(g.trackModulus)+' N/mm²':'Calculated approximate series springs'],['Support multiplier',num(c.supportFactor)]],[106,68]);
 para('The ground support stiffness is separate from the allowable subgrade pressure. Additional layers use pressure spreading only; their elastic modulus is recorded but not independently included in the stiffness assembly.',{size:9.4});
 subheading('Adopted screening limits',40);
 para('Sleeper moment capacities come from the selected sleeper catalogue; all other limits are explicit project criteria or ground-layer inputs, except the unit Miner damage limit. They are not independently verified allowable values.',{size:9.4});
 table(['Check or criterion','Limit / requirement'],[['Rail vertical bending stress',num(c.railStress)+' MPa'],['Rail vertical movement',num(c.deflection)+' mm'],['Rail-seat force',num(c.railSeat)+' kN'],['Sleeper rail-seat / centre moment',num(s.seatCap)+' / '+num(s.centreCap)+' kN·m'],['Sleeper-to-ballast pressure',num(c.ballastPressure)+' kPa'],['Pressure on capping / structural fill / natural subgrade',num(g.cappingLimit)+' / '+num(g.fillLimit)+' / '+num(g.subgradeLimit)+' kPa'],...g.layers.map(l=>['Allowable pressure on '+l.name,num(l.limit)+' kPa']),['Minimum ballast / capping / fill depth',[c.minBallast,c.minCapping,c.minFill].map(x=>num(x)).join(' / ')+' mm'],['Rail bending fatigue proxy',c.fatigue?'Enabled; allowable damage = 1':'Not assessed'],['Cyclic soil deformation proxy',c.cyclic?'Enabled; limit '+num(c.settlementLimit)+' mm':'Not assessed']],[115,59]);
 if(c.fatigue)table(['Fatigue input','Value'],[['Reference stress range',num(c.fatigueStress)+' MPa'],['Reference cycles',group(c.fatigueCycles)],['S-N exponent',num(c.fatigueSlope)]],[115,59]);
 if(c.cyclic)table(['Cyclic soil input','Value'],[['Soil strength',num(c.soilStrength)+' kPa'],['Strain coefficient a',group(c.soilA)],['Stress exponent m',num(c.soilM)],['Cycle exponent b',num(c.soilB)],['Deviator pressure ratio',num(c.deviatorRatio)],['Active depth',num(c.activeDepth)+' mm'],['Allowable cumulative deformation',num(c.settlementLimit)+' mm']],[115,59]);
 // 3. Loads
 section('02','Convert traffic into design loads','Railway loads are represented by identical wheel forces within each traffic class, positioned at the specified axle spacings. A design dynamic factor increases the static load to account for impact. Lifetime axle passages quantify the exposure of the track.');
 for(const t of p.traffic){subheading('Traffic class: '+t.name);for(const k of ['P','D','N'])show(t.id+'-'+k)}
 // 4. foundation
 section('03','Determine the rail support stiffness','The rail is idealised as an infinitely long beam supported by a continuous bed of elastic springs. The model estimates flexibility of the rail pad, granular trackbed and subgrade, then converts their combined flexibility to a track modulus.');
 info('Modelling choice',g.fixedModulus?'A measured or user-specified track modulus is used for the beam solution. The layer-flexibility calculations below are recorded for context only.':'The approximate series-spring model is used. It does not resolve actual stress distribution within layered materials; independently validate the support stiffness.');
 for(const e of equations.filter(x=>x.id.startsWith('STIFF-')))equation(e);
 show('STIFF');show('OP35-3.32-beta');
 // 5. response
 section('04','Calculate rail bending and displacement','As a vehicle traverses the track, each wheel produces a bending and displacement response. The responses from every axle are superimposed. The largest absolute values are used for screening rail stress and the support force.');
 for(let i=0;i<p.traffic.length;i++){
  const t=p.traffic[i],cr=a.cases[i];subheading('Traffic class: '+t.name);show(t.id+'-M');responsePlot(cr,'moment');show(t.id+'-W');responsePlot(cr,'deflection');show(t.id+'-S');show(t.id+'-Q');
 }
 // 6. sleepers
 section('05','Transfer load through the sleepers','Each rail seat transmits the wheel load into the sleeper. The sleeper acts as a short beam and distributes its reaction to an effective area of ballast. The assumed support cases must be compatible with the sleeper’s actual bending capacities.');
 for(const t of p.traffic){subheading('Traffic class: '+t.name);show(t.id+'-MR');show(t.id+'-MC');show(t.id+'-BP')}
 // 7. formation
 section('06','Check ballast and formation','Ballast is the crushed stone supporting the sleepers; capping is a granular material below ballast and may be used to separate it from soil. The pressure-spread model uses an expanding rectangular footprint rather than a multilayer elastic solution.');
 para('Each pressure calculation lists the initial patch dimensions, the thickness and assumed spread angle of each traversed layer, and the resulting patch width and length. The inter-layer pressures are compared with the allowable pressure of the receiving layer.');
 for(const t of p.traffic){subheading('Traffic class: '+t.name);equations.filter(e=>e.id.startsWith(t.id+'-L')&&/L\d+$/.test(e.id)).forEach(equation)}
 show('OP35-5.16');show('GEOM-WIDTH');
 if(c.fatigue||c.cyclic){
  section('06a','Repeated-load checks','These optional empirical proxies are intended only for user-calibrated screening. They are not a verified fatigue or settlement model.');
  for(const t of p.traffic){subheading('Traffic class: '+t.name);if(c.fatigue)show(t.id+'-F');if(c.cyclic)show(t.id+'-CY')}
  if(c.fatigue){subheading('Combined fatigue damage');const e=texVector('D_{\\mathrm{total}}=\\sum_iD_i='+a.cases.map(x=>n(x.fatigue)).join('+')+'='+n(a.cases.reduce((t,x)=>t+x.fatigue,0)));ensure(e.height+12);e.draw(doc,LEFT+4,y);y+=e.height+5;para('D_i is the calculated damage for each traffic class above. The total is compared with the model limit of 1 (unitless); this is the adopted Miner-type screening rule, not validated design acceptance.',{size:9.3});}
  if(c.cyclic)show('CY-SUM');
 }
 // 8. checks
 section('07','Verification against specified limits','For each calculation, compare the largest demand with its adopted allowable value. A utilisation of 100% means that the modelled value exactly reaches the limit. For minimum geometry, the required dimension is divided by the provided dimension. A zero required and provided value gives zero utilisation; positive demand against a zero limit exceeds it.');
 const use=texVector('U=\\frac{\\text{calculated demand}}{\\text{allowable value}}\\times100\\%,\\qquad U\\leq100\\%',W-4,11.2);ensure(use.height+6);use.draw(doc,LEFT+2,y);y+=use.height+5;
 table(['Screening check','Demand / required','Allowable / provided','Unit','Use','Result'],a.checks.map(x=>[x.name,group(x.value),group(x.limit),x.unit,pct(x.ratio),x.status==='within'?'Within':'Exceeds']),[62,28,29,19,17,19],[1,2,4]);
 info(status(a.feasible),'Governing check: '+a.governing+' at '+pct(a.maxRatio)+'. '+(a.feasible?'The implemented check set is satisfied only under the listed assumptions.':'The model identifies a limit exceedance; revise the design or verify the input limits.'),a.feasible?accent:warn);
 subheading('Load case results',38);
 table(['Traffic class','Wheel load (kN)','Rail stress (MPa)','Rail move. (mm)','Seat force (kN)','Ballast pressure (kPa)','Formation pressure (kPa)'],a.cases.map(x=>[x.name,group(x.dynamic),group(x.stress),group(x.deflection),group(x.seat),group(x.ballast),group(x.formation)]),[36,23,23,23,23,23,23],[1,2,3,4,5,6]);
 if(a.layerStress.length){subheading('Pressure by depth',31);table(['Layer/interface','Depth below sleeper (mm)','Pressure (kPa)','Limit (kPa)'],a.layerStress.map(l=>[l.name,group(l.depth),group(l.stress),group(l.limit)]),[73,37,32,32],[1,2,3]);}
 // 9. cost
 section('08','Capital and lifecycle cost','Cost per metre is used to compare alternative track sections on a common basis. The rates and discount assumptions below are illustrative estimates unless independently supported; they exclude other project-specific costs not explicitly included. The same derived TrackForge economic model is used for all cost items; maintenance is not a physical deterioration prediction.');
 table(['Rate or economic assumption','Value'],[
 ['Rail supply',money(r.price)+' '+p.currency+'/kg'],['Sleeper supply',money(s.price)+' '+p.currency+'/sleeper'],['Fastening set',money(co.fastening)+' '+p.currency+'/set'],
 ['Ballast supply and placement',money(co.ballast)+' '+p.currency+'/m³'],['Capping',money(co.capping)+' '+p.currency+'/m³'],['Structural fill',money(co.fill)+' '+p.currency+'/m³'],...g.layers.map(l=>['Additional layer: '+l.name,money(l.unitCost)+' '+p.currency+'/m³']),
 ['Installation',money(co.installation)+' '+p.currency+'/track m'],['Annual fixed maintenance',money(co.annualMaintenance)+' '+p.currency+'/m/year'],['Additional maintenance per MGT',money(co.trafficMaintenance)+' '+p.currency+'/m per annual MGT'],['Discount rate',num(co.discount)+'%'],['Renewal year',num(co.renewalYear)+' years'],['Renewal allowance',num(co.renewalFraction*100)+'% of initial cost']],[113,61]);
 subheading('Cost breakdown',35);
 table(['Component',p.currency+'/m'],[['Rails',money(a.cost.rail)],['Sleepers',money(a.cost.sleepers)],['Fastenings',money(a.cost.fastenings)],['Ballast',money(a.cost.ballast)],['Capping',money(a.cost.capping)],['Fill and fixed layers',money(a.cost.fill)],['Installation',money(a.cost.installation)],['Total initial cost',money(a.cost.capital)],['PV maintenance',money(a.cost.maintenance)],['PV renewal',money(a.cost.renewal)],['Lifecycle present cost',money(a.cost.lifecycle)]],[115,59],[1]);
 const costParts=[['Rails',a.cost.rail],['Sleepers',a.cost.sleepers],['Fastenings',a.cost.fastenings],['Ballast',a.cost.ballast],['Capping',a.cost.capping],['Fill/layers',a.cost.fill],['Installation',a.cost.installation]] as [string,number][];
 if(a.cost.capital>0){ensure(30);const cols:RGB[]=[[40,98,77],[78,131,109],[124,171,148],[148,157,148],[192,206,184],[210,180,141],[100,115,122]];let x=LEFT;costParts.forEach((part,i)=>{const w=W*part[1]/a.cost.capital;doc.setFillColor(...cols[i]);if(w>0)doc.rect(x,y,w,7,'F');x+=w});y+=11;for(let i=0;i<costParts.length;i++){const xx=LEFT+(i%4)*43.5,yy=y+Math.floor(i/4)*6;doc.setFillColor(...cols[i]);doc.rect(xx,yy-2.4,2.7,2.7,'F');font(7.4,'normal','TFSans',muted);doc.text(costParts[i][0],xx+4,yy)}y+=13;caption('Initial cost composition for the selected track section.')}
 subheading('Worked cost calculations');
 for(const e of equations.filter(x=>x.id.startsWith('C-')))equation(e);
 // 10. options
 if(search){
  section('09','Optimisation and alternatives','The optimiser enumerates a finite grid of candidate rail, sleeper and geometric combinations. Each is assessed using the same implemented screening checks. The lowest initial or lifetime cost is selected among candidates within all implemented limits.');
  table(['Search outcome','Count or value'],[['Combinations evaluated',num(search.evaluated,0)],['Within all implemented limits',num(search.feasible,0)],['Rejected',num(search.rejected,0)],['Invalid configurations',num(search.invalid,0)],['Calculation runtime',num(search.seconds,2)+' seconds']],[115,59],[1]);
  ensure(145);subheading('Optimisation input rates',30);
  para('The same entered rates are applied to every candidate. The profile and sleeper-specific unit costs below include all tested catalogue alternatives. Rates are assumptions, not quotations or market benchmarks.',{size:9.7});
  table(['Item or economic input','Adopted rate','Costing basis'],optimisationRates(p).map(x=>[x.item,(x.unit.startsWith(p.currency+'/')?x.value.toLocaleString('en-AU',{minimumFractionDigits:2,maximumFractionDigits:8}):group(x.value))+' '+x.unit,x.basis]),[64,45,65]);
  subheading('Search ranges');
  table(['Grid parameter','Minimum (mm)','Maximum (mm)','Increment (mm)'],[['Sleeper pitch',p.search.spacingMin,p.search.spacingMax,p.search.spacingStep],['Ballast depth',p.search.ballastMin,p.search.ballastMax,p.search.ballastStep],['Capping depth',p.search.cappingMin,p.search.cappingMax,p.search.cappingStep],['Fill depth',p.search.fillMin,p.search.fillMax,p.search.fillStep]],[64,36,37,37],[1,2,3]);
  para('Rail catalogue evaluated: '+p.rails.map(r=>r.name).join('; ')+'. Sleeper catalogue evaluated: '+p.sleepers.map(s=>s.name).join('; ')+'. Candidate budget: '+num(p.search.maxCandidates,0)+'.',{size:9.5});
  if(search.bestCapital&&search.bestLifecycle){const matches=(x:typeof search.bestCapital)=>x&&Object.keys(d).every(key=>d[key as keyof typeof d]===x.design[key as keyof typeof d]);para('Selected configuration: '+(matches(search.bestCapital)&&matches(search.bestLifecycle)?'matches both lowest initial-cost and lifecycle-cost candidates.':matches(search.bestCapital)?'matches the lowest initial-cost candidate.':matches(search.bestLifecycle)?'matches the lowest lifecycle-cost candidate.':'does not match either lowest-cost candidate.')+' Individual dimensions are adopted as a combined enumerated design, not independently justified minimums.',{size:9.6});info('Lowest cost found', 'Lowest modelled initial cost: '+money(search.bestCapital.capital)+' '+p.currency+'/m. Lowest modelled lifecycle present cost: '+money(search.bestLifecycle.lifecycle)+' '+p.currency+'/m. The report describes the selected section, which need not be either optimum.')}
  if(search.shortlist.length)table(['Rail / sleeper','Pitch (mm)','Ballast (mm)','Capping (mm)','Fill (mm)','Initial /m','Life /m'],search.shortlist.map(x=>[x.design.railId+' / '+x.design.sleeperId,group(x.design.spacing),group(x.design.ballast),group(x.design.capping),group(x.design.fill),money(x.capital),money(x.lifecycle)]),[47,20,22,22,17,23,23],[1,2,3,4,5,6]);
  para(search.objectiveNote,{size:9.5,color:muted});
 }else{section('09','Alternative designs','No optimisation results were supplied for this report. The documented calculations and costs apply to the selected section only.')}
 section('10','Limitations and independent verification','The report is intended for transparent preliminary screening. It must not be used as evidence of compliance with railway authority requirements or as a construction-ready design.');
 const actions=[
 ['Engineering validation','Reproduce the published worked examples, benchmark the beam/contact and formation models, and obtain independent engineering review. OP35 is a historical reference, not a modern network specification.'],
 ['Rail and sleeper design','Check wheel/rail contact, wear, rolling contact fatigue, thermal and longitudinal forces, lateral loads, buckling, welds, fastenings, sleeper shear and realistic support conditions.'],
 ['Trackbed and geotechnics','Validate field stiffness and allowable pressures, use calibrated stress and settlement models, and check drainage, groundwater, slope stability, bearing capacity, differential movement and construction requirements.'],
 ['Traffic and lifecycle','Verify axle spectra, dynamic effects, traffic growth, deterioration and maintenance against site and fleet data. Cost rates are input assumptions, not a quotation.'],
 ['Network requirements','Check current applicable standards, interfaces, track geometry, operations, safety requirements and approval processes.']
 ];
 for(const [title,detail] of actions){subheading(title);para(detail)}
 subheading('Model-specific notes');for(const note of a.notes)para('• '+note,{size:9.5,family:'TFSans',after:2});
 subheading('References and calculation provenance',37);
 para('Doyle, N. F. (1980). Railway Track Design: A Review of Current Practice. Bureau of Transport Economics Occasional Paper 35. Selected equations: 3.32-3.33 (rail bending), 4.6 (rail seat force), 4.19 and 4.23 (sleeper bending), 5.16 (ballast overlap). The historical paper covers track above formation.',{size:10.2});
 para(OP35,{size:8.7,family:'TFSans',color:accent});para('TrackForge '+VERSION+'. Derived screening relations are identified throughout. Report math is typeset with MathJax and embedded as vector paths. The design package includes the complete calculation trace, parameter registers, editable TeX equations, optimisation input rates and project input file.',{size:9.6});
 if(used.size!==equations.length)throw Error('Some calculation equations were not printed: '+equations.filter(e=>!used.has(e.id)).map(e=>e.id).join(', '));
 const count=doc.getNumberOfPages();
 doc.setPage(mapPage);
 const short:Record<string,string>={'01':'Basis of design','01a':'Components and ground','02':'Traffic loading','03':'Support stiffness','04':'Rail response','05':'Sleeper loading','06':'Ballast and formation','06a':'Repeated-load checks','07':'Verification','08':'Capital and lifecycle cost','09':'Optimisation','10':'Limitations and references'};
 contents.forEach((item,i)=>{const col=i<6?0:1,row=i%6,xx=LEFT+col*(W/2+1),yy=mapY+row*5.2; font(8.5,'normal','TFSans',ink);doc.text(item.number+'  '+(short[item.number]||item.title),xx,yy+3);font(8.5,'bold','TFSans',accent);doc.text(String(item.page),xx+W/2-4,yy+3,{align:'right'})});

 for(let i=1;i<=count;i++){
  doc.setPage(i);
  font(8,'bold','TFSans',accent);doc.text('TRACKFORGE',LEFT,13);
  font(8,'normal','TFSans',muted);const header=pageSection[i-1]||chapter;doc.text(header.length>72?header.slice(0,69)+'...':header,RIGHT,13,{align:'right'});
  doc.setDrawColor(...line);doc.setLineWidth(.35);doc.line(LEFT,17,RIGHT,17);doc.line(LEFT,283,RIGHT,283);
  font(7.8,'normal','TFSans',muted);doc.text('Preliminary screening only  •  '+VERSION,LEFT,289);doc.text('Page '+i+' of '+count,RIGHT,289,{align:'right'});
 }
 doc.setProperties({title:p.name+' - TrackForge engineering design note',subject:'Railway structural and economic screening; typeset calculations',creator:'TrackForge '+VERSION});
 return doc;
}
export function dxfCrossSection(p:Project,a:Analysis){const d=a.configuration,s=p.sleepers.find(x=>x.id===d.sleeperId)!;let out='0\nSECTION\n2\nENTITIES\n';const line=(x:number,y:number,X:number,Y:number,layer:string)=>{out+='0\nLINE\n8\n'+layer+'\n10\n'+x+'\n20\n'+y+'\n30\n0\n11\n'+X+'\n21\n'+Y+'\n31\n0\n'};const poly=(points:number[][],layer:string)=>points.forEach((pt,i)=>line(pt[0],pt[1],points[(i+1)%points.length][0],points[(i+1)%points.length][1],layer));const top=s.length/2+p.costs.shoulder,bt=top+1.5*d.ballast,w=p.costs.formationWidth*500;poly([[-s.length/2,0],[s.length/2,0],[s.length/2,s.height],[-s.length/2,s.height]],'SLEEPER');poly([[-top,0],[top,0],[bt,-d.ballast],[-bt,-d.ballast]],'BALLAST');poly([[-w,-d.ballast],[w,-d.ballast],[w,-d.ballast-d.capping],[-w,-d.ballast-d.capping]],'CAPPING');poly([[-w,-d.ballast-d.capping],[w,-d.ballast-d.capping],[w,-d.ballast-d.capping-d.fill],[-w,-d.ballast-d.capping-d.fill]],'FILL');for(const x of [-p.gauge/2,p.gauge/2])poly([[x-75,s.height],[x+75,s.height],[x+75,s.height+15],[x+10,s.height+15],[x+10,s.height+150],[x+35,s.height+150],[x+35,s.height+172],[x-35,s.height+172],[x-35,s.height+150],[x-10,s.height+150],[x-10,s.height+15],[x-75,s.height+15]],'RAIL_SCHEMATIC');return out+'0\nENDSEC\n0\nEOF\n'}
export async function packageDesign(p:Project,a:Analysis,search?:SearchResult|null){const zip=new JSZip();zip.file('project.json',projectJSON({...p,design:a.configuration}));zip.file('calculations.json',JSON.stringify(a,null,2));zip.file('typeset-equations.json',JSON.stringify(reportEquations(p,a),null,2));zip.file('optimisation-rates.csv',optimisationRatesCSV(p));zip.file('design-report.pdf',report(p,a,search).output('arraybuffer'));zip.file('track-section.dxf',dxfCrossSection(p,a));zip.file('README.txt','DXF is schematic millimetre geometry; rails are not actual section profiles. All output is preliminary screening only. See PDF limitations. typeset-equations.json contains editable TeX formulas, parameter explanations and worked substitutions. optimisation-rates.csv records all catalogue and shared cost inputs.');if(search)zip.file('optimisation-results.csv',candidateCSV(search));const manifest={version:VERSION,generatedAt:new Date().toISOString(),schema:1,source:OP35,method:'OP35 selected analytical checks and derived screening equations',configuration:a.configuration};zip.file('manifest.json',JSON.stringify(manifest,null,2));return zip.generateAsync({type:'blob'})}
