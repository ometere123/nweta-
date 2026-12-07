# Presentation revamp (7 December 2026)

This revamp changes presentation only: copy, typography, CSS, original SVG illustrations, navigation presentation and status labels. No contract, circuit, authorization, signing, API, database, TapeSend, x402, network or settlement code changed. No blockchain transaction or expenditure was made.

## Design system
- **Tokens** (`frontend/app/globals.css`): radii are `--r-btn` 11px, `--r-in` 10px, `--r-card` 18px and `--r-panel` 24px. There is one shadow token and a `--warn` semantic colour.
- **Palette and type:** the oxblood, deep wine, amber, paper, sheet, ink, muted and border palette is unchanged, and so are the Newsreader display and Atkinson Hyperlegible Next typefaces.
- **Buttons:** rounded, with pressed, disabled and selected states.
- **Inputs:** rounded, with a hover state.
- **Components:** status dots, chips, eyebrow labels, cards, an agreement document, figures, steps, a glossary, closing links, rounded panels, verdicts, callouts, diagrams and terminals.
- **Mobile workspace:** a bottom navigation for Home, Pay, Agreements, Activity and You, with safe-area padding.
- **Status kinds:** `historical` (Demonstrated on mainnet) and `off` (Switched off).

## Original assets
`frontend/components/site/Art.tsx` holds every illustration:
- the hero agreement object;
- eleven spot illustrations;
- an ecosystem diagram.

All of them are local SVG. The Unsplash photographs, their credits and the `next/image` remote pattern are removed.

## Copy defects corrected
- The homepage terminal now quotes the real Claude Code transcripts instead of claiming no agreement account is deployed.
- The Agents steps are marked as demonstrated on mainnet instead of "not deployed".
- Developers lists five packages, including `@nweta/signer`.
- Protocol status separates historical mainnet operation, fork-only cases and today's switched-off settlement.
- The brake copy is per actor, and states that not every refusal latches.
- Workspace banners no longer imply that settlement has never been switched on.
- Revocation is attributed to the operator command.
- The Library separates the 28 designs from the six registered circuits.
- The 200px horizontal overflow on mobile `/agents/accept` is fixed.
- A revoked agreement shows a "Not active" notice.

## Evidence
- Before and after screenshots for 19 routes at 1440px and 390px are in `before/` and `after/`. The "before" set was taken from production.
- After the change, every captured route has zero horizontal overflow at both widths.
- Typecheck is clean.
- The unit tests pass: 39 of 39.
- The production build succeeds.
