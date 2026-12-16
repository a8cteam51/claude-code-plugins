# DECISIONS

Append-only log. Don't rewrite history here — add to it.

## 2026-09-17 — Initialize git repo now, on `main`

The project had accumulated real content (skills, commands, docs) with no
version control. Initialized with `git init`, default branch `main`, before
any further changes, so that future work has history and a diffable base
instead of continuing to edit an untracked directory.

## 2026-09-17 — Add STATUS.md / DECISIONS.md / BACKLOG.md at repo root

The project was missing the three living state files the engineering-principles
skill requires for every project. Added them retroactively, backfilled from the
existing README/ARCHITECTURE rather than starting from a blank state, so the
repo's first commit already carries recoverable project state.

## 2026-09-16 — Package as a Claude Code plugin, phases stay independent skills

Considered: one monolith orchestrator skill, or loose unpackaged commands. Chose
a plugin bundling three separately-invokable skills (`research-intake`,
`create-design`, `dev-handoff`) sharing one `projects/<slug>/` folder as the
contract between them. Reason: each phase already worked independently before
this project existed, and the monolith shape was the specific failure mode
observed in the earlier `quick-site-poc` prototype (bespoke, hardcoded to one
client, unmaintainable). A plugin ships them together, versioned, without
forcing them into one file.

## 2026-09-16 — Rename `consistent-high-quality-design` to `create-design`

Ported near-verbatim (its DISCOVER→DEFINE→DELIVER engine, seed/risk-ladder
variety mechanism, and critique/anti-slop machinery are the actual quality
differentiator and were not reworked). Renamed only for consistency with the
other two phase-skill names in this plugin (`research-intake`, `dev-handoff`).

## 2026-09-16 — Mine `sp-design-system` and `quick-site-poc`, don't adopt either

Both are earlier, single-direction, end-to-end pipelines whose own internal
phase names (Research/Design/Development) collide with this harness's phase
names but mean something narrower — neither produces N real directions to
choose between, and both bundle the WordPress theme-build step this harness
explicitly excludes. Reused as mechanisms instead: the Input Ledger
(Used/Dismissed/Deferred/Unaccounted per input file), Explicit/Inferred/Gap
confidence tagging, the `[Design]`/`[Development]`-tagged accessibility split,
the DESIGN.md schema, and the lesson that tokens must be authored straight into
their destination file, never a `build/`/`handoff/` intermediate (a real past
engagement hit token divergence doing that).

## 2026-09-16 — Fork `design-standards.md` / `accessibility-standards.md`, don't reference `sp-design-system` live

Accepted tradeoff: the two copies can drift and need manual re-sync, in
exchange for not repeating the "one skill living in two places" bug that
already caused a stale-skill near-miss on a real `sp-design-system` engagement
(global `~/.claude/skills/` copy vs. the repo-vendored copy diverging).

## 2026-09-16 — Instruction Priority Order applies harness-wide, not just at Dev Handoff

`Accessibility standards > Explicit brand rules > Project brief > team
design-standards defaults > Claude's own generalist judgment` — originally
only used by `sp-design-system` for DESIGN.md gap-fill. Extended to govern
Phase 1's conflicting-input resolution and Phase 2's brief-vs-creative-judgment
calls too, so all three phases resolve conflicts the same way.

## 2026-09-16 — Dev Handoff stops at `DESIGN.md` + `decisions.md`; theme-build is out of scope by design

Unlike `sp-design-system`, which continues through authoring `theme.json`/
`style.css`/block templates and handing off to a WP build tool directly, this
harness's Phase 3 stops at structured design documents. The actual WordPress
block-theme build happens in a separate, external, TBD system this harness
hands off to — building it here would duplicate work already planned
elsewhere and expand this project's scope well past "design decisions."

## 2026-09-17 — Craft-corrections log (principles), not stricter per-issue rules

A first full pipeline run (research-intake → create-design → dev-handoff, in
throwaway test project `harness-test-1`) produced three complete, correctly
risk-tiered directions that each still had a subtle "reads as broken, not
intentional" issue — e.g. a sticky header's 1px top border sitting flush
against the viewport top with no gap, reading as a rendering glitch rather
than a deliberate border. Not an accessibility or responsive-rule violation;
a judgment call a trained designer's eye catches. Considered codifying a
literal rule (e.g. "top borders need Npx offset from viewport edge") and
rejected it: narrow rules like that risk misfiring in other contexts and
constraining the design space in unintended ways, and each direction's issue
in this test was different in kind, not a repeat of the same bug. Instead
added `skills/create-design/references/craft-corrections.md` — a living log
where each entry is forced into four fields (Symptom observed / Why it read
as unintentional / Generalized principle / Not a rule because), consulted as
advisory judgment by the critic and craft passes, not as a mechanical check.
The "Not a rule because" field (a required counterexample) is the specific
defense against the log calcifying into a rulebook over time. Full design
plan: `~/.claude/plans/okay-so-i-ve-just-shimmering-sun.md`.

## 2026-09-17 — Add mandatory re-validation after critique-revision and deletion pass

Same audit that surfaced the craft-corrections gap also found `create-design`
had no required re-screenshot after the critique-driven revision or the
deletion pass — so a bug introduced or left behind late in DELIVER had no
guaranteed re-check before shipping. Added two new required DELIVER steps:
a targeted-by-default re-validation after critique/revision (full re-run only
if the revision was structural), and an always-full re-validation after
deletion (deletion's effects are non-local — orphaned spacing, broken
alignment, stranded states — unlike a localized revision).

## 2026-09-17 — Rejected: promote critique/polish into a standalone "Design QA" phase

Considered adding a fourth pipeline phase (Design QA) between Design and Dev
Handoff to give QA more visibility. Rejected: this harness's phases are
artifact-transformation boundaries (brief → directions → DESIGN.md), not
quality gates; the critique/polish loop is iterative and tightly coupled to
the build itself, so detaching it into a separate phase would break the fast
screenshot→critique→revise→re-screenshot cycle; today's QA runs per-direction
before selection, which a single post-selection phase would weaken; and
Gate 5 already serves as the final pre-completion checkpoint a QA phase would
otherwise duplicate. Instead added one documentation-only line in
`create-design/SKILL.md` naming DELIVER steps 1-3, 5, and 6-9 as one connected
QA pass, for visibility without the structural cost.

## 2026-09-17 — Migrate find-font/scan-font-sources/publish-design-options into skills/

Moved these three from the flat `commands/*.md` layout into
`skills/<name>/SKILL.md` directories (each with its supporting reference/
template files alongside it), and updated `plugin.json` to list them under
`skills` instead of `commands`. Current Claude Code plugin conventions favor
`skills/` for everything; `commands/` still works but is the older pattern,
and this plugin already used `skills/` for its three main phases. Invocation
is unchanged — each is still triggered as `/find-font`, `/scan-font-sources`,
`/publish-design-options`. `classification.md` and `consulting.md` now live
under `skills/find-font/references/`; `scan-font-sources/SKILL.md` and
`create-design/SKILL.md` reference them/the templates across the sibling
skill directory rather than a shared top-level folder.

## 2026-09-25 — Iterate in HTML until sign-off, then in the theme; HTML frozen after handoff

Partner feedback comes in two stages: "which design and how it looks," then
"does it work as a real site." HTML is the cheapest place for the first
(single file, instant reload, same Spacefast link republished). Real content,
inner pages, and block behavior only exist in the theme. Iterating in both at
once would create two drifting sources, the same class of bug as the
`build/` intermediate that hurt a past engagement. So: iterate on the HTML
until the partner signs off, hand off, then iterate only in the theme, with
the HTML frozen as a reference.

## 2026-09-25 — Add a lightweight `/iterate` skill instead of routing feedback through `create-design`

Small requests ("change the border color") were triggering create-design's
full engine (references, critic subagents, gates, full re-validation), which
was slow and unnecessary. Added `/iterate` with three levels: L0 direct edit
(no critic, gates, or screenshot; contrast check only if a color changed), L1
local revision (one targeted screenshot plus a craft-corrections check for
that section only), and L2 routed back to create-design. create-design's
description now points small changes to `iterate` so the heavy engine doesn't
trigger for them. After handoff `/iterate` edits the built theme and syncs
`DESIGN.md`. That's a deliberate, narrow exception to "the harness doesn't
touch theme code": it applies changes, it never builds.

## 2026-09-25 — Two-layer role tokens in `:root`; CSS authoritative over `.tokens.md`

Past direction files had a `:root` block, but it was palette-named (`--sage`,
`--stone`) with no role aliases, so "change the border color" meant finding
every usage. create-design now writes raw palette values plus role aliases
(`--color-border`, `--color-text`, etc.), and component CSS uses only the
aliases, with no hex outside `:root`. Considered dropping `.tokens.md` in
favor of the CSS alone; kept it because dev-handoff reads it and the prose
roles are useful. Instead the CSS is authoritative, `/iterate` updates both
in the same edit, and dev-handoff reconciles them with the CSS winning.


## 2026-10-08 — Integrate with html-to-block-theme through a versioned design package

The harness's handoff and h2bt's input never met: dev-handoff writes
DESIGN.md + decisions.md for a "TBD" builder, and h2bt reads only a folder of
HTML and re-infers everything. Chose a versioned "design package" contract
that h2bt specifies and owns (the consumer defines its input) and the harness
conforms to, kept generic so other upstreams can emit it. Considered having
the harness own the spec; rejected because it would couple h2bt to this
harness specifically. Plan and milestones: `docs/plans/h2bt-integration.md`.
Baseline is GitHub trunk of both plugins; experiment branches are out of
scope until merged.

## 2026-10-08 — Palette slugs follow the team project template

Three vocabularies were in play: `contrast/base/accent` (design-standards.md,
from an earlier team build), the design's own CSS variable names (h2bt), and
`canvas/surface/ink/accent` (`a8cteam51/a8csp-project-template`). Chose the
template's, because that's what new team sites start from and its CI
enforces. design-standards.md gets aligned in M1.

## 2026-10-08 — Bring h2bt's maintainer in after the M0 baseline

h2bt is maintained by TommusRhodus. Engage after M0 so the conversation
starts from a measured gap list rather than a proposal, and before M2 so the
contract is agreed before either side builds to it.

## 2026-10-08 — Simplify the handoff contract to the files we already make

Revises the "versioned design package" entry above. After M0 the planned
`manifest.json` and `tokens.json` looked like duplication: DESIGN.md
frontmatter already carries the tokens, and a second copy would drift (the
same bug class as `:root` vs `.tokens.md`). The contract is now DESIGN.md
(defined frontmatter keys, team slugs as color keys), decisions.md (fixed
sections incl. required fixes, real IA, content status), and `handoff/source/`
(the chosen HTML plus assets). h2bt's side is one rule: read those docs in the
blueprint when present, and they outrank inference. Motion tiers, a package
validator, and a separate build ledger moved to BACKLOG.

## 2026-10-08 — Plans live outside the repo

This repo is published into `a8cteam51/claude-code-plugins`, and plans aren't
plugin content. The integration plan and M0 report moved to
`../sp-site-design-harness-plans/` (local git, no remote), the same pattern as
the talks folder. The h2bt maintainer is briefed through GitHub issues rather
than these docs.

## 2026-10-13 — Design the rest of the site in the harness, as HTML, before the build

The harness stopped at homepage options, so html-to-block-theme shipped
starter templates for every other view (M0). Considered having h2bt derive
those views from the homepage; chose to design them here instead, because
deciding how a design language carries over to a post or a 404 is design
work the harness's critique and craft checks are built for, and h2bt already
accepts a multi-file HTML set and classifies each file. v1 views: home, page,
single (with comments), index (also serving archives and taxonomies),
search, 404, plus state files for the comment and no-results states. Plan:
`../sp-site-design-harness-plans/site-templates-plan.md`.

## 2026-10-13 — A portable skill plus a harness command

`design-site-templates` does the design work and needs only a homepage file,
so it's usable outside the harness. `/prep-handoff` does the
harness-specific orchestration: confirm the choice, DESIGN.md, the
templates, partner review, packaging. dev-handoff stays a skill that
`/prep-handoff` calls in two parts, rather than being merged into it, so
nothing is duplicated and it still runs on its own.

## 2026-10-13 — The freeze point moves; templates are authored in `handoff/source/`

Revises 2026-09-25's cutover. `directions/` freezes when a direction is
confirmed (`.chosen-direction`), `/iterate` then works on
`handoff/source/` through partner review, and that freezes once a theme
exists. The views are written straight into `handoff/source/` rather than a
working folder that gets copied, for the same reason tokens are authored
into their destination file: one copy can't drift.

## 2026-10-13 — One shared stylesheet, byte-identical chrome

`design-site-templates` moves the homepage's `<style>` into
`assets/site.css`, linked by every view, so the set has one `:root` and a
token change is one edit. It verifies the homepage renders the same
afterward. Header and footer stay byte-identical across views so h2bt
extracts each as one template part; a homepage header that overlays its hero
gets a second, solid header for inner views.

## 2026-10-13 — State variants are separate `<view>--<state>.html` files

A static file shows one state. Showing "no comments yet" or "no results"
inside the main file would put demo labels into the build. Separate state
files keep each file realistic; the notes say they fold into the parent
template. Whether h2bt handles them without help is checked in S4.

## 2026-10-13 — Site preview uses the same Spacefast space and house template

Partners review the site before the build. `/publish-design-options` gets a
site-preview mode: the views go under `site/` (the set's own `index.html` is
the blog index), with the house template as the overview at the root, and
it publishes a new version to the project's existing space so the partner's
link doesn't change. The template gained `{{TITLE}}`, `{{TITLE_LOWER}}`,
`{{HEADLINE}}` and `{{NOUN}}` tokens so it can say "Site preview" and
"views".

## 2026-10-16 — Critic findings that contradict DESIGN.md go to the user

In the S3 test run the critic asked for colour beds behind reading-page
titles, which DESIGN.md rules out ("keep reading pages quiet"). Acting on it
would let an isolated critic overrule the written design system. Now the
critic is told which DESIGN.md rules are fixed, and any finding that
contradicts DESIGN.md or the approved homepage is recorded as a decision for
the user rather than applied.

## 2026-10-29 — Every real page in the sitemap gets its own HTML file

The S4 build showed html-to-block-theme builds only what the HTML shows.
`design-site-templates` designed a fixed set of templates and sent the nav's
other pages (FAQ, Contact & Locations) to `page.html`, so the IA existed only
as prose in `decisions.md` and those pages were never built. Now Step 0 lists
every destination (nav, footer, calls to action, the brief's IA and content
inventory) as a sitemap row of one of three kinds: a template view, a page
(its own `<slug>.html` with real content, even when it reuses the page
layout), or external (booking, social; a link, no file). Destinations the
inputs defer (here, "referrals to friendly organizations") are recorded, not
dropped. `prep-handoff` Stage 5 fails a package where a sitemap page has no
file or any view links to `page.html`, and `dev-handoff` no longer files
named inner pages away as deferrals. Considered: letting html-to-block-theme
read the IA from `decisions.md`; rejected for now, because the HTML is the
one input every builder reads and the partner reviews.

## 2026-11-02 — The handoff matches what html-to-block-theme 0.10.0 builds

html-to-block-theme 0.10.0 (claude-code-plugins#24) reads `DESIGN.md`,
`decisions.md` and `views.md` from the folder above `source/`, folds
`<view>--<state>.html` into its parent, sets the posts page, and copies the
content status into its report. The harness changes what that exposed, and
leaves those to h2bt rather than repeating them:

- **No comment form error state.** `single--no-comments.html` asked for an
  error summary and `aria-invalid` fields after an empty submit. Core's
  fields are `required`, so the browser stops that submit, and a rejected
  one ends in `wp_die` (`wp-comments-post.php`). The state could never
  appear on the site. The file is now only "no comments yet". The rule that
  form states don't change a field's size stays.
- **Facts a visitor acts on are never invented.** Hours, phones, addresses,
  prices, staff names and credentials, and FAQ claims come from the brief,
  are asked for in Step 0, and are otherwise left out or obviously fake
  (555 numbers). Realistic sample copy stays for everything else. The
  content status lists every placeholder string, image and `#` link per
  page, because h2bt's report is only as complete as that list, and Stage 5
  fails a page without an entry.
- **Fonts ship as files.** h2bt requires local fonts and has no step to
  fetch them, so `design-site-templates` Step 3 copies them into
  `assets/fonts/` with their licences and drops the CDN links, under
  create-design's licence gate. Stage 5 fails a view that loads a remote
  font.
- **`/iterate` after the build goes through `change-built-theme`.** After a
  build, page copy and images live in the database and media library, so
  editing patterns and `theme.json` misses them, and nothing ran h2bt's
  audit afterward. Theme-only L0 edits stay direct, with the audit once per
  batch.
- **Repeating content is flagged, not modelled.** Events, team members or a
  shop have no sitemap kind. Rather than add a view type, Step 0 flags them
  and asks, and `views.md`'s Open items says the page is a static sample
  and the build decides the listing. The larger work stays in BACKLOG.
- `home.html` keeps its name. view-specs no longer claims every filename
  follows the hierarchy: `home.html` is the front page's content and builds
  as a page.

## 2026-12-08 — `claude-code-plugins` is the source of truth

The plugin was developed in a standalone repository and mirrored into
`a8cteam51/claude-code-plugins` with `git subtree`, one sync pull request at a
time. The plugin's owner has confirmed that `claude-code-plugins` is now its
source of truth: changes are branches and pull requests there, like every
other plugin in it.

`MAINTENANCE.md` no longer describes a sync. In earlier entries here and in
`STATUS.md`, "this repo", `main` and the sibling folders (`../…-plans/`,
worktrees) are the former standalone repository.

## 2026-12-08 — In a project repository the project folder is `design/`

A project repository (one generated from `a8cteam51/a8csp-project-template`)
is the site's `wp-content` and deploys as it is. The scope-root rule (an
explicit path, else the git top level, else `$PWD`) put `research/`,
`directions/` and `handoff/` at its top level, where a deploy would publish
them. fig-to-html and html-to-block-theme had already settled on
`<repository>/design/`, with `design/handoff/` as the package
(claude-code-plugins#38), and the template's `.deployignore` withholds that
folder. The harness now writes there too, and a script
(`scripts/project-root.mjs`) decides it, so the place does not depend on how
a request was worded or on the session's directory. Outside a project
repository the old rule stands.

Considered leaving the rule as prose in each skill. Rejected: six skills
stated or assumed it separately, and the check that `.deployignore` withholds
`design/` has to run before anything is written.

Not decided: whether `research/` and `directions/` are committed to the
project repository with `handoff/`. Nothing in the harness commits.

## 2026-12-08 — Publishing is optional; the package is not

`/publish-design-options` depends on Spacefast and on the
`publish-to-spacefast` skill, both Automattic's own. Someone outside
Automattic could not run it at all, though staging, the link audit and the
browser check need neither. Those steps now run without Spacefast and end
with a folder to host elsewhere. The command still never publishes
anonymously and never publishes to another service for the user.

The private repository and the internal handbook addresses cited in
`design-standards.md` and `accessibility-standards.md` are no longer named:
this repository is public, and both files already carried the values.

## 2026-12-16 — The critic scores the design alone, and a judge compares versions

The critic's score sat at 6 or 7 whatever the page looked like. A test on
the Pompeii Ventures Strata page showed two causes. Four critics gave the
original 5, 6, 6 and 6, and two rounds of revision moved the average only
from 5.75 to 6.5, while a critic shown the original and the second revision
side by side gave them 5.5 and 7.5. Every critic in every round also marked
the page down for stock-looking photography, a track record with no detail
and a team with no names, which no revision of the page can supply.

Two changes. The critic is told what material the project has, sorts its
findings into design findings and material findings, and gives a design
score that counts only the first. The material findings go to the user as a
list to ask the partner for. And a second subagent, the comparison judge,
is shown the version before a revision and the version after, labelled A
and B in random order, and says which is better, whether the difference is
clear, slight or none, and what the weaker one does better. Its answer
replaces "scores plateau across two iterations" as the stopping rule, and
anything the earlier version did better is put back.

Validated on the same screenshots. All six critics put photography,
track-record detail and named people in the material list. Design scores
were 6, 5, 5 for the original and 6, 6, 6 for the second revision: steady,
and no more sensitive than before (5.33 to 6.0), with nothing above 6. So
the design score is reported with its meaning and never used to measure
progress. The judge picked the second revision over the original four times
of four, in both label orders, and answered "no difference" both times it
was given two identical copies. On the first revision against the second it
picked the second in both orders, "clear" in one and "slight" in the other:
the winner is stable on a close call, the size is not.

Considered anchoring the score to a fixed scale of real reference sites.
Not done: a separate change. `design-site-templates` gets the split score
but not the judge, because its critic already reads up to 18 captures and a
before-and-after pass would double that.

## 2026-12-16 — A project's quality standard is a level of craft, not a model

The split score turned out steady but not sensitive: every critic imagines
its own top-studio version of the page and lands at 5 or 6 against it. A
fixed yardstick is the likeliest fix, so the user can now name one to three
existing sites as a project's quality standard, and the critic measures
against those in place of the version it imagines.

The risk is that the page drifts toward the standard. Four rules address
it: the critic compares how fully each site carries out its own idea, on
six dimensions of craft, and not which choices it made; findings say what
the page lacks for its own direction and never what to adopt; a revision
is made from the finding, without opening the standard; and both the critic
and the comparison judge are asked whether anything in the page looks taken
from the standard, which is then undone as a regression. Two or three sites
with different compositions are preferred to one, since what they share is
craft and there is no single layout to copy.

Considered keeping the standard from whoever revises, so that only the
critic sees it. Not possible as the harness works: the session that builds
the page has already read any references during DISCOVER. Rule three is the
nearest thing.

Tested once, on the Pompeii Strata screenshots, with stewartbrand.org,
automattic.design and the fund's own live site named as the standard after
the pages were made. Design scores were 6, 6, 6 for the original and 7, 7,
6.5 for the second revision. That is the first time every score for the
revision was above every score for the original, and the gap is still under
a point (0.83, against 0.67 without a standard). The standing on each of the
six dimensions told more than the score, so that is what gets reported. The
judge's five verdicts were the same as without a standard, including "no
difference" for identical copies. All six critics and five judges found no
resemblance, which is correct for pages made before the standard was named;
so the run shows no false alarms and does not show that copying is caught.

Two of the three captures would have misled without a check. One address
was mistyped and led to a domain-for-sale page. The live site draws its
content on scroll, and its first capture had blank bands. Every capture is
now checked before it is used.
