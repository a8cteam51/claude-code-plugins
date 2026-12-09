# DESIGN.md Schema (google-labs-code/design.md spec)

What each section of `handoff/DESIGN.md` holds, in the schema used in
`sp-design-system`'s Step 7. The frontmatter, the sections and their order,
when a section may be omitted, and what the prose must do are in
`../../../references/handoff-package.md` § `DESIGN.md`, the package's one
specification. `SKILL.md` describes the *process* that fills it.

## Section order (fixed)

1. **Overview** — aka Brand & Style. Project/brand name, personality/voice,
   industry/audience context.
2. **Colors** — palette with roles (not just hex values — which token plays
   which role), status/semantic colors, dark-mode variants if applicable.
3. **Typography** — font family per role (heading, body, label/caption,
   display), size per role, weight and letter-spacing intent.
4. **Layout** — aka Layout & Spacing. Spacing scale, grid/column system,
   content width/max-width.
5. **Elevation & Depth** — aka Elevation. Shadow style, or the border-based
   alternative if that's the convention instead.
6. **Shapes** — border-radius convention, signature shape motifs.
7. **Components** — button variants and states, card/container conventions,
   input/form field conventions, navigation conventions.
8. **Do's and Don'ts** — explicit negative constraints, explicit positive
   non-negotiables.

## Confidence carries forward

Tokens drafted from the chosen direction's `.tokens.md` file are effectively
`Explicit` (they were rendered and validated in Phase 2). Tokens gap-filled
from `design-standards.md` should say so in the prose (e.g. "no brand
spacing scale was specified; using the team default 4px-based scale"), the
same way `research/brief.md` tags fields — so a reader of DESIGN.md can tell
a real design decision from a team-default fallback.

## What this schema is not

This is the schema for the *document*, not a build tool. Nothing here
implies running `npx @google/design.md lint` or `export` — those are
`sp-design-system`'s Development-phase tooling, tied to a WordPress
block-theme build this harness does not perform. `dev-handoff`'s own
accessibility gate (see `SKILL.md`) is a manual review against the forked
`accessibility-standards.md`'s `[Development]`-tagged criteria, not an
automated lint run.
