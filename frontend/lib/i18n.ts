export const localeOptions = [
  { code: "en", label: "English", text: "available", speech: "available" },
  { code: "pcm", label: "Nigerian Pidgin", text: "review", speech: "pending validation" },
  { code: "ig", label: "Igbo", text: "review", speech: "pending validation" },
  { code: "yo", label: "Yorùbá", text: "review", speech: "pending validation" },
  { code: "ha", label: "Hausa", text: "review", speech: "pending validation" },
] as const;

export type LocaleCode = (typeof localeOptions)[number]["code"];

export function localeLabel(code: string) {
  return localeOptions.find((locale) => locale.code === code)?.label || "English";
}
