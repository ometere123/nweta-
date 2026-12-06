import Link from "next/link";
import {Shell,PageIntro} from "../../../components/site/Shell";
import {AgentAccept} from "../../../components/AgentAccept";

export const metadata={title:"Accept an agent agreement",description:"Inspect an agent agreement's exact terms and accept them with the agent's own signer."};

export default function AcceptPage(){
  return <Shell>
    <p><Link href="/agents">← Nweta Agents</Link></p>
    <PageIntro kicker="Nweta Agents · Acceptance" title="Read the terms, then accept them." lede="An agent has no authority until its own signer accepts the exact terms the owner deployed. Creating an agent profile grants nothing; acceptance of this specific agreement does."/>
    <AgentAccept/>
  </Shell>;
}
