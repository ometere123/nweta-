// The registered d8 agreement root (circuit 43), drawn from docs/modular-shared.json.
// Eight direct REFs in order: 39, 40 ×4, 42 ×2, 38. Wrapper 41 sits outside the root's closure.
const refs:[string,string,string][]=[["39","Brake","1 LATCH · 9 NAND"],["40","Sum block","116 NAND"],["40","Sum block","116"],["40","Sum block","116"],["40","Sum block","116"],["42","Comparator","157 NAND"],["42","Comparator","157"],["38","Duplicate","6 NAND"]];
export function RootDiagram(){
  const w=880,top=40,box=92,gap=(w-40-8*box)/7;
  return <figure className="diagram">
    <div className="diagram-scroll" tabIndex={0} role="group" aria-label="Circuit 43 diagram (scrolls sideways on small screens)"><svg viewBox={`0 0 ${w} 360`} role="img" aria-labelledby="rd-t rd-d" style={{width:"100%",height:"auto"}}>
      <title id="rd-t">Circuit 43, the agreement root, and its eight REF references</title>
      <desc id="rd-d">Root circuit 43 has 19 local NAND gates, 197 input bits, 2 outputs and 1 state bit. It references circuit 39 (brake) once, circuit 40 (8-bit sum block) four times, circuit 42 (comparator) twice and circuit 38 (duplicate guard) once. Circuit 41, a wrapper that references circuit 40 four times, is called separately by the account. In total: 312 local NAND gates and one LATCH across six registrations.</desc>
      <rect x={w/2-170} y={top} width={340} height={72} fill="var(--sheet,#fffbf5)" stroke="var(--ink,#1f1a17)" strokeWidth="1.5"/>
      <text x={w/2} y={top+30} textAnchor="middle" fontSize="20" fontFamily="var(--font-display)" fill="var(--ink,#1f1a17)">43 · Agreement root</text>
      <text x={w/2} y={top+54} textAnchor="middle" fontSize="13" fill="var(--muted,#675c54)">197 in → paymentAllowed, brakeAllows · 19 NAND</text>
      {refs.map(([id,name,cost],i)=>{const x=20+i*(box+gap),y=220;return <g key={i}>
        <path d={`M${w/2} ${top+72} C ${w/2} ${top+130}, ${x+box/2} ${y-70}, ${x+box/2} ${y}`} fill="none" stroke={id==="39"?"var(--brand,#682b35)":"var(--rule,#cfc1b4)"} strokeWidth={id==="39"?2:1.25}/>
        <text x={x+box/2} y={y-10} textAnchor="middle" fontSize="11" fill="var(--muted,#675c54)">REF {i+1}</text>
        <rect x={x} y={y} width={box} height={70} fill="var(--paper,#f6f0e8)" stroke={id==="39"?"var(--brand,#682b35)":"var(--ink,#1f1a17)"} strokeWidth="1.25"/>
        <text x={x+box/2} y={y+26} textAnchor="middle" fontSize="18" fontFamily="var(--font-display)" fill="var(--ink,#1f1a17)">{id}</text>
        <text x={x+box/2} y={y+44} textAnchor="middle" fontSize="12" fill="var(--ink,#1f1a17)">{name}</text>
        <text x={x+box/2} y={y+60} textAnchor="middle" fontSize="11" fill="var(--muted,#675c54)">{cost}</text></g>})}
      <text x={20} y={330} fontSize="12" fill="var(--muted,#675c54)">Circuit 41 (sum-limit wrapper, 5 NAND, 4 × REF 40) is evaluated separately by the account for the budget and reserve checks.</text>
      <text x={20} y={350} fontSize="12" fill="var(--muted,#675c54)">Six registrations: 116 + 5 + 157 + 6 + 9 + 19 = 312 local NAND, plus 1 LATCH.</text>
    </svg></div>
    <figcaption>The registered agreement root on X Layer mainnet: one decision, eight reused circuits, no duplicated gates.</figcaption>
  </figure>;
}
