import type {Metadata,Viewport} from "next";
import {Newsreader,Atkinson_Hyperlegible_Next} from "next/font/google";
import "./globals.css";
import {AuthRoot} from "../components/wallet/Wallets";

// Both families are SIL Open Font License. next/font self-hosts them at build time.
const display=Newsreader({subsets:["latin"],weight:["400","500"],style:["normal","italic"],variable:"--font-display",display:"swap"});
const text=Atkinson_Hyperlegible_Next({subsets:["latin"],weight:["400","600","700"],variable:"--font-text",display:"swap",adjustFontFallback:false});

export const metadata:Metadata={
  title:{default:"Nweta — Money on your terms",template:"%s · Nweta"},
  description:"Programmable financial agreements for people, AI agents and developers. Set the terms once; X Layer enforces them on every payment.",
  manifest:"/manifest.webmanifest",
  metadataBase:new URL("https://nweta.vercel.app"),
  openGraph:{title:"Nweta — Money on your terms",description:"Programmable financial agreements for people, AI agents and developers.",siteName:"Nweta"},
};
export const viewport:Viewport={width:"device-width",initialScale:1,themeColor:"#682B35"};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en" className={`${display.variable} ${text.variable}`} data-scroll-behavior="smooth"><body><a className="skip" href="#main">Skip to content</a><AuthRoot>{children}</AuthRoot></body></html>}
