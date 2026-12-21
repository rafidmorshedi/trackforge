import {toolDefinitions} from './agent-api';
type BrowserModelContext={registerTool:(definition:{name:string;description:string;inputSchema:object;annotations:{readOnlyHint:boolean};execute:(args:unknown)=>Promise<unknown>},options?:{signal?:AbortSignal})=>void|Promise<void>};
function execute(name:string,args:unknown):Promise<unknown>{
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./agent.worker.ts',import.meta.url),{type:'module'});
  worker.onmessage=e=>{worker.terminate();if(e.data.ok)resolve(JSON.parse(JSON.stringify(e.data.data)));else reject(Error(e.data.error))};
  worker.onerror=e=>{worker.terminate();reject(Error(e.message||'Agent calculation failed'))};
  worker.postMessage({name,args});
 });
}
export function registerBrowserTools(){
 const context=(document as Document&{modelContext?:BrowserModelContext}).modelContext;
 if(typeof context?.registerTool!=='function')return;
 const lifecycle=new AbortController();
 window.addEventListener('pagehide',()=>lifecycle.abort(),{once:true});
 for(const tool of toolDefinitions){
  try{void Promise.resolve(context.registerTool({...tool,annotations:{readOnlyHint:true},execute:args=>execute(tool.name,args)},{signal:lifecycle.signal})).catch(e=>console.warn('TrackForge browser tool registration unavailable:',tool.name,e))}
  catch(e){console.warn('TrackForge browser tool registration unavailable:',tool.name,e)}
 }
}
