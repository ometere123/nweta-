// Local HTTP seller for the fork rehearsal. The in-memory store is test-only.
import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {once} from 'node:events';
import {receiptSeller, verifiedPurchase} from './x402.mjs';

export async function forkSeller({rpc,account,actor,recipient}){
  const resource='https://seller.example/report';
  const token=randomBytes(24).toString('hex');
  const quotes=new Map(),uses=new Map(),bindings=new Map();
  const store={
    issue:(id,quote)=>quotes.set(id,quote),
    get:id=>quotes.get(id),
    bind(id,tx){
      if((uses.has(tx)&&uses.get(tx)!==id)||(bindings.has(id)&&bindings.get(id)!==tx))return false;
      uses.set(tx,id);
      bindings.set(id,tx);
      return true;
    },
  };
  const seller=receiptSeller({resource,account,actor,recipient,price:'0.20',store,pin:()=>rpc.pin(),
    authorize:request=>request.headers.get('Authorization')==='Bearer '+token,
    verify:verifiedPurchase(rpc,{confirmations:1}),serve:()=>JSON.stringify({report:'Fork settlement verified'}),
  });
  const server=createServer(async(request,response)=>{
    try{
      if(request.url!=='/report'){response.writeHead(404).end();return;}
      const result=await seller(new Request(resource,{method:request.method,headers:request.headers}));
      response.writeHead(result.status,Object.fromEntries(result.headers)).end(await result.text());
    }catch{
      response.writeHead(500).end();
    }
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  return {resource,allowedResources:[resource],maxAmount:'0.20',recipient,
    fetcher:(url,options)=>{
      if(url!==resource)throw Error('Wrong rehearsal seller');
      const headers=new Headers(options.headers);
      headers.set('Authorization','Bearer '+token);
      return fetch('http://127.0.0.1:'+server.address().port+'/report',{...options,headers});
    },
    close:()=>new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve())),
  };
}
