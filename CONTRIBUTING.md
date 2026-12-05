# Contributing to Nweta

Nweta is an accessibility-first financial application in development. Contributions should protect user autonomy and preserve the agreed architecture: Next.js on Vercel, Hono on Cloudflare Workers, Supabase PostgreSQL (no D1), TapeOut and X Layer.

## Before making changes

Read [README.md](README.md), [style.md](style.md), [implementation status](docs/STATUS.md) and [security guidelines](SECURITY.md). Open an issue to discuss substantial architectural changes. Contributions to the project's original software are expected to be compatible with its [MIT License](LICENSE); respect third-party license terms. Read [AGENTS.md](AGENTS.md) and [ACCEPTANCE.md](ACCEPTANCE.md) for the engineering mandate and gates.

## Workflow

1. Develop directly on `main`.
2. Follow the existing setup instructions. Keep secrets in ignored local environment files.
3. Make focused changes, including tests for successful and failed flows.
4. Run type checks, frontend unit and browser tests, backend tests, circuit verification and Foundry tests as appropriate.
5. Record the user impact, tests and limitations, then push the verified commit to `main`. Set both Git identities to PAPITO <45469370+ometere123@users.noreply.github.com> and omit co-author trailers.

Do not mix unrelated visual and contract changes. Avoid force-pushing shared branches. Changes to contracts, authentication, recovery, payment authorization or monetary calculation require explicit security review.

## Design and accessibility

Use the exact name **Nweta**, no green brand palette, and follow style.md. Avoid generic dashboard templates, gratuitous animation and invented claims. Verify responsive layout, keyboard access, visible focus, reduced motion, readable labels and error states. Add screenshots of actual changed screens when possible; identify mockups as such.

## Financial integrity

Keep real settlement distinct from demo behavior and indicative exchange values. Never allow AI output to authorize a transfer. Keep precise monetary arithmetic, explicit user review and contract-enforced rules. A feature lacking credentials should fail honestly rather than silently simulate a live result.

## Definition of done

A change must include implementation, configuration documentation, relevant tests, loading/error states and an accurate status update. Passing mock tests does not certify live provider compatibility or independent audit readiness. Never commit deployment secrets or personal financial information.

## Reporting bugs

Use [GitHub Issues](https://github.com/ometere123/nweta-/issues) for ordinary issues. Include commit SHA, environment, reproduction steps and expected versus observed behavior. See SECURITY.md for vulnerabilities.
