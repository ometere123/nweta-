import Link from "next/link";
import {Shell,PageIntro} from "../../../components/site/Shell";
import {AgentConnect} from "../../../components/AgentConnect";

export const metadata={title:"Connect your agent",description:"Give an AI agent a dedicated signer, accept a fixed-term agreement and connect Claude Code, Claude Desktop, Cursor, OpenAI Agents SDK, LangGraph or your own code."};

export default function ConnectPage(){
  return <Shell>
    <p><Link href="/agents">← Nweta Agents</Link></p>
    <PageIntro kicker="Nweta Agents · Connect" title="Connect your agent without handing it your keys." lede="A dedicated signer, an agreement it accepts, and a local session you unlock. The agent can ask to pay; the agreement and your session decide."/>
    <AgentConnect/>
  </Shell>;
}
