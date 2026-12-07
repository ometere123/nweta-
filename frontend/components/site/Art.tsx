// Original Nweta illustrations. Concept: two oxblood stems are the terms; the amber path is money moving within them.
// All decorative unless a title is given. No external images.
const O = "#682B35", D = "#421E26", A = "#E7A768", P = "#F7F1E7", S = "#FFFBF5", I = "#25201D", R = "#CFC1B4", B = "#2F4F6F";

/** Hero object: an agreement held between two terms, with policy checkpoints on the amber payment path. */
export function HeroArt() {
  return <div className="hero-stage"><svg className="art art-hero" viewBox="0 0 560 600" role="img" aria-labelledby="hero-art-t">
    <title id="hero-art-t">Illustration: an agreement held between two oxblood pillars, with an amber payment path passing four policy checkpoints before it reaches the recipient.</title>
    <rect x="18" y="36" width="524" height="540" rx="32" fill={S} stroke={R} />
    <rect x="70" y="80" width="64" height="460" rx="32" fill={O} />
    <rect x="426" y="80" width="64" height="460" rx="32" fill={O} />
    <g className="art-doc">
      <rect x="170" y="118" width="220" height="286" rx="14" fill={P} stroke={I} strokeWidth="2" />
      <rect x="194" y="146" width="120" height="10" rx="5" fill={I} />
      {[178, 206, 234, 262, 290].map((y, i) => <g key={y}><rect x="194" y={y} width={[150, 130, 160, 110, 140][i]} height="7" rx="3.5" fill={R} /><circle cx="364" cy={y + 3.5} r="6" fill={i === 4 ? A : B} /></g>)}
      <path d="M194 340 H300" stroke={I} strokeWidth="2" />
      <text x="194" y="362" fontSize="12" fill="#675C54" fontFamily="ui-monospace,Menlo,monospace">terms 0x801c…901c</text>
      <g className="art-seal"><circle cx="350" cy="372" r="24" fill={O} /><path d="M339 372l8 8 15-16" stroke={P} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>
    </g>
    <path className="art-path" d="M102 470 C 180 470, 190 430, 250 446 S 330 480, 360 452 S 420 430, 458 470" stroke={A} strokeWidth="10" fill="none" strokeLinecap="round" />
    {[[180, 460], [250, 446], [330, 470], [400, 446]].map(([x, y], i) => <g key={i} className="art-node" style={{ animationDelay: `${i * 0.35}s` }}><circle cx={x} cy={y} r="13" fill={S} stroke={I} strokeWidth="2" /><circle cx={x} cy={y} r="5" fill={i === 3 ? O : I} /></g>)}
    <text x="280" y="520" textAnchor="middle" fontSize="13" fill="#675C54" fontFamily="ui-monospace,Menlo,monospace">recipient · cap · allowance · expiry</text>
    <text x="280" y="566" textAnchor="middle" fontSize="12" fill="#675C54">Illustration</text>
  </svg><div className="hero-shadow" aria-hidden="true"/></div>;
}

type SpotKind = "voice" | "accept" | "task" | "evaluate" | "approve" | "reserve" | "brake" | "receipt" | "circuit" | "tapesend" | "deweb";
/** Small matching illustrations, one per idea. Decorative. */
export function Spot({ kind }: { kind: SpotKind }) {
  const body: Record<SpotKind, React.ReactNode> = {
    voice: <><rect x="40" y="18" width="40" height="62" rx="20" fill={O} /><path d="M26 58a34 34 0 0 0 68 0M60 92v14M42 106h36" stroke={I} strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M92 30q10 10 0 22M100 22q18 18 0 38" stroke={A} strokeWidth="4" fill="none" strokeLinecap="round" /></>,
    accept: <><rect x="22" y="14" width="66" height="88" rx="8" fill={S} stroke={I} strokeWidth="3" /><path d="M34 34h40M34 48h30M34 62h36" stroke={R} strokeWidth="5" strokeLinecap="round" /><circle cx="86" cy="88" r="20" fill={O} /><path d="M77 88l6 6 12-12" stroke={P} strokeWidth="4" fill="none" strokeLinecap="round" /></>,
    task: <><rect x="14" y="20" width="18" height="80" rx="9" fill={O} /><rect x="88" y="20" width="18" height="80" rx="9" fill={O} /><path d="M32 60h56" stroke={A} strokeWidth="6" strokeLinecap="round" /><circle cx="60" cy="60" r="10" fill={S} stroke={I} strokeWidth="3" /></>,
    evaluate: <><rect x="16" y="30" width="88" height="60" rx="10" fill={D} /><path d="M30 50h14v20h14V50h14v20h18" stroke={A} strokeWidth="4" fill="none" /><circle cx="96" cy="60" r="0" /></>,
    approve: <><circle cx="44" cy="44" r="18" fill={R} /><path d="M18 96c4-20 48-20 52 0" fill={R} /><rect x="68" y="56" width="40" height="44" rx="8" fill={S} stroke={I} strokeWidth="3" /><path d="M78 78l7 7 14-14" stroke={B} strokeWidth="4" fill="none" strokeLinecap="round" /></>,
    reserve: <><rect x="20" y="20" width="80" height="80" rx="14" fill={S} stroke={I} strokeWidth="3" /><rect x="20" y="70" width="80" height="30" rx="0" fill={O} /><path d="M20 70h80" stroke={A} strokeWidth="4" strokeDasharray="6 6" /></>,
    brake: <><rect x="16" y="46" width="88" height="28" rx="14" fill={R} /><rect x="54" y="20" width="12" height="80" rx="6" fill={O} /><path d="M16 60h30" stroke={A} strokeWidth="6" strokeLinecap="round" /></>,
    receipt: <><path d="M30 12h60v96l-10-8-10 8-10-8-10 8-10-8-10 8z" fill={S} stroke={I} strokeWidth="3" /><path d="M42 34h36M42 48h28M42 62h32" stroke={R} strokeWidth="5" strokeLinecap="round" /><path d="M42 82h36" stroke={A} strokeWidth="5" strokeLinecap="round" /></>,
    circuit: <><rect x="34" y="34" width="52" height="52" rx="8" fill={O} />{[44, 60, 76].map(v => <g key={v}><path d={`M${v} 34V16M${v} 86v18M34 ${v}H16M86 ${v}h18`} stroke={I} strokeWidth="3" /></g>)}<rect x="48" y="48" width="24" height="24" rx="4" fill={A} /></>,
    tapesend: <><rect x="14" y="30" width="92" height="62" rx="8" fill={S} stroke={I} strokeWidth="3" /><path d="M14 36l46 32 46-32" stroke={O} strokeWidth="4" fill="none" /><circle cx="94" cy="30" r="12" fill={A} /></>,
    deweb: <><rect x="16" y="22" width="88" height="76" rx="10" fill={S} stroke={I} strokeWidth="3" /><path d="M16 40h88" stroke={I} strokeWidth="3" /><circle cx="28" cy="31" r="3" fill={O} /><circle cx="38" cy="31" r="3" fill={A} />{[0, 1, 2, 3].map(i => <rect key={i} x={26 + i * 19} y="58" width="14" height="26" rx="3" fill={i === 3 ? A : O} />)}</>,
  };
  return <svg className="spot" viewBox="0 0 120 120" aria-hidden="true" focusable="false">{body[kind]}</svg>;
}

/** How the parts connect. Decorative; the list beside it carries the meaning. */
export function EcosystemArt() {
  const node = (x: number, y: number, w: number, label: string, fill = S, color = I) => <g><rect x={x} y={y} width={w} height="46" rx="12" fill={fill} stroke={I} strokeWidth="2" /><text x={x + w / 2} y={y + 29} textAnchor="middle" fontSize="15" fontWeight="600" fill={color}>{label}</text></g>;
  return <svg className="art" viewBox="0 0 720 380" aria-hidden="true" focusable="false">
    <rect x="1" y="1" width="718" height="378" rx="24" fill={P} stroke={R} />
    <path d="M150 190H290M430 190H570M360 120V90M360 260V300M220 190V300M500 190V300" stroke={A} strokeWidth="4" fill="none" />
    {node(40, 167, 110, "Agreement", O, P)}
    {node(290, 140, 140, "TapeOut", D, P)}
    <text x="360" y="210" textAnchor="middle" fontSize="12" fill={A} fontFamily="ui-monospace,Menlo,monospace">NAND · LATCH · REF</text>
    {node(570, 167, 110, "X Layer", I, P)}
    {node(290, 44, 140, "x402")}
    {node(150, 300, 140, "TapeSend")}
    {node(290, 300, 140, "DeWEB")}
    {node(430, 300, 140, "TapeKit")}
  </svg>;
}
