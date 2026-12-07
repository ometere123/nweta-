// Deterministic reading of a spoken or typed payment instruction. Shared by the browser and the API (one set of rules).
// It never authorises anything and never guesses: a missing or conflicting recipient, amount or currency asks the person.

export const SUPPORTED_CURRENCIES = ["USD", "NGN", "GBP", "EUR", "GHS"] as const;
export type Currency = (typeof SUPPORTED_CURRENCIES)[number];
export type Missing = "recipient" | "amount" | "currency";
export type Reading =
  | { intent: "send_money"; recipient: string; amount: string; currency: Currency }
  | { intent: "clarify"; missing: Missing[]; reason: string; recipient?: string; amount?: string; currency?: Currency }
  | { intent: "unsupported"; reason: string };

// Currency names, codes and symbols. Multiword names are matched before single words.
const CURRENCY_WORDS: [string, Currency][] = [
  ["nigerian naira", "NGN"], ["naira", "NGN"], ["ngn", "NGN"], ["₦", "NGN"],
  ["us dollars", "USD"], ["us dollar", "USD"], ["u.s. dollars", "USD"], ["american dollars", "USD"], ["dollars", "USD"], ["dollar", "USD"], ["usd", "USD"], ["bucks", "USD"], ["$", "USD"],
  ["british pounds", "GBP"], ["pounds sterling", "GBP"], ["pound sterling", "GBP"], ["sterling", "GBP"], ["pounds", "GBP"], ["pound", "GBP"], ["quid", "GBP"], ["gbp", "GBP"], ["£", "GBP"],
  ["euros", "EUR"], ["euro", "EUR"], ["eur", "EUR"], ["€", "EUR"],
  ["ghana cedis", "GHS"], ["ghanaian cedis", "GHS"], ["cedis", "GHS"], ["cedi", "GHS"], ["ghs", "GHS"], ["₵", "GHS"],
];
// Hundredth subunits of each currency ("two dollars and fifty cents").
const SUBUNITS: Record<string, Currency | "any"> = { cents: "any", cent: "any", kobo: "NGN", pence: "GBP", pesewas: "GHS", pesewa: "GHS" };

const ONES: Record<string, number> = { zero: 0, oh: 0, a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const SCALES: Record<string, bigint> = { hundred: 100n, thousand: 1000n, k: 1000n, million: 1_000_000n, m: 1_000_000n, billion: 1_000_000_000n, bn: 1_000_000_000n };
const VERBS = /^(?:please\s+)?(?:(?:can|could|would)\s+you\s+(?:please\s+)?|i\s+(?:want|would like|'d like|need)\s+to\s+|i'd\s+like\s+to\s+|let's\s+|help\s+me\s+)?(?:pay|send|give|transfer|wire|remit|make\s+a\s+payment\s+of)\b\s*/i;

type Tok = { raw: string; low: string; kind: "num" | "word" | "cur" | "sub" | "and" | "point" | "to" | "other"; value?: string; currency?: Currency };

function tokenize(text: string): Tok[] {
  // Separate symbols from digits ("₦5,000", "$20", "20$") and drop sentence punctuation.
  const spaced = text.replace(/([₦$£€₵])/g, " $1 ").replace(/(\d)([a-z])/gi, "$1 $2").replace(/[“”"!?;:()]/g, " ").replace(/[.,](?=\s|$)/g, " ");
  const words = spaced.split(/\s+/).filter(Boolean);
  const out: Tok[] = [];
  for (let i = 0; i < words.length; i++) {
    // Multiword currency names first.
    let matched = false;
    for (const [name, code] of CURRENCY_WORDS) {
      const parts = name.split(" ");
      if (parts.length > 1 && words.slice(i, i + parts.length).map((w) => w.toLowerCase()).join(" ") === name) {
        out.push({ raw: words.slice(i, i + parts.length).join(" "), low: name, kind: "cur", currency: code }); i += parts.length - 1; matched = true; break;
      }
    }
    if (matched) continue;
    const raw = words[i], low = raw.toLowerCase();
    const single = CURRENCY_WORDS.find(([name]) => name === low);
    if (single) { out.push({ raw, low, kind: "cur", currency: single[1] }); continue; }
    if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(raw) || /^\d+(\.\d+)?$/.test(raw)) { out.push({ raw, low, kind: "num", value: raw.replace(/,/g, "") }); continue; }
    if (low in SUBUNITS) { out.push({ raw, low, kind: "sub" }); continue; }
    if (low === "and") { out.push({ raw, low, kind: "and" }); continue; }
    if (low === "point") { out.push({ raw, low, kind: "point" }); continue; }
    if (low === "to" || low === "for") { out.push({ raw, low, kind: "to" }); continue; }
    if (/^[a-z]+(-[a-z]+)?$/.test(low) && low.split("-").every((p) => p in ONES || p in TENS || p in SCALES)) { out.push({ raw, low, kind: "word" }); continue; }
    out.push({ raw, low, kind: "other" });
  }
  return out;
}

const isAmountTok = (t: Tok) => t.kind === "num" || t.kind === "word" || t.kind === "cur" || t.kind === "sub" || t.kind === "point";

/** Integer value of number words (with optional digit prefix such as "5 thousand" or "2.5 million"). */
function wordsToNumber(parts: string[]): { int: bigint; frac: string } | null {
  let total = 0n, current = 0n, frac = "", seen = false, decimalMode = false, decimalScale: { int: bigint; frac: string } | null = null;
  for (const p of parts.flatMap((x) => x.split("-"))) {
    if (decimalMode) { if (p in ONES && ONES[p] < 10 && p !== "a" && p !== "an") { frac += String(ONES[p]); continue; } return null; }
    if (p === "point") { decimalMode = true; continue; }
    if (/^\d+(\.\d+)?$/.test(p)) {
      const [i, f = ""] = p.split(".");
      if (f) { if (decimalScale || seen) return null; decimalScale = { int: BigInt(i), frac: f }; seen = true; continue; }
      current += BigInt(i); seen = true; continue;
    }
    if (p in ONES) { current += BigInt(ONES[p]); seen = true; continue; }
    if (p in TENS) { current += BigInt(TENS[p]); seen = true; continue; }
    if (p in SCALES) {
      const s = SCALES[p];
      if (decimalScale) { // "2.5 million": scale the decimal exactly
        const digits = decimalScale.frac, scaled = BigInt(decimalScale.int.toString() + digits) * s;
        const div = 10n ** BigInt(digits.length);
        if (scaled % div !== 0n) return null;
        total += scaled / div; decimalScale = null; current = 0n; continue;
      }
      if (!seen) return null;
      if (s === 100n) current = (current || 1n) * 100n; else { total += (current || 1n) * s; current = 0n; }
      continue;
    }
    return null;
  }
  if (!seen) return null;
  if (decimalScale) { if (total || current) return null; return { int: decimalScale.int, frac: decimalScale.frac }; }
  return { int: total + current, frac };
}

/** The money phrase: one amount, at most one currency, an optional subunit. */
function readMoney(toks: Tok[]): { amount?: string; currency?: Currency; problem?: string } {
  const currencies = [...new Set(toks.filter((t) => t.kind === "cur").map((t) => t.currency!))];
  if (currencies.length > 1) return { problem: "Two different currencies were mentioned." };
  let currency = currencies[0];
  // Split into a major part and an optional subunit part ("... and fifty cents").
  const subIdx = toks.findIndex((t) => t.kind === "sub");
  let major = toks, minor: Tok[] = [];
  if (subIdx >= 0) {
    if (subIdx !== toks.length - 1) return { problem: "The amount wasn’t clear." };
    const sub = SUBUNITS[toks[subIdx].low];
    if (sub !== "any") { if (currency && currency !== sub) return { problem: "The currency and its subunit don’t match." }; currency = sub; }
    const before = toks.slice(0, subIdx);
    const curPos = before.map((t) => t.kind).lastIndexOf("cur");
    if (curPos >= 0) { major = before.slice(0, curPos + 1); minor = before.slice(curPos + 1).filter((t) => t.kind !== "and"); }
    else { major = []; minor = before.filter((t) => t.kind !== "and"); }
  }
  const nums = (list: Tok[]) => list.filter((t) => t.kind === "num" || t.kind === "word" || t.kind === "point" || t.kind === "and");
  // Number tokens must be contiguous apart from currency words ("NGN 5,000", "5,000 NGN", "five thousand naira").
  const majorNums = nums(major);
  const curInMiddle = major.findIndex((t) => t.kind === "cur");
  if (curInMiddle > 0 && curInMiddle < major.length - 1 && major.slice(curInMiddle + 1).some((t) => t.kind !== "cur") && major.slice(0, curInMiddle).some((t) => t.kind !== "cur")) return { problem: "The amount wasn’t clear." };
  const parsePart = (list: Tok[]) => {
    const words = list.filter((t) => t.kind !== "and" || false).map((t) => (t.kind === "num" ? t.value! : t.low));
    // "and" is only allowed between number words ("one hundred and fifty").
    return words.length ? wordsToNumber(words) : null;
  };
  const majorVal = majorNums.length ? parsePart(majorNums) : (minor.length ? { int: 0n, frac: "" } : null);
  if (!majorVal) return { currency, problem: majorNums.length ? "The amount wasn’t clear." : undefined };
  let frac = majorVal.frac;
  if (minor.length) {
    const m = parsePart(minor);
    if (!m || m.frac || m.int > 99n || frac) return { currency, problem: "The amount wasn’t clear." };
    frac = m.int.toString().padStart(2, "0");
  }
  if (frac.length > 6) return { currency, problem: "Too many decimal places." };
  const amount = majorVal.int.toString() + (frac ? "." + frac : "");
  if (!/^\d{1,12}(\.\d{1,6})?$/.test(amount) || /^0+(\.0+)?$/.test(amount)) return { currency, problem: "The amount wasn’t clear." };
  return { amount, currency };
}

function cleanRecipient(toks: Tok[]): string {
  const words = toks.map((t) => t.raw.replace(/[.,]+$/, "")).filter(Boolean);
  while (words.length && /^(to|for|the|my|please)$/i.test(words[0])) words.shift();
  while (words.length && /^(please|now|today|right|away)$/i.test(words[words.length - 1])) words.pop();
  return words.join(" ").trim().slice(0, 150);
}

/** Read a payment instruction. Never fills in a value that was not said. */
export function readInstruction(input: string): Reading {
  const text = input.trim().replace(/\s+/g, " ");
  if (!text) return { intent: "clarify", missing: ["recipient", "amount", "currency"], reason: "Say who to pay, how much, and the currency." };
  const verb = text.match(VERBS);
  if (!verb) return { intent: "unsupported", reason: "Start with pay, send, give or transfer, for example “Pay 20 dollars to Chidi”." };
  const toks = tokenize(text.slice(verb[0].length));
  // Locate the money phrase: the maximal run of amount tokens (with "and" only inside it).
  const runs: [number, number][] = [];
  for (let i = 0; i < toks.length; i++) {
    if (!isAmountTok(toks[i])) continue;
    let j = i;
    while (j + 1 < toks.length && (isAmountTok(toks[j + 1]) || (toks[j + 1].kind === "and" && j + 2 < toks.length && isAmountTok(toks[j + 2])))) j++;
    // A run of words alone ("a", "an") without a number or currency is part of a name, not an amount.
    if (toks.slice(i, j + 1).some((t) => t.kind === "num" || t.kind === "cur" || (t.kind === "word" && !["a", "an"].includes(t.low)))) runs.push([i, j]);
    i = j;
  }
  if (runs.length === 0) {
    const recipient = cleanRecipient(toks);
    return { intent: "clarify", missing: ["amount", "currency"], reason: "How much, and in which currency?", ...(recipient ? { recipient } : {}) };
  }
  if (runs.length > 1) return { intent: "clarify", missing: ["amount"], reason: "More than one amount was mentioned. Say the single amount to pay." };
  const [a, b] = runs[0];
  const money = readMoney(toks.slice(a, b + 1));
  const before = toks.slice(0, a), after = toks.slice(b + 1);
  // Amount first: "pay 20 dollars to Chidi". Recipient first: "pay Chidi 20 dollars" / "pay to Chidi 20 dollars".
  let recipientToks: Tok[];
  if (before.length === 0) recipientToks = after;
  else if (after.length === 0 || after.every((t) => /^(please|now|today)$/i.test(t.low))) recipientToks = before;
  else return { intent: "clarify", missing: ["recipient"], reason: "Who should receive this payment?" };
  if (recipientToks.some((t) => t.kind === "num")) return { intent: "clarify", missing: ["recipient"], reason: "Who should receive this payment?" };
  const recipient = cleanRecipient(recipientToks);
  if (money.problem) return { intent: "clarify", missing: ["amount"], reason: money.problem + " Say the amount again, for example “twenty dollars”.", ...(recipient ? { recipient } : {}) };
  const missing: Missing[] = [];
  if (!recipient || !/[\p{L}]/u.test(recipient)) missing.push("recipient");
  if (!money.currency) missing.push("currency");
  if (missing.length) {
    const reason = missing.includes("currency") && missing.length === 1 ? "Which currency? Say it, for example “5000 naira” or “20 dollars”. Nweta won’t guess the currency of a payment."
      : missing.includes("recipient") && missing.length === 1 ? "Who should receive this payment?" : "Say who to pay, how much, and the currency.";
    return { intent: "clarify", missing, reason, ...(recipient ? { recipient } : {}), ...(money.amount ? { amount: money.amount } : {}), ...(money.currency ? { currency: money.currency } : {}) };
  }
  return { intent: "send_money", recipient, amount: money.amount!, currency: money.currency! };
}

/** Currencies a text names explicitly (used to check an AI reading against what was actually said). */
export function namedCurrencies(text: string): Currency[] {
  return [...new Set(tokenize(text).filter((t) => t.kind === "cur").map((t) => t.currency!))];
}
