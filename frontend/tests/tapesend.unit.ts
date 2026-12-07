import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {TAPESEND,notificationsFor,encodePublic,decodePublic,digestOf,endpointOf} from "../lib/tapesend";

const events=JSON.parse(readFileSync(new URL("../../docs/tapesend-source-events.json",import.meta.url),"utf8")).items;
const proposal=JSON.parse(readFileSync(new URL("../../docs/tapesend-proposal.json",import.meta.url),"utf8"));

test("every indexed mainnet event maps to the right notification category",()=>{
  const n=notificationsFor(events);
  assert.deepEqual(n.map(x=>x.category),["agreement","receipt","receipt","receipt","approval-required","receipt","brake","refusal","brake","receipt","agreement"]);
  assert.match(n.find(x=>x.category==="refusal")!.body,/brake is latched/);
});
test("notices carry no payee, agent or terms data",()=>{
  for(const x of notificationsFor(events)){
    assert.doesNotMatch(x.body,/0xFd69A5D0|0x3266f707|0x801c7ab0/i);
    assert.match(x.body,/not an authorization/);
  }
});
test("public payloads round-trip and are deterministic",()=>{
  const [first]=notificationsFor(events);
  const p=encodePublic(first);
  assert.ok(p.startsWith("0x54530200"));
  assert.equal(p,encodePublic(first));
  assert.deepEqual(decodePublic(p),{subject:first.subject,body:first.body});
  assert.equal(decodePublic(("0x54530201"+p.slice(10)) as `0x${string}`),null);
});
test("endpoint encoding and the proposal's digests match the module",()=>{
  assert.equal(endpointOf(TAPESEND.account),"0x00000000"+"00000000000000c4"+TAPESEND.account.slice(2).toLowerCase());
  assert.throws(()=>endpointOf("0x"+"0".repeat(40)));
  for(const s of proposal.steps){assert.equal(digestOf(s.payload),s.digest);assert.equal(s.to,endpointOf(TAPESEND.account));assert.equal(s.value,"0");}
});
