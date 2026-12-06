import { describe, expect, it } from "vitest";
import { app } from "../src/index";
import { decide } from "../src/mcp";

const env = { ALLOWED_ORIGIN: "x", CHAIN_ID: "196" };
const rpc = (body: unknown, ip = "198.51.100.7") => app.request("/mcp", { method: "POST", headers: { "Content-Type": "application/json", "CF-Connecting-IP": ip }, body: JSON.stringify(body) }, env);
const text = async (r: Response) => JSON.parse(((await r.json()) as any).result.content[0].text);

const P = "0x00000000000000000000000000000000000000c1", T = "0x" + "11".repeat(32);
const base = {
  actor: "agent" as const,
  terms: { budget: "1000000", cap: "200000", reserve: "100000", approvalThreshold: "100000", allowance: "300000", starts: "100", ends: "1000", taskScope: T, agentRecipient: P },
  state: { balance: "500000", spentToday: "0", agentSpent: "0", accepted: true, revoked: false, brakeLatched: false, repeatWithinHour: false, approved: false, now: "500" },
  intent: { recipient: P, amount: "30000", task: T },
};

describe("remote MCP", () => {
  it("initializes, lists tools and acknowledges notifications", async () => {
    const init = await (await rpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18" } })).json() as any;
    expect(init.result.protocolVersion).toBe("2025-06-18");
    const list = await (await rpc({ jsonrpc: "2.0", id: 2, method: "tools/list" })).json() as any;
    expect(list.result.tools.map((t: any) => t.name)).toContain("check_payment_intent");
    expect((await rpc({ jsonrpc: "2.0", method: "notifications/initialized" })).status).toBe(202);
  });

  it("lists 24 primitives, 4 compositions and 6 registered circuits", async () => {
    const p = await text(await rpc({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "list_policies", arguments: {} } }));
    expect(p.primitives).toHaveLength(24); expect(p.compositions).toHaveLength(4);
    const c = await text(await rpc({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "list_registered_circuits", arguments: {} } }));
    expect(c.circuits.map((x: any) => x.id)).toEqual(["38", "39", "40", "41", "42", "43"]);
  });

  it("rejects unexpected arguments and never claims an unknown account is official", async () => {
    const bad = await (await rpc({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "list_policies", arguments: { sign: true } } })).json() as any;
    expect(bad.result.isError).toBe(true);
    const a = await text(await rpc({ jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "inspect_agreement", arguments: { address: P } } }));
    expect(a.official).toBe(false);
  });

  it("mirrors the contract's decisions exactly", () => {
    expect(decide(base).paid).toBe(true);
    expect(decide({ ...base, intent: { ...base.intent, amount: "210000" } })).toMatchObject({ paid: false, brakeAfter: true });
    expect(decide({ ...base, actor: "owner", intent: { ...base.intent, amount: "150000" } })).toMatchObject({ paid: false, brakeAfter: false });
    expect(decide({ ...base, actor: "owner", state: { ...base.state, approved: true }, intent: { ...base.intent, amount: "150000" } }).paid).toBe(true);
    expect(decide({ ...base, state: { ...base.state, repeatWithinHour: true } })).toMatchObject({ paid: false, brakeAfter: false });
    expect(decide({ ...base, intent: { ...base.intent, recipient: "0x00000000000000000000000000000000000000d1" } })).toMatchObject({ paid: false, brakeAfter: true });
    expect(decide({ ...base, state: { ...base.state, revoked: true } }).outcome).toBe("reverts");
    expect(decide({ ...base, state: { ...base.state, balance: "120000" } }).checks?.reserve).toBe(false);
  });
});
