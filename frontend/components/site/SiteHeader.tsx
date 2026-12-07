"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {useEffect,useRef,useState} from "react";
import {AuthActions,MenuFoot} from "./AccountMenu";

type Item={href:string;label:string;note?:string};
const groups:{title:string;items:Item[]}[]=[
  {title:"For people",items:[{href:"/pay",label:"Pay",note:"Voice and touch payment instructions"},{href:"/agreements",label:"Agreements",note:"Create, fund and manage on X Layer"},{href:"/accessibility",label:"Accessibility",note:"Voice, large text, spoken review"}]},
  {title:"For agents",items:[{href:"/agents",label:"Agents",note:"Scoped spending authority"},{href:"/studio",label:"Studio",note:"Author and simulate a policy"},{href:"/demo",label:"Try a scenario",note:"No wallet needed"}]},
  {title:"Evidence",items:[{href:"/proof",label:"Proof",note:"Every decision, replayable"},{href:"/circuits",label:"Live circuits",note:"Evaluate the six registered circuits"},{href:"/judge",label:"Judge evidence",note:"The mainnet demonstration in order"}]},
  {title:"For developers",items:[{href:"/developers",label:"Developers",note:"API, SDK, CLI and MCP"},{href:"/library",label:"Library",note:"28 designs, 6 registered circuits"},{href:"/protocol",label:"Protocol",note:"How decisions are enforced"}]},
];
const icons:Record<string,string>={Home:"M4 11l8-7 8 7v9h-5v-6H9v6H4z",Pay:"M4 12h13M12 6l6 6-6 6",Agreements:"M6 3h9l4 4v14H6zM9 11h7M9 15h7",Activity:"M3 12h4l3-7 4 14 3-7h4",You:"M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4 15-4 16 0"};
function Icon({name}:{name:string}){return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={icons[name]}/></svg>}
const desktop:Item[]=[{href:"/protocol",label:"Product"},{href:"/pay",label:"People"},{href:"/agents",label:"Agents"},{href:"/developers",label:"Developers"},{href:"/proof",label:"Proof"}];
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
      <Link className="wordmark" href={variant==="workspace"?"/app":"/"} aria-label={variant==="workspace"?"Nweta workspace home":"Nweta home"}><img className="brand-mark" src="/logo.svg" alt="" width="34" height="34"/>Nweta</Link>
      <nav className="site-nav" aria-label={variant==="workspace"?"Workspace":"Primary"}>
        {links.map(i=><Link key={i.href} href={i.href} aria-current={current(i.href)}>{i.label}</Link>)}
      </nav>
      <div className="site-actions">
        {variant==="workspace"&&<Link className="quiet" href="/">About Nweta</Link>}<AuthActions variant={variant}/>
        <button ref={trigger} type="button" className="secondary menu-trigger" aria-haspopup="dialog" aria-expanded={open} onClick={()=>{dialog.current?.showModal();setOpen(true)}}>Menu</button>
      </div>
    </div>
    {variant==="workspace"&&<nav className="bottom-nav" aria-label="Workspace shortcuts">{workspace.map(i=><Link key={i.href} href={i.href} aria-current={current(i.href)}><Icon name={i.label}/>{i.label}</Link>)}</nav>}
    <dialog ref={dialog} className="menu-sheet" aria-label="Site menu" onClose={()=>{setOpen(false);trigger.current?.focus()}} onClick={e=>{if(e.target===dialog.current)close()}}>
      <div className="menu-head"><span className="wordmark" aria-hidden>Nweta</span><button type="button" className="secondary" autoFocus onClick={close}>Close</button></div>
      {variant==="workspace"&&<nav aria-label="Workspace menu"><h2 className="menu-title">Your workspace</h2>{workspace.map(i=><Link className="menu-link" key={i.href} href={i.href} aria-current={current(i.href)} onClick={close}>{i.label}</Link>)}</nav>}
      {groups.map(g=><nav key={g.title} aria-label={g.title}><h2 className="menu-title">{g.title}</h2>{g.items.map(i=><Link className="menu-link" key={i.href} href={i.href} aria-current={current(i.href)} onClick={close}>{i.label}{i.note&&<small>{i.note}</small>}</Link>)}</nav>)}
      <MenuFoot close={close}/>
    </dialog>
  </header>;
}
