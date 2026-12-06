import {SiteHeader} from "./SiteHeader";
import {SiteFooter} from "./SiteFooter";

export function Shell({children,width="page"}:{children:React.ReactNode;width?:"page"|"reading"|"workspace"}){
  return <><SiteHeader/><main id="main" className={width}>{children}</main><SiteFooter/></>;
}
export function PageIntro({kicker,title,lede,children}:{kicker:string;title:string;lede:string;children?:React.ReactNode}){
  return <header className="page-intro"><p className="kicker">{kicker}</p><h1>{title}</h1><p className="lede">{lede}</p>{children}</header>;
}
