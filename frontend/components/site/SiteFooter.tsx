import Link from "next/link";

const repo="https://github.com/ometere123/nweta-";
export function SiteFooter(){
  return <footer className="site-footer">
    <div className="footer-inner">
      <div className="footer-brand"><Link className="wordmark" href="/"><img className="brand-mark" src="/logo.svg" alt="" width="34" height="34"/>Nweta</Link><p>Money on your terms.</p><p className="muted">Programmable financial agreements for people, agents and developers, enforced on X Layer.</p></div>
      <nav aria-label="Product"><h2>Product</h2><Link href="/pay">Pay</Link><Link href="/agents">Agents</Link><Link href="/agreements">Agreements</Link><Link href="/studio">Studio</Link><Link href="/demo">Try a scenario</Link></nav>
      <nav aria-label="Evidence"><h2>Evidence</h2><Link href="/proof">Proof</Link><Link href="/circuits">Live circuits</Link><Link href="/library">Library</Link><Link href="/judge">Judge entry</Link><a href="https://43-2-272.tapekit.org/proof">Published lab (TapeKit)</a></nav>
      <nav aria-label="Build"><h2>Build</h2><Link href="/developers">Developers</Link><Link href="/protocol">Protocol</Link><a href={repo}>Source on GitHub</a><a href="/protocol/index.html">Policy lab</a></nav>
      <nav aria-label="Trust"><h2>Trust</h2><Link href="/accessibility">Accessibility</Link><Link href="/safety">Safety</Link><Link href="/privacy">Privacy</Link><Link href="/fees">Fees</Link></nav>
    </div>
    <p className="footer-note">Pre-release. Six policy circuits are registered on X Layer mainnet. One controlled demonstration agreement settled 0.22 USDC; its agent authority is revoked and it is not closed. Agreements, funding and signed payments are live on X Layer; the quick-pay workspace and the hosted x402 seller are not. Not independently audited. All illustrations are original to Nweta.</p>
  </footer>;
}
