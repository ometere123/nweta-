export const supportedLocales = ["en", "pcm", "ig", "yo", "ha"] as const;
export type Locale = (typeof supportedLocales)[number];

export type LocaleDictionary = {
  send: string;
  receive: string;
  review: string;
  confirm: string;
  amount: string;
  recipient: string;
  noFunds: string;
};

// These are intentionally small, reviewed interface dictionaries. Speech
// providers remain capability-gated until native-speaker validation is done.
export const dictionaries: Record<Locale, LocaleDictionary> = {
  en: { send: "Send money", receive: "Receive", review: "Review payment", confirm: "Confirm", amount: "Amount", recipient: "Recipient", noFunds: "No funds" },
  pcm: { send: "Send money", receive: "Collect money", review: "Check payment", confirm: "Confirm", amount: "Amount", recipient: "Who to send", noFunds: "No money yet" },
  ig: { send: "Zipu ego", receive: "Nata ego", review: "Nyochaa ugwo", confirm: "Kwenye", amount: "Ọnụ ego", recipient: "Onye a ga-eziga", noFunds: "Enweghị ego" },
  yo: { send: "Fi owo ranṣẹ", receive: "Gba owo", review: "Ṣàyẹ̀wò ìsanwó", confirm: "Jẹ́rìísí", amount: "Iye", recipient: "Ẹni tí a ńrán sí", noFunds: "Ko si owo" },
  ha: { send: "Aika kudi", receive: "Karɓi kudi", review: "Duba biyan", confirm: "Tabbatar", amount: "Adadi", recipient: "Wanda za a aika wa", noFunds: "Babu kudi" },
};

export const localeCapabilities: Record<Locale, { text: "available" | "review"; speech: "available" | "pending-validation" }> = {
  en: { text: "available", speech: "available" },
  pcm: { text: "review", speech: "pending-validation" },
  ig: { text: "review", speech: "pending-validation" },
  yo: { text: "review", speech: "pending-validation" },
  ha: { text: "review", speech: "pending-validation" },
};

export function isLocale(value: string): value is Locale {
  return (supportedLocales as readonly string[]).includes(value);
}
