// A stdio MCP server exposing only local computation. No signing, broadcasting, or secrets.
import {createInterface} from 'node:readline';
import {originals,alternatives,simulate,reference} from './catalog.mjs';
import {pack,unpack} from './netlist.mjs';
const catalog=[...originals(),...alternatives()];
const tools=[
 {name:'list_policies',description:'List local Nweta circuit definitions (not deployed addresses)',inputSchema:{type:'object',properties:{},additionalProperties:false}},
 {name:'simulate_policy',description:'Simulate one local reviewed primitive. Not payment authorization.',inputSchema:{type:'object',properties:{id:{type:'string'},values:{type:'object'},state:{type:'string'}},required:['id','values'],additionalProperties:false}}
];
function run(name,args){
 if(name==='list_policies')return catalog.map(({id,name,fields,nState,gateCount})=>({id,name,fields,nState,gateCount,status:'local candidate'}));
 if(name==='simulate_policy'){const c=catalog.find(x=>x.id===args.id);if(!c)throw Error('Unknown circuit');const state=args.state??pack(Array(c.nState).fill(0));const r=simulate(c,args.values,state);return {...r,source:'local simulation only'};}
 throw Error('Unknown tool');
}
const input=createInterface({input:process.stdin,crlfDelay:Infinity});
for await(const line of input){
 let req;try{
  if(line.length>100000)throw Error('Request too large');req=JSON.parse(line);if(req.jsonrpc!=='2.0')throw Error('Invalid JSON-RPC');if(req.id===undefined)continue;
  let result;
  switch(req.method){
   case 'initialize':result={protocolVersion:'2024-11-05',capabilities:{tools:{}},serverInfo:{name:'nweta-mcp',version:'0.1.0'}};break;
   case 'ping':result={};break;
   case 'tools/list':result={tools};break;
   case 'tools/call':try{result={content:[{type:'text',text:JSON.stringify(run(req.params.name,req.params.arguments??{}))}]};}catch(e){result={isError:true,content:[{type:'text',text:e.message}]};}break;
   default:process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:req.id,error:{code:-32601,message:'Method not found'}})+'\n');continue;
  }
  process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:req.id,result})+'\n');
 }catch(e){process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:req?.id??null,error:{code:-32600,message:e.message}})+'\n');}
}
