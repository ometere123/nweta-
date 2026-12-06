"use client";
// Authentication-aware header actions. The single Privy session from AuthRoot is the only
// source of truth: loading shows a neutral placeholder, never a signed-out flash.
import Link from "next/link";
import {usePathname,useRouter} from "next/navigation";
import {useEffect,useRef,useState} from "react";
import {useSigners} from "../wallet/Wallets";

const initial=(email?:string)=>(email?.trim()[0]||"N").toUpperCase();
export const loginHref=(path:string)=>path&&path!=="/"&&!path.startsWith("/login")&&!path.startsWith("/signup")?"/login?next="+encodeURIComponent(path):"/login";

export function AuthActions({variant}:{variant:"public"|"workspace"}){
  const {ready,authenticated,authAvailable,email,logout}=useSigners();
  const path=usePathname()||"/";
  if(!ready)return <span className="auth-pending" aria-hidden="true"/>;
  if(!authenticated)return <>{authAvailable&&<Link className="quiet" href={loginHref(path)}>Sign in</Link>}
    {variant==="public"&&<Link className="button" href={authAvailable?"/signup":"/app"}>{authAvailable?"Get started":"Open Nweta"}</Link>}</>;
  return <>{variant==="public"&&<Link className="button" href="/app">Open Nweta</Link>}<AccountMenu email={email} logout={logout}/></>;
}

function AccountMenu({email,logout}:{email?:string;logout?:()=>Promise<void>}){
  const [open,setOpen]=useState(false);
  const box=useRef<HTMLDivElement>(null);
  const router=useRouter();
  useEffect(()=>{if(!open)return;
    const away=(e:MouseEvent)=>{if(!box.current?.contains(e.target as Node))setOpen(false);};
    const esc=(e:KeyboardEvent)=>{if(e.key==="Escape")setOpen(false);};
    document.addEventListener("mousedown",away);document.addEventListener("keydown",esc);
    return ()=>{document.removeEventListener("mousedown",away);document.removeEventListener("keydown",esc);};},[open]);
  const go=(href:string)=>{setOpen(false);router.push(href);};
  return <div className="account-menu" ref={box}>
    <button type="button" className="avatar" aria-haspopup="menu" aria-expanded={open} aria-label={"Account menu"+(email?" for "+email:"")}
      onClick={()=>setOpen(o=>!o)}><span aria-hidden="true">{initial(email)}</span></button>
    {open&&<div className="account-pop" role="menu">
      {email&&<p className="account-id">{email}</p>}
      <button type="button" role="menuitem" onClick={()=>go("/app/me")}>Profile</button>
      <button type="button" role="menuitem" onClick={()=>go("/app/me/security")}>Wallets</button>
      <button type="button" role="menuitem" onClick={()=>go("/app/me/language")}>Preferences</button>
      <button type="button" role="menuitem" onClick={()=>{setOpen(false);void logout?.().then(()=>router.push("/"));}}>Sign out</button>
    </div>}
  </div>;
}

export function MenuFoot({close}:{close:()=>void}){
  const {ready,authenticated,authAvailable,logout}=useSigners();
  const path=usePathname()||"/";
  if(!ready)return <div className="menu-foot"/>;
  if(authenticated)return <div className="menu-foot"><Link className="button" href="/app" onClick={close}>Open Nweta</Link>
    <Link className="secondary-link" href="/app/me/security" onClick={close}>Wallets</Link>
    <button type="button" className="secondary" onClick={()=>{close();void logout?.();}}>Sign out</button></div>;
  return <div className="menu-foot"><Link className="button" href={authAvailable?"/signup":"/app"} onClick={close}>{authAvailable?"Get started":"Open Nweta"}</Link>
    {authAvailable&&<Link className="secondary-link" href={loginHref(path)} onClick={close}>Sign in</Link>}</div>;
}
