import {notFound} from "next/navigation";
import {Experience} from "../../components/Experience";
import {Landing} from "../../components/Landing";
import {validRoute} from "../../lib/routes";
export default async function Page({params}:{params:Promise<{path?:string[]}>}){const {path=[]}=await params;const route="/"+path.join("/");if(!validRoute(route))notFound();if(route==="/")return <Landing/>;return <Experience route={route}/>}
