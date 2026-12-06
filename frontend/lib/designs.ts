// Library metadata shared by the list and the detail pages. Registration claims are exact:
// C07 and C08 netlists are byte-identical (sha256) to mainnet circuits 38 and 39.
export const plain:Record<string,string>={
  C01:"Owner signed, within limits, and approved where required.",C02:"No single payment above a cap.",C03:"Total spending stays within a budget.",C04:"Always keep a reserve in the account.",C05:"Unknown recipients only receive a small trial until they cool off.",C06:"Above a threshold, enough approvers must agree.",C07:"The same payment twice is refused unless cleared.",C08:"One violation stops spending until reset.",C09:"Wait until a cooling-off time has passed.",C10:"Release a milestone once attested and accepted, only once.",C11:"Track whether an agreement is active or closed.",C12:"An agent spends only within its allowance.",C13:"Authority only between a start and end time.",C14:"A recurring payment no more often than its interval.",C15:"Split an amount by an exact fraction.",C16:"Release only with condition and consent, before expiry.",
  A01:"A budget over a rolling two-bucket window.",A02:"Only known, cooled-off recipients.",A03:"Approvals weighted by approver.",A04:"A brake that allows one strike, then stops.",A05:"Reserve as a share of the starting balance.",A06:"An agent allowance tied to a matched task.",A07:"Milestones released strictly in order.",A08:"A split that changes above a threshold.",
  R01:"Personal protection: budget, reserve, recipient guard and approvals together.",R02:"Agent protection: allowance, dates, duplicates and the brake together.",R03:"Financial agreement: lifecycle, approvals, milestones and conditions.",R04:"Treasury protection: budget, reserve, approvals and distribution.",
};
export const registered:Record<string,{circuit:string;note:string}>={
  C07:{circuit:"38",note:"Registered on X Layer mainnet as circuit 38 (identical netlist)."},
  C08:{circuit:"39",note:"Registered on X Layer mainnet as circuit 39 (identical netlist)."},
};
export const successor:Record<string,string>={R02:"Its exact-arithmetic successor, the d8 agreement root, is registered as circuit 43 with circuits 38–42. This R02 netlist itself is not registered."};
export const alternativeOf:Record<string,string>={A01:"C03",A02:"C05",A03:"C06",A04:"C08",A05:"C04",A06:"C12",A07:"C10",A08:"C15"};
export const agreementPolicies=new Set(["C02","C03","C04","C06","C07","C08","C12","C13","R02"]);
export type Kind="primitive"|"alternative"|"composition";
export const kindOf=(id:string):Kind=>id[0]==="A"?"alternative":id[0]==="R"?"composition":"primitive";
export const statusLabel=(id:string)=>registered[id]?"Registered on mainnet":successor[id]?"Successor registered":kindOf(id)==="composition"?"Reusable composition":kindOf(id)==="alternative"?"Alternative design":"Deployable, not registered";
