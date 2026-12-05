# Nweta — page and API contract

Keep these Pay routes. The generated read-only policy laboratory is available at `/protocol/index.html`. Agents, Agreements, Studio, Library, Proof and Developers need product routes backed by the shared protocol. Their current local tools and contract capabilities are tracked in [Final delivery](docs/FINAL-DELIVERY.md).

Target requirements, not proof of existing functionality. Compare against frontend/lib/routes.ts and actual components. A whitelisted route or generic fallback is not complete. Each protected route requires authentication and resource authorization; loading, empty, error, offline, pending and success states where appropriate.

## Public and onboarding

| Route | Expected behavior |
| --- | --- |
| / | Editorial landing, product explanation, get started, sign in |
| /welcome | Welcome with restrained brand image |
| /how-it-works | Explain voice/touch, USDC, FX and safety |
| /accessibility | Interaction methods and feedback |
| /safety | Voluntary safeguards and limitations |
| /about | Mission and purpose |
| /help | Real help and support links |
| /contact | Support entry, no invented details |
| /fees | Transparent fees/FX, no invented prices |
| /privacy | Accurate development disclosures; reviewed policy before launch |
| /terms | Accurate development status; reviewed terms before launch |
| /signup | Provider signup, account creation, errors |
| /login | Supported sign-in/passkeys, session lifecycle |
| /verify | Verification, expiry/resend where supported |
| /recover | Recovery request and status |
| /onboarding/language | Supported locale and availability |
| /onboarding/currency | Display currency, not settlement |
| /onboarding/accessibility | Text, audio, contrast and motion preferences |
| /onboarding/security | Signer/passkey and optional recovery enrollment |
| /onboarding/complete | Verified readiness, no premature success |

## Consumer application

| Route | Expected behavior |
| --- | --- |
| /app | Verified balance, primary actions, voice and activity |
| /app/send | Select verified contact/ID/address |
| /app/send/amount | Amount, currency, quote, available balance |
| /app/send/review | Exact recipient, USDC, expiry, fees, safety preview |
| /app/send/confirm | Explicit secure signing of reviewed intent |
| /app/send/status/[id] | Submitted/confirmed/reverted/blocked/expired and receipt |
| /app/receive | Supported address, network and QR, copy/share |
| /app/request | Create persistent amount/currency/expiry request |
| /app/request/[id] | Request status, share/revoke |
| /app/scan | Camera QR, strict validation, manual fallback |
| /app/fund | Supported digital asset funding only |
| /app/voice | Record/type, clarify, review; no direct signing |
| /app/contacts | Search and manage recipients |
| /app/contacts/new | Validated address/ID |
| /app/contacts/[id] | Detail/edit/remove |
| /app/activity | Synced history, filters, pagination |
| /app/activity/[id] | Verified transaction and status |
| /app/activity/[id]/receipt | Receipt and controlled sharing |
| /app/notifications | In-app list, read/unread |
| /app/support | Help and privacy-safe support submission |
| /app/safety | Protection and current limits |
| /app/safety/limits | Stable-unit limits, delayed weakening |
| /app/safety/recipients | Trusted recipient rules and revocation |
| /app/safety/guardians | Scoped approval/recovery relationships |
| /app/safety/guardians/invite | Consent, expiry, revocation |
| /app/safety/rules | Review/schedule/cancel/apply policies |
| /app/safety/approvals | Incoming/outgoing pending requests |
| /app/safety/approvals/[id] | Verify exact request, approve/decline |
| /app/safety/history | Policy, approval and recovery events |
| /app/me | Profile/settings |
| /app/me/edit | Persist name/profile |
| /app/me/language | Persist supported locale |
| /app/me/currency | Persist currency |
| /app/me/accessibility | Persist/apply interaction preferences |
| /app/me/security | Auth methods/security state |
| /app/me/devices | Provider session/device management where supported |
| /app/me/recovery | Enrollment, cancel/manage recovery |
| /app/me/recovery/[id] | New signer, approvals, delay, completion (new) |
| /app/me/notifications | In-app/email/push preferences |
| /app/me/account | Advanced account/network/asset information |
| /app/me/privacy | Visibility and data request controls |

Public /pay/[token], /receipt/[token] and /invite/[token] expose minimal scoped information, high-entropy expiring revocable tokens (hashed at rest where appropriate), no private user IDs. Payment and invitation acceptance require separate authorization.

## Developer portal
| Route | Expected behavior |
| --- | --- |
| /developers | Technical overview and demo/live distinction |
| /developers/architecture | Trust-boundary diagrams |
| /developers/circuits | Configured circuits/status |
| /developers/circuits/[id] | Netlist, shape, vectors, processor link |
| /developers/playground | Local simulator separately labelled from real eval |
| /developers/contracts | Actual addresses/chain/verification links |
| /developers/transactions | Selected verified demo evidence |
| /developers/docs | Integration docs |
| /demo | Guided demo, explicit mode |

No future fiat routes exposed before implementation.

## Worker API

Existing endpoints stay compatible unless migration documented. All except explicitly public routes require verified subject and resource authorization. Target paths below are proposed contracts; align clients and tests if changed.

| Method and path | Contract |
| --- | --- |
| GET /health | Public minimal health |
| GET /v1/rates | Public rate-limited indicative FX, source/timestamp |
| POST /v1/quotes | Exact units and expiry |
| GET/PATCH /v1/profile | Subject profile |
| GET/POST /v1/contacts | Subject contacts |
| DELETE /v1/contacts/:address | Authorized removal |
| POST /v1/voice/transcribe | Bounded audio, locale/provider |
| POST /v1/voice/interpret | Validated intent, ambiguity |
| POST /v1/tapeout/evaluate | Read-only circuit, not authorization |
| POST /v1/voice/speak | Target locale-aware TTS |
| GET /v1/account | Target verified account/network |
| POST /v1/account/challenge | Target expiring ownership proof |
| POST /v1/account/register | Target signature/factory verification |
| POST /v1/payments/prepare | Target bound intent/idempotency |
| POST /v1/payments/submit | Target signed operation only |
| GET /v1/payments/:id | Target reconciled status |
| GET /v1/transactions | Target paginated history |
| GET /v1/transactions/:id | Target authorized detail |
| GET/POST /v1/requests | Target list/create |
| GET/PATCH /v1/requests/:id | Target status/revoke |
| POST/DELETE /v1/receipts/:id/share | Target share/revoke |
| GET /v1/public/pay/:token | Target public minimal request |
| GET /v1/public/receipt/:token | Target public minimal receipt |
| GET /v1/safety/policies | Target verified policy |
| POST /v1/safety/policies/prepare | Target user-signed policy action |
| GET/POST /v1/safety/guardians | Target list/invite |
| GET/POST /v1/safety/approvals | Target list/create bound request |
| POST /v1/safety/approvals/:id/respond | Target signed response |
| GET/POST /v1/recovery | Target list/initiate |
| POST /v1/recovery/:id/respond | Target authorize/cancel/execute by role |
| GET /v1/notifications | Target notification page |
| POST /v1/notifications/:id/read | Target mark read |
| GET/PATCH /v1/notification-preferences | Target preferences |
| POST/DELETE /v1/push-subscriptions | Target consent lifecycle |
| POST /v1/support | Target anti-abuse support entry |
| POST /v1/webhooks/:provider | Target verified callbacks where used |
| GET /v1/network/status | Target bounded public network status |

Cron/Queues handle scheduled indexing and reconciliation; not a public mutation endpoint. Client flags cannot become trusted policy inputs.
