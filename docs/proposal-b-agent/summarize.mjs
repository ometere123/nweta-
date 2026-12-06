// Prints the model's tool calls, tool results and final text from a Claude Code stream-json transcript.
import {readFileSync} from 'node:fs';
for(const l of readFileSync(process.argv[2],'utf8').split('\n')){let j;try{j=JSON.parse(l)}catch{continue}
  if(j.type==='system'&&j.subtype==='init')console.log('INIT mcp',JSON.stringify(j.mcp_servers),'model',j.model);
  if(j.type==='assistant')for(const c of j.message.content){if(c.type==='tool_use')console.log('TOOL_USE',c.name,JSON.stringify(c.input));if(c.type==='text')console.log('TEXT',c.text.slice(0,600))}
  if(j.type==='user')for(const c of j.message.content??[])if(c.type==='tool_result')console.log('RESULT',(Array.isArray(c.content)?c.content.map(x=>x.text??'').join(''):String(c.content)).slice(0,1400));
  if(j.type==='result')console.log('FINAL',j.subtype,'turns',j.num_turns)}
