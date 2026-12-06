"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {useEffect,useRef,useState} from "react";

type Item={href:string;label:string;note?:string};
const groups:{title:string;items:Item[]}[]=[
  {title:"For people",items:[{href:"/pay",label:"Pay",note:"Send, receive and set your own limits"},{href:"/agreements",label:"Agreements",note:"Fixed-term terms you can read"},{href:"/accessibility",label:"Accessibility",note:"Voice, large text, spoken review"}]},
  {title:"For agents",items:[{href:"/agents",label:"Agents",note:"Scoped spending authority"},{href:"/studio",label:"Studio",note:"Author and simulate a policy"},{href:"/demo",label:"Try a scenario",note:"No wallet needed"}]},
  {title:"For developers",items:[{href:"/developers",label:"Developers",note:"API, SDK, CLI and MCP"},{href:"/library",label:"Library",note:"28 circuit designs"},{href:"/protocol",label:"Protocol",note:"How decisions are enforced"}]},
];
const desktop:Item[]=[{href:"/pay",label:"People"},{href:"/agents",label:"Agents"},{href:"/developers",label:"Developers"},{href:"/proof",label:"Proof"}];
const workspace:Item[]=[{href:"/app",label:"Home"},{href:"/app/send",label:"Pay"},{href:"/app/agreements",label:"Agreements"},{href:"/app/activity",label:"Activity"},{href:"/app/me",label:"You"}];

export function SiteHeader({variant="public"}:{variant?:"public"|"workspace"}){
  const path=usePathname()||"/";
  const dialog=useRef<HTMLDialogElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const [open,setOpen]=useState(false);
  useEffect(()=>{document.documentElement.style.overflow=open?"hidden":"";return()=>{document.documentElement.style.overflow=""}},[open]);
  const current=(href:string)=>path===href||(href!=="/app"&&href!=="/"&&path.startsWith(href+"/"))?"page":undefined;
  const close=()=>dialog.current?.close();
  const links=variant==="workspace"?workspace:desktop;
  return <header className={"site-header"+(variant==="workspace"?" is-workspace":"")}>
    <div className="site-header-inner">
      <Link className="wordmark" href={variant==="workspace"?"/app":"/"} aria-label={variant==="workspace"?"Nweta workspace home":"Nweta home"}>Nweta</Link>
      <nav className="site-nav" aria-label={variant==="workspace"?"Workspace":"Primary"}>
        {links.map(i=><Link key={i.href} href={i.href} aria-current={current(i.href)}>{i.label}</Link>)}
      </nav>
      <div className="site-actions">
        {variant==="public"?<><Link className="quiet" href="/login">Sign in</Link><Link className="button" href="/app">Open Nweta</Link></>:<Link className="quiet" href="/">About Nweta</Link>}
        <button ref={trigger} type="button" className="secondary menu-trigger" aria-haspopup="dialog" aria-expanded={open} onClick={()=>{dialog.current?.showModal();setOpen(true)}}>Menu</button>
      </div>
    </div>
    <dialog ref={dialog} className="menu-sheet" aria-label="Site menu" onClose={()=>{setOpen(false);trigger.current?.focus()}} onClick={e=>{if(e.target===dialog.current)close()}}>
      <div className="menu-head"><span className="wordmark" aria-hidden>Nweta</span><button type="button" className="secondary" autoFocus onClick={close}>Close</button></div>
      {variant==="workspace"&&<nav aria-label="Workspace menu"><h2 className="menu-title">Your workspace</h2>{workspace.map(i=><Link className="menu-link" key={i.href} href={i.href} aria-current={current(i.href)} onClick={close}>{i.label}</Link>)}</nav>}
      {groups.map(g=><nav key={g.title} aria-label={g.title}><h2 className="menu-title">{g.title}</h2>{g.items.map(i=><Link className="menu-link" key={i.href} href={i.href} aria-current={current(i.href)} onClick={close}>{i.label}{i.note&&<small>{i.note}</small>}</Link>)}</nav>)}
      <div className="menu-foot"><Link className="button" href="/app" onClick={close}>Open Nweta</Link><Link className="secondary-link" href="/login" onClick={close}>Sign in</Link></div>
    </dialog>
  </header>;
}
