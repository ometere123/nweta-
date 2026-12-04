# ADR-003: deterministic adapters and live gates

Status: implemented.

Missing provider credentials do not remove code paths. The Worker exposes typed provider boundaries for FX, intent interpretation and account abstraction. Local mode uses explicitly labelled deterministic rates and typed intent parsing. Live mode refuses to claim settlement, speech or sponsorship when the corresponding provider configuration is missing. Tests use deterministic adapters and never contact real user accounts, providers or funded networks.

The frontend remains clearly marked `DEVELOPMENT DEMO · NO REAL FUNDS` when live mode is not fully configured. A demo confirmation only updates local demo state. Live payment submission requires a verified authenticated subject, a server-side intent, a fresh quote, an idempotency key and a configured UserOperation adapter.
