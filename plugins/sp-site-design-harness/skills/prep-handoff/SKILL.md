---
name: prep-handoff
description: Take the partner's chosen homepage direction through to a complete handoff — confirm the choice, write DESIGN.md, design the rest of the site (blog index, single post with comments, page, search, 404, and a file for every page in the sitemap), publish a site preview for partner review, then package everything for html-to-block-theme. The step after create-design and partner review in sp-site-design-harness. Use when a direction has been chosen ("they picked option 2", "go with Terraced Garden", "prep the handoff", "/prep-handoff"). Resumable: re-run it after partner review to continue where it left off.
argument-hint: "[chosen direction file or name]"
---

# Prep for handoff

The harness step after a partner picks a direction. It runs other skills in
order and keeps track of where the project is; the work itself lives in
those skills:

| Stage | Done by |
|---|---|
| 1. Confirm the choice | this skill |
| 2. `handoff/DESIGN.md` | `dev-handoff` Steps 1–3 |
| 3. The rest of the site | `design-site-templates` |
| 4. Partner review | `/publish-design-options` (site preview) and `/iterate` |
| 5. Package | `dev-handoff` Step 4, then a package check here |
| 6. Kosh's tests on the pages, when Kosh is installed | this skill, by `../../references/kosh-on-a-package.md` |

It ends where html-to-block-theme begins. It never builds the theme.

## Step 0 — Where are we?

Scope root: the project folder, per `../../references/project-folder.md`. Run
`node "${CLAUDE_PLUGIN_ROOT}/scripts/project-root.mjs"` (with `--root` when the user
named a project folder) and use the `root` it prints. In a project repository
that is `<repository>/design/`, so the package this ends with is at
`design/handoff/`. If it fails, stop and report what it printed. The
project folder holds `directions/`, and maybe `research/` and `handoff/`.

Work out the stage from what's on disk, say it in one line, and continue
from there. Don't redo a finished stage unless asked.

| On disk | Next stage |
|---|---|
| No `.chosen-direction` | 1 |
| `.chosen-direction`, no `handoff/DESIGN.md` | 2 |
| `DESIGN.md`, and the set is not complete (below) | 3: resume it, keeping the views already written |
| The set is complete, no `handoff/decisions.md` | 4 (or 5 if the user says the partner signed off) |
| `decisions.md` newer than every file in `handoff/source/`, Kosh installed, and `kosh-findings.md` beside `handoff/` is missing or its first line is not `Status: done` | 6 |
| `decisions.md` newer than every file in `handoff/source/`, otherwise | Done: run the checker (Step 5), report the package and stop |
| `decisions.md` older than something in `handoff/source/` | 5 again: the set changed after packaging |

**The set is complete** only when `handoff/source/` holds every file in
`design-site-templates`' view-specs § The set and its three state files,
`handoff/views.md` exists with a Sitemap whose every Page row has its file
in `handoff/source/`, and `views.md` has its Open items section (the last
thing Stage 3 writes). `home.html` alone proves nothing: it is the first
file Stage 3 writes, and the foundation can start while DESIGN.md is still
being drafted.

## Step 1 — Confirm the chosen direction

This is a hard gate. Nothing after it is cheap to undo, and the choice
freezes `directions/`.

1. Identify the direction from the arguments or the conversation. If it
   isn't clear, list the directions (number, name, file) and ask.
2. Confirm it back in one short block: the direction's name, its file, its
   last-modified time, and the number of entries in its `.changes.md` if
   there is one, so a stale or wrong file is visible. Ask for an explicit
   yes.
3. On yes, write the path, relative to the scope root, to `.chosen-direction`
   (one line, e.g. `directions/02-terraced-garden.html`).

From here on `directions/` is frozen. `/iterate` works on
`handoff/source/` instead.

## Step 2 — DESIGN.md

Read `../dev-handoff/SKILL.md` and run its Steps 1–3 against the chosen
direction: draft `handoff/DESIGN.md`, gap-fill against team standards, and
pass the `[Development]` accessibility gate. Don't write `decisions.md` yet;
that's Stage 5, once the whole site exists.

This can run in a background agent. While it does, start Stage 3's shared
foundation (`design-site-templates` Step 3: copy, assets, stylesheet move,
verify), which doesn't depend on DESIGN.md. Don't design any view until
DESIGN.md is back.

## Step 3 — Design the rest of the site

Read `../design-site-templates/SKILL.md` and follow it with:

| Input | Value |
|---|---|
| `homepage` | the file in `.chosen-direction` |
| `out` | `handoff/source/` |
| `notes` | `handoff/views.md` |
| `DESIGN.md` | `handoff/DESIGN.md` |
| tokens | the chosen direction's `.tokens.md` |
| brief | `research/brief.md`, if it exists |
| change log | the chosen direction's `.changes.md`, if it exists |

The templates are written straight into `handoff/source/`, not designed
somewhere else and copied in. One copy means one source of truth (the same
lesson as authoring tokens straight into their destination file).

## Step 4 — Partner review

Offer to publish the site preview: `/publish-design-options handoff/source/`
runs in site-preview mode and updates the project's existing Spacefast space
as a new version, so the partner's link stays the same. Publish only when
the user says to. Without Spacefast, the same command packages the preview
as a folder for the user to host (its "Without Spacefast" section).

Then stop and wait. Feedback goes through `/iterate`, which edits
`handoff/source/` in this stage. After a batch of changes, offer to
republish. When the user says the partner has signed off, continue to Step 5
(or they re-run `/prep-handoff`, and Step 0 resumes here).

## Step 5 — Package

First bring Kosh's prompt forward, as `../../references/kosh-on-a-package.md`
§ Before the run leaves the user says: Step 6 runs Kosh's tests after the
package check, and this is the last point at which the user is known to
be here. Do it each time Step 5 starts, also when Step 0 sent the run
here because the set changed after packaging.

1. Read `../dev-handoff/SKILL.md` and run its Step 4 to write
   `handoff/decisions.md`. It folds in `handoff/views.md` and the change logs.
2. Check the package, reading the results rather than assuming. First run
   `node "${CLAUDE_PLUGIN_ROOT}/scripts/check-package.mjs" "<root>/handoff"`,
   the checker fig-to-html and html-to-block-theme run on the same package.
   Under each failure it names the file and what to change: fix it and run
   it again. Stop when it exits 0, or when what still fails is not the
   package's to fix: a rule the approved design itself breaks is the
   designer's to change, and is reported in item 3. Then the checks it can
   make only in part (the rules they hold the package to are in
   `../../references/handoff-package.md`):
   - Every `*.html` in `handoff/source/` loads over loopback HTTP with no
     same-origin request failing and no console errors.
   - No path in `handoff/source/` reaches outside it (`grep` for `../` and
     absolute `file://` or `/Users/` paths in `href`, `src` and `url()`).
   - Every file `views.md` lists exists, and every view file is listed.
   - **The sitemap is complete.** Every Page row in `views.md`'s Sitemap has
     its own file. Every internal link in every view (header, footer, body,
     calls to action) resolves to a file of its own; any link to `page.html`
     from another view counts as a missing page. Every page in the brief's
     IA or content inventory has a row in the sitemap, and every external
     destination (booking, portals) is a row marked External. A failure here
     sends the set back to Stage 3 for the missing pages: don't package
     around it.
   - **No view loads a remote font.** No `fonts.googleapis.com`,
     `use.typekit.net` or other font host in any `href`, `src`, `@import` or
     `url()`, and no font request leaves loopback when each view loads.
     Every `@font-face` file exists in `handoff/source/assets/fonts/` with
     its licence beside it. A failure goes back to Stage 3
     (`design-site-templates` Step 3).
   - **Every sitemap page has a content status entry.** Each view and each
     Page row in `views.md`'s Sitemap has its entry in Content status,
     listing its placeholder strings, images and `#` links, or saying it has
     none. Spot-check it: every `href="#"` in a view's HTML is in that view's
     entry or in the shared "On every page" list. And `decisions.md` carries the list in full, not summarised.
   - `DESIGN.md`'s color values match `:root` in `handoff/source/assets/site.css`.
     If they differ, `site.css` wins; update DESIGN.md and say so.
   - **`DESIGN.md` doesn't ask for what the set left out.** It was written
     in Stage 2, before the set's rules applied: check that it names the
     local font files rather than a CDN, and asks for no comment form error
     state (its accessibility gate's error row included). The build reads
     DESIGN.md first, so a stale line there becomes a question in the
     blueprint, or a feature that can't work. The set wins; update
     DESIGN.md and say so.
3. Go on to Step 6 when Kosh is installed and the package passes. Then
   report what's in the package and the next step. A package that still
   fails a check is not reported as ready: name each check that fails, and
   why it was left.

```
handoff/
  DESIGN.md     rules, tokens, reasoning
  decisions.md  what the build must do that the HTML doesn't show
  views.md      the views, shared chrome, content status per page
  source/       the site as HTML (home + views + states + sitemap pages + assets)
```

Next, the step `../../references/handoff-package.md` § After the package is
written gives, in its words, so the user can act on it. In a project
repository the project folder is `<repository>/design/`, so the package is
`design/handoff/`.

## Step 6 — Kosh, then its findings

Step 5 checks the package against its rules. With the
[Kosh](https://github.com/a8cteam51/kosh) plugin installed, the pages are
then tested as a visitor meets them: Kosh's functional and accessibility
tests, one round of fixes, and the tests once more.

Follow `../../references/kosh-on-a-package.md` from its § Without the tests
to its end. It is one document, shared with fig-to-html. `<out>` there is
the project folder. What it leaves to this skill:

| It asks | Here |
|---|---|
| How the pages are served | `python3 -m http.server <port> --bind 127.0.0.1 --directory <root>/handoff/source`, in the background, as `design-site-templates` Step 5 does. |
| What `fix` covers | The page is wrong in a way the partner did not approve and would not see as a change to the design: markup, a landmark, a label, focus, keyboard order, a link between views that goes nowhere, a fix that cannot be seen. A fix is written by `design-site-templates`' rules, and logged in `handoff/changes.md` as `/iterate` logs a change, with the finding as the feedback and Kosh as its source. |
| What `design` covers | The approved design has the fault, and putting it right would change what the partner signed off. It is not changed here: it is the designer's, through `/iterate` and the partner. Record it in `handoff/views.md` under Open items, with its measured value and the value asked for, and run Step 5, items 1 and 2, again, so that `decisions.md` carries it to the build. Name it in the report, as Step 5 does for a rule the approved design breaks. The team's standard is `../dev-handoff/references/accessibility-standards.md`. |
| After a fix | Step 5, items 1 and 2, again: `decisions.md` is written again, so that it carries the change log and the open items and is newer than every page. |
| A page has changed since a file at `done` | Step 0 sent this run to Step 5 again because the set changed after packaging. |

Then Step 5's report, with what the shared document's § 5 lists under
**Kosh**.

## Reporting

At each stopping point, a few lines: the stage reached, what was written,
and what happens next. Don't recap the work the called skills already
reported.
