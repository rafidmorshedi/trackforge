#!/usr/bin/env node
import {readFile,writeFile} from 'node:fs/promises';
import {invokeTool,toolDefinitions,version} from './engine.mjs';
const [tool,source,destination]=process.argv.slice(2);
try{
 if(!tool||tool==='--help'){console.log('TrackForge '+version+'\nnode cli.mjs <tool> [request.json|-] [output.pdf]\n'+toolDefinitions.map(t=>t.name+' — '+t.description).join('\n')+'\ngenerate_design_report — writes PDF to output.pdf (default: design-report.pdf)');}
 else{
  let input={};if(source==='-'){const chunks=[];for await(const chunk of process.stdin)chunks.push(chunk);input=JSON.parse(Buffer.concat(chunks).toString('utf8'))}else if(source)input=JSON.parse(await readFile(source,'utf8'));
  if(tool==='generate_design_report'){const {generateDesignReport}=await import('./report.mjs');const file=destination??'design-report.pdf';await writeFile(file,new Uint8Array(generateDesignReport(input)));console.log(JSON.stringify({file,version}));}
  else console.log(JSON.stringify(invokeTool(tool,input),null,2));
 }
}catch(e){console.error('TrackForge: '+(e instanceof Error?e.message:String(e)));process.exitCode=1;}
