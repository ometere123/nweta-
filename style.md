# Nweta visual authority

Nweta: Money on your terms. The wordmark is always "Nweta", capital N, never lowercase. No green anywhere in the identity.

Nweta is programmable financial agreement infrastructure for three first-class audiences: people (including elderly users and people with different literacy and accessibility needs), autonomous agents, and developers. Marketing pages and workspaces differ in composition but share every token below.

## Directions considered

| Direction | Idea | Verdict |
|---|---|---|
| **A. Printed Matter** | A financial broadsheet: oxblood ink on paper, serif display, hairline rules, ledgers and numbered clauses. | **Chosen.** It extends the established identity, reads as serious and humane, and sets Nweta clearly apart from dark crypto dashboards. Agreements are naturally documents. |
| B. Civic Signage | High-contrast wayfinding, oversized sans and blocks of colour. | Very accessible but impersonal. It loses the editorial warmth and makes agent and developer surfaces feel bureaucratic. |
| C. Instrument Panel | Deep oxblood dark mode, mono type and diagrams first. | Credible for developers but alienates ordinary users, and drifts toward the generic Web3 look that Fusebox already occupies. |

Direction A's developer surfaces borrow C's restraint: monospace for addresses, bits and code only.

## References (principles reinterpreted, nothing copied)

- **Fusebox** https://fusebox-xlayer.vercel.app/
  - Strengths: an immediate no-wallet demo, a stepwise payment trace showing which check said no, a one-line MCP install, and real circuit IDs on the homepage.
  - Nweta's answer: an agreement-first scenario walk-through in plain language, backed by a live root-circuit call, with the technical view behind disclosure. Their neon-on-black, bracketed mono type and 3D object are not used.
- **Fonts In Use, Newsreader** https://fontsinuse.com/typefaces/219867/newsreader
  - The serif is used here as a working text face for long-form editorial, not as decoration. Nweta uses it for display headings and agreement clauses only.
- **SiteInspire** https://www.siteinspire.com
  - Editorial and finance sites there are calm because they use asymmetric splits, generous measure and lists in place of card grids. Nweta's landing alternates split compositions with full-measure ledgers.
- **Realtime Colors** https://realtimecolors.com
  - Used to check the oxblood, paper and amber triad at text, primary and accent roles. Amber is never used for text on paper, because it fails contrast.

Component behaviour is modelled on accessible primitive patterns (shadcn/ui and Radix semantics: dialog focus trap, Escape to close, `aria-expanded`), implemented by hand in CSS and React. No external component code was copied.

## Tokens

| Token | Value | Use |
|---|---|---|
| `--brand` oxblood | #682B35 | Primary actions, wordmark, key figures |
| `--deep` | #421E26 | Hover, dark bands |
| `--paper` | #F7F1E7 | Page canvas |
| `--sheet` | #FFFBF5 | Raised surfaces, inputs |
| `--ink` | #25201D | Body text (15.8:1 on paper) |
| `--muted` | #675C54 | Secondary text (5.9:1 on paper) |
| `--rule` | #CFC1B4 | 1px rules and borders |
| `--accent` amber | #E7A768 | Highlights on dark bands only, never text on paper |
| `--focus` | #243CB5 | 3px focus ring, 3px offset |
| `--ok` | #2F4F6F | "Allowed" status, ink blue, not green |
| `--error` | #9E2833 | Errors, always with a text label |
| `--wash` | #EDE1D4 | Callouts |

Status is never shown by colour alone: every state has a word ("Allowed", "Refused", "Simulation", "Live on mainnet").

## Typography

- **Display:** Newsreader (Google Fonts, SIL OFL), weights 400 and 500, optical sizing on. Used for h1–h3, the wordmark and large figures.
- **Interface and body:** Atkinson Hyperlegible Next (Braille Institute, SIL OFL), weights 400, 600 and 700. Its letterforms are designed to be told apart (I l 1, O 0), which matters for amounts and for low-vision users.
- **Code and bits:** `ui-monospace, SFMono-Regular, Menlo, Consolas`.
- Fonts are self-hosted at build time by `next/font`, with `display: swap` and size-adjusted fallbacks. Verify loading in production with `document.fonts.check('16px "Atkinson Hyperlegible Next"')`.

| Role | Size | Line height | Weight |
|---|---|---|---|
| Hero | clamp(44px, 7vw, 96px) | 0.98 | 400 Newsreader, −0.035em |
| h1 | clamp(36px, 5vw, 60px) | 1.04 | 400 Newsreader |
| h2 | clamp(28px, 3.2vw, 42px) | 1.1 | 400 Newsreader |
| h3 | 21px | 1.25 | 600 Atkinson |
| Lede | 20px (19 on mobile) | 1.5 | 400 |
| Body | 17px | 1.6 | 400 |
| Small and secondary | 14px | 1.5 | 400, muted |
| Label | 15px | 1.4 | 600 |
| Figures | tabular-nums everywhere amounts appear | | |

Large-text preference: body text goes to 21px and controls to 20px.

## Space, grid and widths

- **Spacing scale:** 4, 8, 12, 16, 24, 32, 48, 64, 96 (px).
- **Widths:**
  - Marketing: 1200px.
  - Workspace: 1040px. The main column is 680px, with an optional 300px aside.
  - Reading: 720px.
- **Grid:** 12 columns on desktop, 6 on tablet and 4 on mobile, with a 24px gutter (16px on mobile).
- **Breakpoints:** 600px and 900px, plus 1200px for the marketing maximum. Test from 320px to 1440px.
- **Radii:** 2px on controls, 4px on panels, 999px only on status pills. There are no large rounded containers.
- **Borders:** 1px `--rule`. Emphasis uses a 3px left rule in `--brand`. There are no shadows except a 1px offset on dialogs.

## Components

- **Buttons:**
  - Primary: oxblood fill with sheet text.
  - Secondary: 1px oxblood outline.
  - Quiet: text with an underline.
  - Height is at least 48px (44px for inline), padding 12px by 20px, weight 600.
  - States: hover goes to `--deep`; disabled is 55% opacity; busy shows a label change ("Checking…") and `aria-busy`.
- **Form controls:**
  - Visible label above every field.
  - 48px height, `--sheet` fill, 1px `--muted` border, 2px radius.
  - Hint text sits below in muted 14px. Errors are tied to the field with `aria-describedby`.
- **Navigation:**
  - Public header: wordmark, then grouped links (For people, For agents, For developers, Proof), then Sign in and the primary "Open Nweta".
  - Mobile uses a full-height `dialog` menu: focus goes to the close button, Escape closes it, focus returns to the trigger, the background doesn't scroll, and links close the menu.
  - Workspace navigation is a short tab set: Home, Pay, Agreements, Activity, You.
- **Lists and ledgers:** ruled rows with the label on the left and the value right-aligned in tabular figures. Use these in place of cards wherever content is a list.
- **Tables:** real `<table>` with `<caption>`, left-aligned text, right-aligned numbers and a horizontal scroll wrapper on mobile.
- **Dialogs and menus:** native `<dialog>` with a 1px border, an 8% ink backdrop and a 160ms fade.
- **Status:** a text pill with a small square marker (no dots or glows). The kinds are Live on mainnet, Simulation, Fork-tested, Draft, Not deployed and Requires sign-in.
- **Loading, empty and error states:**
  - Loading: `role="status"` text ("Asking X Layer…"). No spinners longer than a line.
  - Empty: one sentence plus the next action.
  - Error: `role="alert"`, a plain-language cause and a retry control.
- **Focus:** a 3px `--focus` outline at 3px offset, never removed.

## Photography

- Use documentary, natural-light photographs of real people using money and technology in everyday settings: markets, homes, small shops.
- Only Unsplash License photographs, hotlinked through `images.unsplash.com` as Unsplash requires, with a visible credit (photographer and Unsplash) in the caption. Each one is recorded in `docs/IMAGE-CREDITS.md`.
- The pictured people are not customers and must never be presented as such. Captions describe scenes, not testimonials.
- Photographs appear on public storytelling surfaces only, never inside transactional workspaces.
- Treatment: no filters or duotones. Crop with `object-fit: cover`, keep a 3:4 portrait or 4:3 landscape ratio, and give every image a meaningful alt text.

## Motion

- 120–200ms ease-out for button feedback, menu and dialog fades, and the decision-trace reveal.
- No parallax, scroll hijacking, floating objects or entrance sequences.
- `prefers-reduced-motion` removes all transitions.

## Banned patterns

- Gradients, glassmorphism, glowing orbs and neon.
- Bento and repeated three-card grids.
- Decorative stat counters, fake testimonials, fake user numbers and partner logos.
- Uppercase tracked eyebrows on every section.
- Emoji icons and mixed icon sets.
- Large rounded containers, dark crypto-dashboard styling, and green of any kind.
- Placeholder pages and dead buttons.
- Technical jargon in ordinary payment flows.

## Accessibility (WCAG 2.2 AA)

- Contrast is at least 4.5:1 for text and 3:1 for UI.
- Targets are at least 24px, with 44–48px preferred.
- Full keyboard paths, visible focus, and a skip link.
- Correct landmarks and heading order, live regions for asynchronous results, and form errors announced.
- The site works at 320px and supports 200% zoom.
- Large text and spoken review are available as preferences.
- No claim of conformance is made without an audit. Automated axe checks are not an audit.
