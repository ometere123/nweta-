import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { exportSPKI, generateKeyPair, SignJWT } from "jose";
import { app } from "../src/index";
import { checkAudio, classifyProvider, sniffContainer } from "../src/voice";

const mp4 = readFileSync(fileURLToPath(import.meta.url.replace(/voice.test.ts$/, "fixtures/tone.m4a")));
const webm = readFileSync(fileURLToPath(import.meta.url.replace(/voice.test.ts$/, "fixtures/tone.webm")));

async function setup() {
  const { publicKey, privateKey } = await generateKeyPair("ES256");
  const token = await new SignJWT({}).setProtectedHeader({ alg: "ES256" }).setIssuer("privy.io").setAudience("app").setSubject("did:privy:test").setIssuedAt().setExpirationTime("5m").sign(privateKey);
  const env = { PRIVY_APP_ID: "app", PRIVY_VERIFICATION_KEY: await exportSPKI(publicKey), OPENAI_API_KEY: "test-key-not-real", MAX_BODY_BYTES: "1000000" };
  return { token, env };
}
function upload(token: string, bytes: Uint8Array | null, type: string, ip: string, name = "x") {
  const fd = new FormData(); if (bytes) fd.append("audio", new Blob([bytes], { type }), name);
  return new Request("http://x/v1/voice/transcribe", { method: "POST", headers: { Authorization: "Bearer " + token, "CF-Connecting-IP": ip }, body: fd });
}
afterEach(() => vi.unstubAllGlobals());

describe("audio container checks", () => {
  it("identifies MP4/AAC and WebM/Opus fixtures by their bytes", () => {
    expect(sniffContainer(new Uint8Array(mp4.subarray(0, 16)))).toBe("mp4");
    expect(sniffContainer(new Uint8Array(webm.subarray(0, 16)))).toBe("webm");
    expect(sniffContainer(new TextEncoder().encode("hello world!!!!!"))).toBeNull();
  });
  it("assigns the extension of the actual container and refuses relabelled bytes", async () => {
    expect(await checkAudio(new File([mp4], "speech.webm", { type: "audio/mp4" }))).toMatchObject({ ok: true, filename: "speech.m4a" });
    expect(await checkAudio(new File([webm], "a", { type: "audio/webm;codecs=opus" }))).toMatchObject({ ok: true, filename: "speech.webm" });
    expect(await checkAudio(new File([mp4], "a", { type: "audio/webm" }))).toEqual({ ok: false, category: "format_mismatch" });
    expect(await checkAudio(new File([], "a", { type: "audio/webm" }))).toEqual({ ok: false, category: "empty_recording" });
    expect(await checkAudio(new File(["text"], "a", { type: "text/plain" }))).toEqual({ ok: false, category: "unsupported_format" });
    expect(await checkAudio(new File([new Uint8Array(5_000_001)], "a", { type: "audio/webm" }))).toEqual({ ok: false, category: "audio_too_large" });
    expect(await checkAudio("not a file")).toEqual({ ok: false, category: "malformed_upload" });
  });
  it("classifies provider failures without reading their text", () => {
    expect(classifyProvider(400)).toBe("provider_rejected_audio");
    expect(classifyProvider(401)).toBe("provider_auth");
    expect(classifyProvider(429, "insufficient_quota")).toBe("provider_quota");
    expect(classifyProvider(429, "rate_limit_exceeded")).toBe("provider_rate_limited");
    expect(classifyProvider(502)).toBe("provider_unavailable");
  });
});

describe("POST /v1/voice/transcribe", () => {
  it("sends MP4 as speech.m4a (never .webm) and returns the transcript", async () => {
    const { token, env } = await setup(); let sent: File | null = null;
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init: RequestInit) => { sent = (init.body as FormData).get("file") as File; return Response.json({ text: "Pay 5000 naira to Jewel." }); }));
    const r = await app.request(upload(token, mp4, "audio/mp4", "10.0.0.1"), undefined, env);
    expect(r.status).toBe(200); expect(((await r.json()) as { text: string }).text).toBe("Pay 5000 naira to Jewel.");
    expect(sent!.name).toBe("speech.m4a"); expect(sent!.type).toBe("audio/mp4");
  });
  it("accepts WebM/Opus", async () => {
    const { token, env } = await setup(); let name = "";
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init: RequestInit) => { name = ((init.body as FormData).get("file") as File).name; return Response.json({ text: "ok" }); }));
    expect((await app.request(upload(token, webm, "audio/webm;codecs=opus", "10.0.0.2"), undefined, env)).status).toBe(200);
    expect(name).toBe("speech.webm");
  });
  it("rejects empty, missing, mislabelled and non-audio uploads before calling the provider", async () => {
    const { token, env } = await setup(); const f = vi.fn(); vi.stubGlobal("fetch", f);
    const cases: [Uint8Array | null, string, number, string][] = [[new Uint8Array(), "audio/webm", 400, "empty_recording"], [null, "audio/webm", 400, "malformed_upload"], [mp4, "audio/webm", 415, "format_mismatch"], [new TextEncoder().encode("hello"), "text/plain", 415, "unsupported_format"]];
    for (const [i, [b, t, status, category]] of cases.entries()) {
      const r = await app.request(upload(token, b, t, "10.0.1." + i), undefined, env);
      expect(r.status).toBe(status); const x = (await r.json()) as { category: string; requestId: string }; expect(x.category).toBe(category); expect(x.requestId).toBeTruthy();
    }
    expect(f).not.toHaveBeenCalled();
  });
  it("maps provider failures to sanitized categories and never echoes provider text", async () => {
    const { token, env } = await setup();
    const cases: [Response | Error, number, string][] = [
      [Response.json({ error: { message: "secret detail sk-abc", code: null } }, { status: 400 }), 422, "provider_rejected_audio"],
      [Response.json({ error: { message: "bad key sk-abc", code: "invalid_api_key" } }, { status: 401 }), 503, "provider_auth"],
      [Response.json({ error: { message: "quota", code: "insufficient_quota" } }, { status: 429 }), 503, "provider_quota"],
      [new Response("upstream", { status: 502 }), 503, "provider_unavailable"],
      [Object.assign(new Error("t"), { name: "TimeoutError" }), 504, "provider_timeout"],
    ];
    const logs: string[] = []; const warn = vi.spyOn(console, "warn").mockImplementation((m) => { logs.push(String(m)); });
    for (const [i, [res, status, category]] of cases.entries()) {
      vi.stubGlobal("fetch", vi.fn(async () => { if (res instanceof Error) throw res; return res.clone(); }));
      const r = await app.request(upload(token, mp4, "audio/mp4", "10.0.2." + i), undefined, env);
      const text = await r.text(); expect(r.status).toBe(status); expect(JSON.parse(text).category).toBe(category); expect(text).not.toMatch(/sk-abc|secret|bad key/);
    }
    warn.mockRestore();
    expect(logs.join("\n")).not.toMatch(/sk-abc|test-key|secret|bad key|Jewel/);
    expect(logs.some((l) => l.includes('"providerStatus":401'))).toBe(true);
  });
  it("allows audio above the global 1 MB limit only on this route, and keeps other routes at 1 MB", async () => {
    const { token, env } = await setup(); vi.stubGlobal("fetch", vi.fn(async () => Response.json({ text: "ok" })));
    const big = new Uint8Array(1_500_000); big.set(mp4.subarray(0, 64));
    const ok = await app.request(upload(token, big, "audio/mp4", "10.0.3.1"), undefined, env);
    expect(ok.status).toBe(200);
    const other = await app.request("/v1/voice/interpret", { method: "POST", headers: { "Content-Length": "1500000", Authorization: "Bearer " + token, "CF-Connecting-IP": "10.0.3.2" }, body: "{}" }, env);
    expect(other.status).toBe(413);
  });
  it("applies a dedicated transcription rate limit", async () => {
    const { token, env } = await setup(); vi.stubGlobal("fetch", vi.fn(async () => Response.json({ text: "ok" })));
    const statuses: number[] = [];
    for (let i = 0; i < 8; i++) statuses.push((await app.request(upload(token, webm, "audio/webm", "10.0.4.1"), undefined, env)).status);
    expect(statuses.slice(0, 6).every((s) => s === 200)).toBe(true); expect(statuses[6]).toBe(429);
  });
});

describe("POST /v1/voice/interpret", () => {
  const ask = async (text: string, env: Record<string, string>, token: string, ip: string) => (await app.request("/v1/voice/interpret", { method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json", "CF-Connecting-IP": ip }, body: JSON.stringify({ text, locale: "en" }) }, env)).json() as Promise<Record<string, unknown>>;
  it("reads spoken instructions with the shared rules and never calls the AI for them", async () => {
    const { token, env } = await setup(); const f = vi.fn(); vi.stubGlobal("fetch", f);
    expect(await ask("Pay Amara five thousand Nigerian naira.", env, token, "10.1.0.1")).toMatchObject({ intent: "send_money", recipient: "Amara", amount: "5000", currency: "NGN", source: "rules" });
    expect(await ask("Pay twenty dollars to Chidi.", env, token, "10.1.0.1")).toMatchObject({ intent: "send_money", recipient: "Chidi", amount: "20", currency: "USD" });
    expect(await ask("Pay 5000 to Jewel.", env, token, "10.1.0.1")).toMatchObject({ intent: "clarify", missing: ["currency"] });
    expect(f).not.toHaveBeenCalled();
  });
  it("accepts an AI reading only when its recipient and currency were said, and never fails closed into an error", async () => {
    const { token, env } = await setup();
    const ai = (content: unknown) => vi.stubGlobal("fetch", vi.fn(async () => Response.json({ choices: [{ message: { content: JSON.stringify(content) } }] })));
    ai({ intent: "send_money", recipient: "Amara", amount: "5000", currency: "NGN" });
    expect(await ask("Kindly remit to Amara the sum of 5000 naira", env, token, "10.1.1.1")).toMatchObject({ intent: "send_money", source: "ai-checked" });
    ai({ intent: "send_money", recipient: "Amara", amount: "5000", currency: "USD" });
    expect((await ask("Kindly remit to Amara the sum of 5000 naira", env, token, "10.1.1.1")).intent).toBe("unsupported");
    ai({ intent: "send_money", recipient: "Amara", amount: "5000", currency: "NGN" });
    expect((await ask("Kindly remit to Amara the sum of 5000", env, token, "10.1.1.1")).intent).toBe("unsupported");
    ai({ unexpected: true });
    expect((await ask("Kindly remit to Amara the sum of 5000 naira", env, token, "10.1.1.1")).intent).toBe("unsupported");
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("down"); }));
    const r = await ask("Kindly remit to Amara the sum of 5000 naira", env, token, "10.1.1.1");
    expect(r.intent).toBe("unsupported"); expect(r.reason).toBeTruthy();
  });
});
