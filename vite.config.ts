import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const assets=new Set(['engine.mjs','report.mjs','tools.json','project.schema.json','example-project.json','example-request.json','manifest.json','trackforge-agent-kit.zip']);
export default defineConfig({base:'./',plugins:[react(),{name:'trackforge-dev-agent-assets',configureServer(server){server.middlewares.use((req,res,next)=>{
 const match=req.url?.split('?')[0].match(/^\/agent\/([^/]+)$/);
 if(!match||!assets.has(match[1]))return next();
 const name=match[1];
 void readFile(resolve('dist/agent',name)).then(data=>{res.setHeader('Content-Type',name.endsWith('.json')?'application/json':name.endsWith('.mjs')?'text/javascript':'application/zip');res.end(data)}).catch(()=>next());
})}}],build:{target:'es2022'}});
