# sp-site-design-harness — Architecture

A three-phase pipeline that takes a client engagement from raw brand material to a
developer-ready design system for a WordPress block theme. Each phase is an
independently usable skill; together they're packaged as one Claude Code plugin.

**Phases:** Research → Design → (partner picks a direction, `/iterate`) →
Prep for Handoff (DESIGN.md, the rest of the site, partner review, package)
**Out of scope:** actually building the WordPress block theme. html-to-block-theme
does that from the handoff package. This harness produces designs (HTML) and
design decisions, not theme code. One narrow exception: `/iterate` applies feedback to
an already-built theme after handoff (see §4b). It edits the theme but never
builds it.

---

## 1. Guiding decisions (from prior discussion)

- **Packaging:** a Claude Code plugin, not a single monolith skill and not loose
  unpackaged commands. Each phase stays its own skill (matches how the working
  pieces already function, avoids the monolith failure mode seen in
  `quick-site-poc`), but they ship together, versioned, with one shared project
  folder as the contract between them.
- **`consistent-high-quality-design` is Phase 2, kept close to as-is, renamed
  `create-design` in this plugin for simplicity.** Its
  DISCOVER→DEFINE→DELIVER engine, seed/risk-ladder variety mechanism, critique
  pass, and anti-slop audit are the actual "quality" differentiator in this whole
  system and nothing else reproduces them. It gets one addition: persisting its
  token output to disk (see §4).
- **`sp-design-system` and `quick-site-poc` are *not* adopted wholesale.** Both
  are earlier, single-direction pipelines whose own internal phase names
  (Research/Design/Development) collide with this harness's phases but mean
  something narrower. They're mined for mechanisms, not reused as pipelines:
  - Input Ledger (Used/Dismissed/Deferred/Unaccounted per input file)
  - Explicit/Inferred/Gap confidence tagging
  - `[Design]`/`[Development]`-tagged accessibility split
  - DESIGN.md schema (google-labs-code/design.md spec)
  - The hard-won lesson: author tokens straight into their destination file,
    never a `build/`/`handoff/` intermediate (caused divergence on a real
    engagement).
  - Their actual theme-building steps (authoring `theme.json`, block templates,
    WP handoff) are **not** carried into this harness — out of scope per above.
- **Standards docs are forked, not referenced live.** `design-standards.md` and
  `accessibility-standards.md` get copied into this plugin rather than pointed
  at `sp-design-system`'s copies. Accepted tradeoff: the two can drift over time
  and need manual re-sync, in exchange for not repeating the exact "one skill
  living in two places" bug that already bit a real engagement in
  `special-projects-quick-site-build-tool`.
- **Instruction Priority Order applies harness-wide**, not just at Dev Handoff:

  ```
  Accessibility standards > Explicit brand rules > Project brief
  > team design-standards defaults > Claude's own generalist judgment
  ```

  Phase 1 uses it to resolve conflicting inputs during normalization. Phase 2
  uses it when reconciling brief constraints against its own creative
  judgment. Phase 3 uses it (as it already did) for gap-filling DESIGN.md.
- **Phase 1 has no strict completion requirement.** More input produces more
  specific decisions later, but sparse or empty input must not block the
  pipeline — it proceeds with a fallback strategy (see §2) and surfaces what it
  had to guess at, rather than halting.

---

## 2. Phase 1 — Research (new skill)

**Goal:** gather everything that could meaningfully inform the build, and turn
it into a brief specific enough that Phase 2 makes project-specific decisions
instead of guessing — while still producing *something usable* when the input
is thin.

**Input:** whatever the user drops into `research/inputs/` — brand PDFs, style
guides, copy docs, existing graphics/photography/fonts, reference URLs,
moodboards, an existing `theme.json`, or nothing at all.

**Process:**
1. **Ledger.** Enumerate every file in `research/inputs/`. Each gets exactly one
   disposition: `Used` (names where it fed the brief), `Dismissed` (reason),
   `Deferred` (must point to a `BACKLOG.md` line), or `Unaccounted` (default
   state — a file the pipeline hasn't looked at yet). `Unaccounted` items are a
   hard stop **at this gate only** — nothing proceeds to normalization with an
   unexamined file — but an *empty* `inputs/` folder is not a stop condition.
2. **Normalize.** Map whatever was found into `research/brief.md`, covering:
   brand guidance, website goals, content/copy, existing assets (graphics,
   photography, fonts), things to avoid, references/project context. Every
   field is tagged `Explicit` / `Inferred` / `Gap`, same confidence system as
   the mined schema.
3. **Gap-check → questionnaire fallback.** If material gaps remain, ask **one
   batched set of questions** (capped — never trickled one at a time),
   grouped by brief section. If the user answers little, some, or none of it:
   proceed anyway. Unresolved `Gap` fields get an explicit fallback: a team
   design-standards default where one exists, otherwise flagged clearly in
   `brief.md` as "no input — Phase 2 will use creative judgment here," so
   Phase 2 knows it has license to make a real creative call rather than
   silently guessing.

**Output (`projects/<slug>/research/`):**
- `inputs/` — the raw dropped-in files, untouched
- `ledger.md` — one line per input file, disposition + reason
- `brief.md` — normalized brief: goals / audience / content / brand guidance /
  assets available / things to avoid / references, each field confidence-tagged

**Exit condition:** `brief.md` exists and every input file has a disposition
other than `Unaccounted`. Sparse content is allowed through; unexamined files
are not.

---

## 3. Phase 2 — Design (existing skill, light modification)

**Goal:** unchanged — turn the brief into N responsive, HTML-only homepage
concepts with real creative variety, strictly avoiding generic defaults.

**Modification to `consistent-high-quality-design`** (ported into this plugin
as `create-design`)**:**
- Before running its own ~4-question conversational intake, check for
  `research/brief.md`. If present, consume it directly as the brief and only
  ask clarifying questions for gaps `brief.md` itself flagged as unresolved —
  don't re-ask what Phase 1 already answered.
- If no `research/brief.md` exists (harness invoked standalone, or Phase 1
  skipped), fall back to its current ad-hoc intake unchanged.
- **New output requirement:** alongside each `directions/NN-<slug>.html`, also
  write `directions/NN-<slug>.tokens.md` — the same token list (type scale,
  palette with roles, spacing, radius, border/shadow strategy) it already
  produces in its chat response today, just persisted to disk. This is the one
  concrete gap the audit surfaced: today the design language exists only in
  conversation, and Phase 3 has nothing machine-readable to read.

**Everything else — the seed/risk-ladder variety mechanism, DISCOVER→DEFINE→
DELIVER, the critique subagent pass, deletion pass, anti-slop audit, browser
validation — is unchanged.**

**Output (`projects/<slug>/directions/`):**
- `NN-<slug>.html` × N — unchanged
- `NN-<slug>.tokens.md` × N — new
- `index.html` — nav/overview page, filling the shared house template at
  `skills/publish-design-options/templates/design-options-index.html` (see
  `skills/publish-design-options/templates/MANIFEST.md`) — required output of
  every run, same template `/publish-design-options` fills for the packaged
  version
- `assets/compare/NN-<slug>-desktop.jpg`, `-mobile.jpg` — full-page
  screenshots for the index's "Side by side" section, taken by
  `scripts/capture-compare.mjs` when there are 2 to 6 directions (added
  2026-12-16, DECISIONS). The same script runs on the staged options when
  `/publish-design-options` packages them

**Exit condition:** N directions built, validated in-browser, presented to the
user. The user (outside the harness, in conversation) picks one to carry
forward — the harness doesn't auto-select.

---

## 4. Phase 3 — Prep for Handoff (`prep-handoff` + `design-site-templates`)

Added 2026-10-13 (DECISIONS). The homepage options get a direction chosen;
the build needs a whole site. `/prep-handoff` is the harness command that
takes the chosen direction to a complete handoff, in resumable stages:

1. **Confirm** the direction with the user; write `.chosen-direction`.
   `directions/` freezes.
2. **DESIGN.md**: `dev-handoff` Steps 1–3 (below).
3. **The rest of the site**: `design-site-templates` designs the blog index
   (also serving archives and taxonomies), single post with comments, page,
   search and 404, plus state files, straight into `handoff/source/`. It
   designs from DESIGN.md's rules, reuses the homepage's components before
   inventing any, moves the homepage CSS into one shared
   `assets/site.css`, and keeps header and footer byte-identical so
   html-to-block-theme extracts them as template parts. The view filenames
   follow the WordPress template hierarchy for the same reason, except
   `home.html`, which is the front page's content and builds as a page.
   Fonts are copied into `assets/fonts/`, never loaded from a CDN. Notes go
   to `handoff/views.md`.
4. **Partner review**: `/publish-design-options` site-preview mode, then
   `/iterate` on `handoff/source/`.
5. **Package**: `dev-handoff` Step 4 writes `decisions.md`; a package check
   confirms every view loads, nothing points outside `source/`, no view
   loads a remote font, and every page has a content status entry.

`design-site-templates` is deliberately portable: its only required input is
a homepage file, and everything harness-specific is passed in by
`/prep-handoff`. Plan: `../sp-site-design-harness-plans/site-templates-plan.md`.

### `dev-handoff` (called by `/prep-handoff`, also usable on its own)

**Goal:** distill the *chosen* direction plus the full research context into
structured design decisions an AI agent can use to build a matching WordPress
block theme — including pages/interactions beyond the homepage mock. This
phase produces documents, not code.

**Input:** the chosen `directions/NN-<slug>.html` + its `.tokens.md`, plus
`research/brief.md`.

**Process:**
1. **Draft `handoff/DESIGN.md`** from the chosen direction's tokens file, in
   the google-labs-code/design.md schema, with the frontmatter and sections
   `references/handoff-package.md` § `DESIGN.md` gives it.
2. **Gap-fill against team standards.** Anything DESIGN.md needs that neither
   the chosen direction nor the brief specifies falls back to this plugin's
   forked `design-standards.md` — never an untethered aesthetic call at this
   stage.
3. **Accessibility gate (`[Development]`-tagged criteria only).** The
   `[Design]`-tagged criteria (contrast, sizing, rendered interactive states)
   were already effectively checked during Phase 2's polish pass; this gate
   covers what only shows up once real markup/interaction is described —
   ARIA/alt-text expectations, motion/reduced-motion behavior, heading order,
   focus order across pages. Hard stop until it passes.
4. **Write `handoff/decisions.md`** — the structured, agent-readable notes the
   separate downstream build system consumes: which pages/templates/patterns
   are implied beyond the homepage, any interactions described in the brief
   that the static mock couldn't show, and anything explicitly deferred.

**Output (`projects/<slug>/handoff/`):**
- `DESIGN.md` — token + prose spec, ready to feed a theme-build agent
- `decisions.md` — structured notes: implied pages, interactions, deferrals

**Explicitly not produced here:** `theme.json`, `style.css`, block templates/
patterns, or anything else the separate WP-build system is responsible for.

**Exit condition:** `DESIGN.md` passes the Development a11y gate and
`decisions.md` is complete enough for a build agent to start from it without
re-deriving decisions already made.

---

## 4b. Iteration (`iterate` skill)

**Goal:** apply feedback fast, without re-running the design engine.

**Cutover rule:** iterate on the HTML directions until the partner picks
one, then on the site views in `handoff/source/` until the theme is built,
then only in the built theme. Each stage freezes when the next begins, so
there are never two live sources to keep in sync.

| Phase | Edits | Authoritative | Kept in sync | Change log |
|---|---|---|---|---|
| Before a direction is chosen | `directions/NN-<slug>.html` | its `:root` block | `NN-<slug>.tokens.md` | `NN-<slug>.changes.md` |
| Chosen, before the build | `handoff/source/*.html` | `:root` in `handoff/source/assets/site.css` | `handoff/DESIGN.md` | `handoff/changes.md` |
| After the build | the block theme (path in `.theme-path`) | `theme.json` | `handoff/DESIGN.md` | `handoff/changes.md` |

**Levels:** each request is classified and the level stated in one line.
- **L0 direct edit** (token, copy, one property): minimal reads, edit, contrast
  check if a color changed. No screenshot, critic, or gates.
- **L1 local revision** (one section/component): edit, one targeted
  screenshot, craft-corrections check for that section only. No critic.
- **L2 new direction/concept**: routed back to `create-design`.

L0 speed depends on Phase 2's two-layer `:root` (raw palette plus role aliases
such as `--color-border`), so most swaps are one line.

---

## 5. Shared project folder (the contract between phases)

```
projects/<slug>/
  research/
    inputs/              raw dropped-in files
    ledger.md            Used / Dismissed / Deferred / Unaccounted per file
    brief.md             normalized brief, confidence-tagged fields
  directions/
    01-<slug>.html … NN-<slug>.html
    01-<slug>.tokens.md … NN-<slug>.tokens.md
    NN-<slug>.changes.md  /iterate change log, pre-handoff (created on first change)
    index.html
    assets/compare/       screenshots for the index's side-by-side section (capture-compare.mjs)
  handoff/
    DESIGN.md
    decisions.md
    views.md              designed views, shared chrome, content status (design-site-templates)
    source/               the site as HTML: home, views, state files, assets/ (site.css, images)
    changes.md            /iterate change log, after a direction is chosen
  .chosen-direction       the confirmed direction, written by /prep-handoff
  .theme-path             path to the built block theme, recorded by /iterate
  .design-template        template id chosen from skills/publish-design-options/templates/MANIFEST.md, so create-design and /publish-design-options agree without re-asking
  .spacefast/             created by publish-to-spacefast when directions are shared
```

`projects/<slug>/` is only a name for the project folder. Which folder it is
on disk is decided by `scripts/project-root.mjs`
(`references/project-folder.md`), and every skill runs it:

- in a project repository (one generated from
  `a8cteam51/a8csp-project-template`), `<repository>/design/`, so the package
  is at `design/handoff/`, where html-to-block-theme reads it. The script
  refuses a repository whose `.deployignore` does not withhold `design/`,
  because the repository is the site's `wp-content` and deploys as it is;
- a folder the user named;
- otherwise the git top level, else the working directory.

`.design-template` and `.spacefast/` sit at the top of that folder, so a
project keeps its template choice and its space wherever it lives.

Any phase can be entered independently against an existing `projects/<slug>/`
folder — e.g. re-running Phase 2 after Phase 1 already exists, or running
Phase 3 against a direction that was hand-picked without the harness at all.

---

## 6. Plugin layout

```
sp-site-design-harness/
  .claude-plugin/
    plugin.json
  skills/
    research-intake/          Phase 1 (new)
      SKILL.md
      references/
        ledger-schema.md
        brief-schema.md
    create-design/             Phase 2 (ported from consistent-high-quality-design, lightly modified)
      SKILL.md
      references/
        intake.md   gates.md   critique.md   typography.md
        polish.md   generated-media.md
    prep-handoff/              Phase 3 orchestrator
      SKILL.md
    design-site-templates/     Phase 3: the rest of the site (portable)
      SKILL.md
      references/
        view-specs.md
    dev-handoff/               Phase 3: DESIGN.md + decisions.md
      SKILL.md
      references/
        design-standards.md          forked from sp-design-system
        accessibility-standards.md   forked from sp-design-system
        design-md-schema.md
    find-font/                  ported from local-font-library
      SKILL.md
      references/
        consulting.md   classification.md
    scan-font-sources/           ported from local-font-library
      SKILL.md
      references/
        scanning.md
    publish-design-options/      ported from create-design (née consistent-high-quality-design)
      SKILL.md
      templates/
        design-options-index.html  the `deck` template, shared by create-design and publish-design-options
        MANIFEST.md                 template registry + token contract, incl. the side-by-side section
    iterate/                    fast revisions: directions, site views, theme
      SKILL.md
      references/
        levels.md
  scripts/
    project-root.mjs            which folder the project folder is (§5)
    capture-compare.mjs         screenshots and markup for the index's side-by-side section
    check-package.mjs           the handoff package check
  references/
    instruction-priority.md     the harness-wide priority order (§1)
    handoff-package.md          the package's specification, one file shared with fig-to-html and html-to-block-theme
  README.md                     directive: what this is, phase-by-phase, for a
                                 new user or PM picking this up cold
```

`local-font-library`'s catalog (`~/.claude/local-font-sources/`) stays external
and shared across projects, same as today — only the commands are bundled.
`publish-to-spacefast` stays a separate, independently-installed skill this
plugin depends on rather than vendors, since it's a general-purpose publishing
tool with no design-harness-specific logic to fork. It and Spacefast are
Automattic's own; `/publish-design-options` packages a folder to host
elsewhere when they are not there.

---

## 7. Open items for a follow-up pass (not blocking, noted for later)

- Whether `decisions.md`'s structure should be finalized against the actual
  TBD downstream build system once that system's expected input format is
  known — right now it's necessarily a best guess.
- Whether font-licensing checks (a recurring hazard noted in past engagements,
  e.g. EULA restrictions blocking a public git remote) belong as a standing
  Phase 1 ledger check rather than something surfaced ad hoc.
