import type {Metadata,Viewport} from "next";
import "./globals.css";
export const metadata:Metadata={title:"Nweta — Money on your terms",description:"Accessible payments and user-controlled financial safeguards.",manifest:"/manifest.webmanifest"};
export const viewport:Viewport={width:"device-width",initialScale:1,themeColor:"#682B35"};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en" data-scroll-behavior="smooth"><body><a className="skip" href="#main">Skip to content</a>{children}</body></html>}
