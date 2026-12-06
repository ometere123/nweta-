import {Shell,PageIntro} from "../../components/site/Shell";
import {Studio} from "../../components/Studio";

export const metadata={title:"Studio",description:"Author a financial rule from a supported template, simulate it, and check it on X Layer mainnet."};

export default function StudioPage(){
  return <Shell>
    <PageIntro kicker="Nweta Studio" title="Write a rule. See exactly what it means." lede="Choose a template, set its terms in plain amounts, and watch it become an exact rule. Simulate it here, and where the rule is registered on mainnet, ask the chain directly."/>
    <Studio/>
  </Shell>;
}
