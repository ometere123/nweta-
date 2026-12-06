# Nweta agent framework integrations

Runnable integrations that keep an agent inside its Nweta agreement. Every one uses the **hosted, read-only Nweta MCP server** (`https://nweta-api.delealufejoel.workers.dev/mcp`). The flow is: discover the registered policy root, check a payment intent against the agreement's exact micro-USDC rules, and hand only permitted intents to the agent's **own local signer**. No server holds a key.

```sh
cd examples/frameworks && npm install   # pinned: @openai/agents 0.23.1, @langchain/langgraph 1.7.7, @modelcontextprotocol/sdk 1.32.2
npm test                                # deterministic framework integration tests
node openai-agents.mjs                  # OpenAI Agents SDK, scripted model
node langgraph.mjs                      # LangGraph workflow
```

**What the tests are:** *deterministic framework integration tests*. They exercise the real framework runtimes, the real MCP transport and the real hosted server. The OpenAI Agents SDK runs with `ScriptedPolicyModel`, a scripted implementation of the SDK's `Model` interface, so tool invocation, routing, refusal and signer handoff are verified without paid inference. **They are not live model-driven demonstrations.**

| Integration | Interface used | Verified behaviour |
|---|---|---|
| OpenAI Agents SDK | `Agent`, `Runner`, `MCPServerStreamableHttp`, `tool` | Permitted intent → `hand_to_signer` once. Over-cap and wrong-recipient → refusal, signer never called |
| LangGraph | `StateGraph` with a conditional edge on the policy prediction | Routes `signer` or `refuse`; root circuit 43 discovered |
| Official MCP TypeScript client | `Client` + `StreamableHTTPClientTransport` | Initialize, capabilities, `tools/list`, argument validation error, live mainnet evaluation of circuit 39 |
| Claude Code | `claude mcp add --transport http nweta https://nweta-api.delealufejoel.workers.dev/mcp` | Same tools |

**Optional real model (paid, not enabled by Nweta):** `OPENAI_API_KEY=… NWETA_LIVE_MODEL=<model> node openai-agents.mjs`. The policy gate stays the same whichever model is used.

**Limits:** `check_payment_intent` returns a *policy prediction* from the terms and state you supply. It is not authenticated account state, not a payment and not on-chain authorization. Only the deployed account's `execute()` decides. The server is rate limited (60 MCP requests a minute per client); bursts get HTTP 429.
