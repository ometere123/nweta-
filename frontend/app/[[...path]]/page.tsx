import {notFound} from "next/navigation";
import {Experience} from "../../components/Experience";
import {validRoute} from "../../lib/routes";
export default async function Page({params}:{params:Promise<{path?:string[]}>}){const {path=[]}=await params;const route="/"+path.join("/");if(!validRoute(route))notFound();return <Experience route={route}/>}
