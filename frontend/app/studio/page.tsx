import {Shell,PageIntro} from "../../components/site/Shell";
import {Studio} from "../../components/Studio";

export const metadata={title:"Studio",description:"Author a financial rule from a supported template, simulate it, and check it on X Layer mainnet."};

export default function StudioPage(){
  return <Shell>
    <PageIntro kicker="Nweta Studio" title="Turn financial rules into verifiable computation." lede="Choose a supported template, set its terms in plain amounts, and see the exact rule it becomes. Simulation runs in your browser; where the rule is registered on mainnet, you can also ask the chain. Studio does not compile arbitrary language or publish circuits."/>
    <Studio/>
  </Shell>;
}
