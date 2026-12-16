# STATUS

**Current version:** 0.6.0 (per `.claude-plugin/plugin.json`)

## Where things are

The plugin's three-phase pipeline is built out:

- **Phase 1 — `research-intake` skill**: brand-material intake → confidence-tagged
  `research/ledger.md` + `research/brief.md`.
- **Phase 2 — `create-design` skill**: DISCOVER → DEFINE → DELIVER design engine →
  N distinct HTML homepage directions + tokens + index. Just extended with a
  craft-corrections log (`references/craft-corrections.md`) and two mandatory
  re-validation steps (post-critique, post-deletion) — see DECISIONS.md
  2026-09-17 entries for why.
- **Phase 3 — `dev-handoff` skill**: chosen direction → `handoff/DESIGN.md` +
  `handoff/decisions.md`, gated on `[Development]`-tagged accessibility criteria.

**Iteration — `iterate` skill** (added 2026-09-25): applies feedback at three
levels (L0 direct edit, L1 local revision, L2 routed to create-design). It
works on the HTML directions before handoff and on the built theme after, and
the HTML is frozen once handed off. create-design now writes two-layer role
tokens in `:root` so L0 swaps are one line. See DECISIONS.md 2026-09-25.

**Critique** (changed 2026-12-16, 0.6.0): the critic gives a design score that
leaves out what the project was never given, and lists that separately as
material to ask the partner for. A comparison judge, shown the version before
a revision and the version after, decides whether the revision helped. Tested
on one page (Pompeii Ventures, Strata): the judge picked the revision 6 times
of 6 and saw no difference between identical copies; the design score moved
only from 5.33 to 6.0 across two rounds of revision, so it is not a measure
of progress. `design-site-templates` does not run the judge yet. A project
can also name one to three sites as its quality standard, for the critic and
the judge to measure craft against without copying. Tested once, on the same
page with three sites named afterwards: the design score separated the
original from the second revision for the first time (6.0 against 6.83) but
still by under a point, the judge's verdicts did not change, and no critic
or judge reported resemblance. **Not yet tested: a page revised against a
standard over several rounds, which is where copying would show.** See
DECISIONS.md 2026-12-16 (two entries).

Supporting skills are in place: `/find-font`, `/scan-font-sources`,
`/publish-design-options` (the last publishes through the separately-installed
`publish-to-spacefast` skill, and packages a folder to host elsewhere without it).

Documentation (`README.md`, `ARCHITECTURE.md`, `references/instruction-priority.md`)
describes the pipeline, the shared `projects/<slug>/` contract between phases, and
the instruction-priority order used when sources conflict.

## Testing so far

One full pipeline dry run completed (2026-09-17) in a throwaway test project
(`harness-test-1`, symlinked to this plugin's `skills/` rather
than a formal plugin install): research-intake → create-design → dev-handoff,
end to end, timed. Result: three complete, correctly risk-tiered homepage
directions, each functionally sound, each with its own subtle "reads as
unintentional" craft issue (not an a11y or responsive-rule violation) that
prompted the craft-corrections work above.

**Not yet done:** re-running that same test (or an equivalent one) to check
whether the craft-corrections log and the new re-validation steps actually
reduce this class of issue. This is the immediate next step.

## What's next

- **Site templates step (started 2026-10-13)**, on branch `site-templates`
  (worktree `../sp-site-design-harness-site-templates`). Plan:
  `../sp-site-design-harness-plans/site-templates-plan.md`. S2 written:
  `design-site-templates` (portable), `/prep-handoff` (harness command that
  absorbs dev-handoff's sequencing), site-preview mode in
  `/publish-design-options`, and the moved freeze point in `/iterate`.
  Plugin 0.3.0.
  **S3 test run done (2026-10-13)** on `tests-spsdh/site-templates-s3` (Body
  Dao, Terraced Garden), stages 1–4:
  - Output: DESIGN.md plus home, page, single with comments, index, search
    and 404, three state files, one shared stylesheet, and identical chrome
    in all nine files.
  - Checks: every view passes at 1440, 1024, 768 and 375.
  - Critic: round 1 scored 6/10; its craft findings were fixed.
  - Stage 5 ran 2026-10-16: `decisions.md` written; package check passed
    (all files load, no console errors, nothing points outside `source/`).
  - Allan reviewed the result and approved merging. The open taste calls
    (reading-page beds, homepage details) are left for real projects.
  - The run's 13 lessons are folded into the skills.

  Merged to `main` as 0.3.0 on 2026-10-16. Known gaps are in the README.
  It reached `a8cteam51/claude-code-plugins` as PR #19, merged 2026-12-08.
  That repository is where the plugin is developed from then on (DECISIONS
  2026-12-08).

  **S4 done (2026-10-27 to 10-29): html-to-block-theme 0.8.2 on the full
  set.** It built every view, folded the three state files into their parent
  templates, built `home.html` as a page (not `front-page.html`), and passed
  its standards audit. The run found one harness gap: `design-site-templates`
  pointed FAQ and Contact at `page.html`, so they were never built. Fixed
  (every sitemap page now gets its own file, and Stage 5 fails a set that is
  missing one); the missing pages were then designed and built on top of the
  theme with no failures. #19's review fixes (Stage 3 completion test,
  site-preview state kept out of `source/`) are in too. Results live outside
  the repo in `../sp-site-design-harness-plans/`.

  **h2bt 0.10.0 fit (2026-11-02)**, for #19 alongside #24: comment error
  state removed, no invented facts and a per-page placeholder list, local
  fonts, `/iterate`'s theme phase through `change-built-theme`, repeating
  content flagged (DECISIONS 2026-11-02). Still 0.3.0, since #19 hasn't
  merged. End-to-end test through #24: see below.

- **html-to-block-theme integration (started 2026-10-08)**, on branch
  `h2bt-integration` (worktree `../sp-site-design-harness-h2bt`). Plan and
  milestones live outside the repo in `../sp-site-design-harness-plans/`
  (`h2bt-integration.md`). **M0 baseline done** (`h2bt-m0-baseline.md` there): h2bt's mechanics are strong, but nothing in
  DESIGN.md/decisions.md reaches it, so a11y fixes, real IA and content status
  were all lost. Next: GitHub issues for h2bt's maintainer (TommusRhodus): a comment on
  claude-code-plugins#11 with standalone bugs, plus a new integration issue.
  Then M1 (standards).

- `/iterate` behavior tests passed 2026-09-25: L0 swap, mixed batch, frozen-HTML
  guard, theme-phase preset swap. They ran as isolated subagents following
  SKILL.md on scratch copies of `harness-test-1`, because the headless `claude`
  CLI login had expired. Their friction notes (contrast scope, screenshot
  setup, before-shots, color names, reporting heads-ups) are folded into the
  skill. **Still untested:** the trigger check, i.e. whether in a fresh
  session "change the hero border color in option 2" loads `iterate` rather
  than `create-design`. It needs a real session (re-login, then `claude -p` in
  a project with the skills symlinked).
- On the next full create-design run, also check that the output uses role
  aliases and has no hex outside `:root`.
- Re-run a fresh end-to-end test and specifically check: does
  `craft-corrections.md` get consulted during the critic/craft passes
  (visible in the model's own narration)? Do the two new re-validation steps
  actually produce new screenshots at the right point, not just a mention of
  intent? Does a sticky-header-with-border case, if one comes up, get caught
  this time?
- Open items noted in `ARCHITECTURE.md` §7, not yet triaged into work:
  formalizing `directions/index.html`'s risk-badge/nav format (produced
  inconsistently in past non-harness runs); finalizing `decisions.md`'s
  structure once the downstream WP-build system's expected input format is
  known; whether font-licensing checks belong as a standing Phase 1 ledger
  check.
- Done: `find-font`/`scan-font-sources`/`publish-design-options` migrated from
  the flat `commands/` layout into `skills/` (2026-09-17) — see BACKLOG.md.

## Known blockers

None.
