import {optimise} from './optimizer';
import type {Project} from './model';
self.onmessage=(event:MessageEvent<Project>)=>{try{const result=optimise(event.data,(done,total)=>self.postMessage({type:'progress',done,total}));self.postMessage({type:'complete',result});}catch(error){self.postMessage({type:'error',error:error instanceof Error?error.message:String(error)})}};
