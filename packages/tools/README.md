# @nweta/tools

Agent framework integrations for Nweta. Before an agent pays, it asks Nweta's MCP server whether
the exact intent would be paid under its agreement; only a permitted intent reaches the agent's own
signer. Nothing here holds a key.

```sh
npm install @nweta/tools @openai/agents zod                       # OpenAI Agents SDK
npm install @nweta/tools @langchain/langgraph @langchain/core      # LangGraph
```

Supported and tested: **OpenAI Agents SDK** (`@openai/agents` 0.23) and **LangGraph** (`@langchain/langgraph` 1.7),
both over the hosted Nweta MCP server. A Vercel AI SDK adapter is not included in this release.

```js
import {connectNweta, policyGatedSigner} from '@nweta/tools';
const {call} = await connectNweta();                    // hosted MCP by default
const pay = policyGatedSigner(call, mySigner, {terms, state});
await pay({recipient, amount: '30000', task});          // mySigner runs only if the policy says paid
```

```js
import {nwetaMcpServer, createPolicyAgent} from '@nweta/tools/openai';
import {buildPolicyGraph} from '@nweta/tools/langgraph';
```

`examples/` runs both frameworks with a deterministic scripted model and a deterministic graph (no
API key, no paid inference). The included tests are deterministic integration tests against the real
hosted MCP server, not live model-driven demonstrations. MIT licensed.
