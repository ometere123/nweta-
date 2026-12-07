import Link from "next/link";
import {SharedAgreement} from "../../components/SharedAgreement";
import {WalletProvider} from "../../components/wallet/Wallets";
import {Shell,PageIntro} from "../../components/site/Shell";

export const metadata={title:"Agreements",description:"Fixed-term financial agreements between a person and an agent, in terms anyone can read."};

export default function AgreementPage(){
  return <Shell width="reading">
    <PageIntro kicker="Nweta Agreements" title="Every spending authority starts with an agreement." lede="An agreement names the owner, the agent and the approver, fixes the recipient and task, sets the financial limits and the validity period, and says when a human must approve. Prepare one in your workspace and test it against the live circuit.">
      <div className="cta"><Link className="button" href="/app/agreements">Prepare an agreement</Link><Link className="button secondary" href="/demo">See one decide</Link></div>
    </PageIntro>
    <WalletProvider><SharedAgreement/></WalletProvider>
  </Shell>;
}
