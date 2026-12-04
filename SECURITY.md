# Security policy

Nweta is an experimental financial application. No version is currently designated safe for real funds. The protected vault and TapeOut integration require independent security review, verified deployment and a recovery strategy.

## Reporting a vulnerability

If GitHub private vulnerability reporting is enabled, use [Report a vulnerability](https://github.com/ometere123/nweta-/security/advisories/new). Otherwise request a private reporting channel from the repository owner without exposing exploit details in a public issue. There is no confirmed security email or response-time SLA.

Include the affected commit, impact, safe reproduction steps and mitigation suggestions. Do not test against accounts or infrastructure you do not control; use mock tokens or an authorized test environment.

## Secrets and data

Never commit API keys, private keys, recovery phrases, session tokens, keystore passwords or user financial data. Treat all NEXT_PUBLIC_ variables as public. Use encrypted local deployment wallets and Workers secrets. Redact logs, screenshots and issue attachments.

## Known release blockers

- Fixed-owner vault recovery and processor outage handling.
- Live TapeOut and X Layer verification.
- Production account abstraction and gas sponsorship.
- API rate limiting, abuse controls and durable reconciliation.
- Independent contract review, legal/privacy and accessibility validation.

See [deployment acceptance gates](docs/DEPLOYMENT.md) and [implementation status](docs/STATUS.md). Do not use real funds while these remain unresolved.
