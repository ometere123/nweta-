import Link from "next/link";
import {SharedAgreement} from "../../components/SharedAgreement";
import {WalletProvider} from "../../components/wallet/Wallets";
import {Shell,PageIntro} from "../../components/site/Shell";

export const metadata={title:"Agreements",description:"Fixed-term financial agreements between a person and an agent, in terms anyone can read."};

export default function AgreementPage(){
  return <Shell width="reading">
    <PageIntro kicker="Nweta Agreements" title="Human and agent agreement." lede="A fixed-term agreement says who may spend, on what, how much and until when, and what stops everything. Prepare one now; it becomes binding once deployed and accepted.">
      <div className="cta"><Link className="button" href="/app/agreements">Prepare an agreement</Link><Link className="button secondary" href="/demo">See one decide</Link></div>
    </PageIntro>
    <WalletProvider><SharedAgreement/></WalletProvider>
  </Shell>;
}
