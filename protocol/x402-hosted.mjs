import {receiptSeller,verifiedPurchase} from './x402.mjs';
import {TapeRpc} from './rpc.mjs';

export function postgresPurchases({url,key,fetcher=fetch}){
  const endpoint=new URL('/rest/v1/',url);
  if(endpoint.protocol!=='https:'||!key)throw Error('Configure a private Supabase service connection');
  const headers={apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'};
  async function request(path,body){
    const response=await fetcher(new URL(path,endpoint),{headers,method:body?'POST':'GET',
      body:body&&JSON.stringify(body),redirect:'manual',signal:AbortSignal.timeout(8000)});
    // Workers reject redirect:'error'; with 'manual' any redirect is a non-2xx response and is refused here.
    if(!response.ok||response.status>=300)throw Error('Purchase storage unavailable');
    return response.status===201||response.status===204?undefined:response.json();
  }
  return {
    issue(challenge,quote){
      return request('x402_purchases',{challenge,resource:quote.url,account:quote.account.toLowerCase(),
        actor:quote.actor.toLowerCase(),recipient:quote.recipient.toLowerCase(),amount:quote.amount,
        quote_block:BigInt(quote.block).toString(),pay_until:new Date(quote.expires).toISOString(),
        expires_at:new Date(quote.claimUntil).toISOString()});
    },
    async get(challenge){
      const query=new URLSearchParams({challenge:'eq.'+challenge,select:'resource,account,actor,recipient,amount,quote_block,pay_until,expires_at,transaction_hash',limit:'1'});
      const [row]=await request('x402_purchases?'+query);
      if(!row)return undefined;
      return {url:row.resource,account:row.account,actor:row.actor,recipient:row.recipient,amount:String(row.amount),
        block:String(row.quote_block),expires:Date.parse(row.pay_until??row.expires_at),
        claimUntil:Date.parse(row.expires_at),transaction:row.transaction_hash};
    },
    async bind(challenge,transaction){
      return await request('rpc/bind_x402_purchase',{p_challenge:challenge,p_transaction:transaction})===true;
    },
  };
}

async function digest(value){
  return new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
}

export function createHostedSeller(env,{fetcher=fetch,rpc=new TapeRpc(env.XLAYER_RPC_URL),verifyAttribution}={}){
  const token=env.X402_BUYER_TOKEN;
  const confirmations=Number(env.X402_CONFIRMATIONS??'12');
  const resource=new URL(env.X402_RESOURCE_URL);
  if(resource.pathname!=='/v1/x402/report'||resource.search||!/^[a-f0-9]{64}$/.test(token)||
     !Number.isSafeInteger(confirmations)||confirmations<1||typeof verifyAttribution!=='function')throw Error('Invalid scoped seller configuration');
  const expected=digest(token);
  const store=postgresPurchases({url:env.SUPABASE_URL,key:env.SUPABASE_SERVICE_ROLE_KEY,fetcher});
  return receiptSeller({resource:resource.href,account:env.X402_ACCOUNT,actor:env.X402_ACTOR,recipient:env.X402_RECIPIENT,
    price:env.X402_PRICE,store,pin:()=>rpc.pin(),verify:verifiedPurchase(rpc,{confirmations,requireFinalized:true}),
    verifyAttribution,claimGraceMs:24*60*60*1000,
    async authorize(request){
      const supplied=request.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
      if(!supplied)return false;
      const [actual,reference]=await Promise.all([digest(supplied),expected]);
      let difference=0;
      for(let i=0;i<reference.length;i++)difference|=reference[i]^actual[i];
      return difference===0;
    },
    serve:()=>JSON.stringify({network:'eip155:196',report:'Nweta protected settlement verification',evidence:'The seller verified exact native USDC settlement and independently replayed all four policy decisions.'}),
  });
}
