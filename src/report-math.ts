/** TeX -> MathJax SVG glyphs -> native vector PDF paths.
 * No browser DOM, raster canvas, server, or external font request is needed.
 */
import {mathjax} from 'mathjax-full/js/mathjax.js';
import {TeX} from 'mathjax-full/js/input/tex.js';
import 'mathjax-full/js/input/tex/ams/AmsConfiguration.js';
import {SVG} from 'mathjax-full/js/output/svg.js';
import {liteAdaptor} from 'mathjax-full/js/adaptors/liteAdaptor.js';
import {RegisterHTMLHandler} from 'mathjax-full/js/handlers/html.js';
import type {LiteElement} from 'mathjax-full/js/adaptors/lite/Element.js';
import svgpath from 'svgpath';
import type {jsPDF} from 'jspdf';
const adaptor=liteAdaptor();
RegisterHTMLHandler(adaptor);
const mathDoc=mathjax.document('',{
 InputJax:new TeX({packages:['base','ams'],formatError:(_jax:unknown,err:Error)=>{throw err}}),
 OutputJax:new SVG({fontCache:'none'})
});
export interface VectorFormula {width:number;height:number;draw:(doc:jsPDF,x:number,y:number)=>void}
type Op={op:'m'|'l'|'c'|'h';c:number[]};
export function texVector(tex:string,maxWidth=163,sizePt=11.4):VectorFormula {
 const root=mathDoc.convert(tex,{display:true}) as LiteElement;
 const svg=adaptor.tags(root,'svg')[0];
 if(!svg)throw Error('Failed to typeset formula: '+tex);
 const [vx,vy,vw,vh]=String(adaptor.getAttribute(svg,'viewBox')).split(/[ ,]+/).map(Number);
 if(!(vw>0&&vh>0))throw Error('Invalid formula dimensions: '+tex);
 // MathJax's em is 1000 SVG units. Set actual body-matching font size.
 const scale=Math.min(sizePt*25.4/72/1000,maxWidth/vw);
 const width=vw*scale,height=vh*scale;
 const shapes:{d:string;transform:string}[]=[];
 function collect(el:LiteElement,trans:string){
  const kind=adaptor.kind(el);
  const next=trans+' '+(adaptor.getAttribute(el,'transform')||'');
  const attr=(k:string,def=0)=>Number(adaptor.getAttribute(el,k)??def);
  if(kind==='path')shapes.push({d:String(adaptor.getAttribute(el,'d')),transform:next});
  else if(kind==='rect'){const x=attr('x'),y=attr('y'),w=attr('width'),h=attr('height');shapes.push({d:'M'+x+' '+y+'h'+w+'v'+h+'h'+(-w)+'Z',transform:next});}
  else if(kind==='g'||kind==='svg'){for(const c of adaptor.childNodes(el))if(!adaptor.kind(c).startsWith('#'))collect(c as LiteElement,next)}
  else throw Error('Unsupported MathJax SVG element: '+kind);
 }
 collect(svg,'');
 if(!shapes.length)throw Error('No glyph paths generated');
 return {width,height,draw(doc,x,y){
  doc.setFillColor(25,40,48);
  for(const shape of shapes){
   const path=svgpath(shape.d).transform('translate('+x+','+y+') scale('+scale+') translate('+(-vx)+','+(-vy)+') '+shape.transform).abs().unshort().unarc();
   const ops:Op[]=[];let px=0,py=0,sx=0,sy=0;
   path.iterate(seg=>{
    const [cmd,...v]=seg as [string,...number[]];
    switch(cmd){
     case 'M':px=sx=v[0];py=sy=v[1];ops.push({op:'m',c:[px,py]});break;
     case 'L':px=v[0];py=v[1];ops.push({op:'l',c:[px,py]});break;
     case 'H':px=v[0];ops.push({op:'l',c:[px,py]});break;
     case 'V':py=v[0];ops.push({op:'l',c:[px,py]});break;
     case 'C':ops.push({op:'c',c:v});px=v[4];py=v[5];break;
     case 'Q':{
      const [cx,cy,ex,ey]=v;
      ops.push({op:'c',c:[px+2*(cx-px)/3,py+2*(cy-py)/3,ex+2*(cx-ex)/3,ey+2*(cy-ey)/3,ex,ey]});
      px=ex;py=ey;break;
     }
     case 'Z':ops.push({op:'h',c:[]});px=sx;py=sy;break;
     default:throw Error('Unsupported glyph path command '+cmd);
    }
   });
   if(path.err)throw Error(path.err);
   doc.path(ops);doc.fill();
  }
 }};
}
export {texNum,texUnit} from './report-format';
