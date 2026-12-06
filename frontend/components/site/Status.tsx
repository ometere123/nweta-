export type StatusKind="live"|"simulation"|"fork"|"draft"|"not-deployed"|"sign-in"|"allowed"|"refused";
const labels:Record<StatusKind,string>={live:"Live on mainnet",simulation:"Simulation",fork:"Fork-tested",draft:"Draft","not-deployed":"Not deployed","sign-in":"Requires sign-in",allowed:"Allowed",refused:"Refused"};
export function Status({kind,children}:{kind:StatusKind;children?:React.ReactNode}){return <span className={"status status-"+kind}>{children??labels[kind]}</span>}
