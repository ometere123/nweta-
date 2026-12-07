import {Shell,PageIntro} from "../../components/site/Shell";
import {LibraryBrowser} from "../../components/LibraryBrowser";

export const metadata={title:"Library",description:"The 28 Nweta financial policy circuit designs, with which are registered on X Layer mainnet."};

export default function LibraryPage(){
  return <Shell>
    <PageIntro kicker="Nweta Library" title="28 designs for financial rules." lede="Sixteen original rules, eight alternatives and four compositions, each a TAP-02 circuit of NAND gates and LATCH memory. These 28 are designs you can simulate and build on; separately, six circuits (38–43) are registered on mainnet."/>
    <LibraryBrowser/>
  </Shell>;
}
