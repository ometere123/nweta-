import Link from "next/link";
import {notFound} from "next/navigation";
import {Shell,PageIntro} from "../../../components/site/Shell";
import {Status} from "../../../components/site/Status";
import {CircuitDetail} from "../../../components/CircuitDetail";
import library from "../../../lib/library.json";
import {agreementPolicies,alternativeOf,kindOf,plain,registered,statusLabel,successor} from "../../../lib/designs";

type D={id:string;name:string;inputs?:string[];nIn?:number;nOut?:number;nState?:number;gates?:number;children?:string[]};
const all:D[]=[...library.primitives,...library.alternatives,...library.compositions];
export const dynamicParams=false;
export function generateStaticParams(){return all.map(d=>({id:d.id}))}
export async function generateMetadata({params}:{params:Promise<{id:string}>}){const {id}=await params;const d=all.find(x=>x.id===id);return {title:d?`${d.id} ${d.name}`:"Library",description:plain[id]}}

export default async function DesignPage({params}:{params:Promise<{id:string}>}){
  const {id}=await params;const d=all.find(x=>x.id===id);if(!d)notFound();
  const original=alternativeOf[id];const alternatives=Object.entries(alternativeOf).filter(([,o])=>o===id).map(([a])=>a);
  const compare=[id,...(original?[original]:alternatives)].map(x=>all.find(y=>y.id===x)!).filter(x=>x.gates!==undefined);
  return <Shell>
    <p><Link href="/library">← All 28 designs</Link></p>
    <PageIntro kicker={`${d.id} · ${statusLabel(id)}`} title={d.name} lede={plain[id]}/>
    <p>{registered[id]?<Status kind="live">{registered[id].note}</Status>:successor[id]?<Status kind="live">{successor[id]}</Status>:<Status kind="simulation">{kindOf(id)==="composition"?"Composition of reviewed designs through native REF; not registered.":"Reviewed design you can simulate and register; not registered on mainnet."}</Status>}</p>
    <CircuitDetail id={id}/>
    {compare.length>1&&<section className="band" style={{paddingInline:0}} aria-labelledby="cmp-h"><h2 id="cmp-h">Compare with {original?"the original":"its alternatives"}</h2>
      <div className="table-wrap"><table className="evidence-table"><thead><tr><th scope="col">Design</th><th scope="col">Rule</th><th scope="col">Gates</th><th scope="col">Inputs</th><th scope="col">LATCH</th></tr></thead>
        <tbody>{compare.map(x=><tr key={x.id}><td><Link href={`/library/${x.id}`}>{x.id}</Link></td><td>{plain[x.id]}</td><td className="num">{x.gates}</td><td className="num">{x.nIn}</td><td className="num">{x.nState}</td></tr>)}</tbody></table></div></section>}
    <section className="band" style={{paddingInline:0}} aria-labelledby="use-h"><h2 id="use-h">Use it</h2>
      {agreementPolicies.has(id)?<p>This rule is part of the agreement the d8 account enforces. <Link href="/app/agreements">Draft an agreement</Link> with these terms, or check it in <Link href="/studio">Studio</Link>.</p>:<p>This design isn’t bound into the frozen d8 agreement account. You can simulate it, export it, and register it yourself as a TAP-02 circuit; an existing agreement won’t start enforcing it.</p>}
      <pre tabIndex={0}><code>{`npx @nweta/cli simulate ${id} '{…}'   # once @nweta/cli is published\nnode protocol/cli.mjs compile ${id}   # from this repository`}</code></pre>
    </section>
  </Shell>;
}
