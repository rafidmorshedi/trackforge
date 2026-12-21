import {invokeTool} from './agent-api';
self.onmessage=(event:MessageEvent<{name:string;args:unknown}>)=>{
 try{self.postMessage({ok:true,data:invokeTool(event.data.name,event.data.args)})}
 catch(error){self.postMessage({ok:false,error:error instanceof Error?error.message:String(error)})}
};
