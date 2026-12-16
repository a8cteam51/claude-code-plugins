---
name: publish-design-options
description: Package the design options from this session, or a full site preview from /prep-handoff, behind one private Spacefast link for partner review
---

# Publish design options

Package the completed HTML design options into a single private Spacefast space
with a minimal index page, and hand the user one shareable Access URL.

Arguments (optional): `$ARGUMENTS` — a directory containing the options, or an
explicit list of entry HTML files. Supplying a path is the most reliable
invocation; without it, discovery is inferred and must be confirmed.

Read the `publish-to-spacefast` skill before publishing. Do not
reimplement its API handling — this skill delegates all publish mechanics to
the Spacefast CLI.

Spacefast is Automattic's own hosting for shared previews, and
`publish-to-spacefast` is not part of this plugin. Someone outside Automattic
has neither. That is not a failure: see "Without Spacefast" below, which
packages and checks the same folder and stops before publishing.

**Standing constraints — do not deviate without being asked:**

- The space is **private**. Report the Access URL only. Never run a public
  share grant.
- **One space per project**, reused across runs; each run is a new immutable
  version.
- Never handle a token. The CLI reads its own credential store. Do not read the
  macOS keychain, `~/.spacefast/`, or any auth file.
- Never fall back to an anonymous publish — anonymous receipts carry no
  `data.access`, which breaks the private-link requirement. No credential means
  stop.

---

## 1. Resolve the scope root

The project folder, per `../../references/project-folder.md`: run
`node "${CLAUDE_PLUGIN_ROOT}/scripts/project-root.mjs" [--root <folder>]` and use the
`root` it prints. In a project repository that is `<repository>/design/`.

A folder or files in `$ARGUMENTS` say what to publish (step 2), and also
which project this is, so pass `--root` whenever a path is given:

| `$ARGUMENTS` names | `--root` |
|---|---|
| a `handoff/source/` folder | the folder that holds `handoff/` |
| a `directions/` folder, or files in one | the folder that holds `directions/` |
| any other folder | that folder |
| files elsewhere | the folder they are in |
| nothing | leave `--root` out |

If the script fails, stop and report what it printed.

## 2. Discover the options

Cheapest, highest-precision signal first. Stop at the first tier that yields
candidates.

1. **An explicit path or file list in `$ARGUMENTS`.** Skip scanning entirely.
2. **HTML entry files written or edited earlier in this session.** This command
   runs at the end of the design work (this plugin's `create-design` skill), so
   the transcript already names them. Prefer these; use the filesystem only to
   fill gaps.
3. **Scoped scan**, only if 1 and 2 are empty:

```bash
find "$ROOT" -type f -name '*.html' -maxdepth 4 \
  -not -path '*/node_modules/*' -not -path '*/.git/*' -not -path '*/dist/*' \
  -newermt '-24 hours'
```

Cap at 20 candidates. Over that, stop and ask for a path.

**Classify the shape and say which one was detected:**

| Shape | Signal | Treatment |
|---|---|---|
| folder-per-option | two or more sibling dirs each holding `index.html` | each dir is one option |
| flat siblings | several `*.html` in one dir sharing assets | each file is one option |
| one multi-page site | an entry file whose `href`s resolve to other candidates | **one option, not N** |
| site preview | a `handoff/source/` folder, or any folder holding `home.html` plus WordPress view files (`index.html`, `single.html`, `page.html`, …) | **site-preview mode** — see below |

The disambiguating test is cross-linking: separate options never link to each
other, pages of one site do. Grep each candidate's `href`s against the other
candidates. If it resolves as one site, say "this is one site, not N options"
and get a decision before continuing.

## 3. Name the options

In precedence order, and state which source was used for each:

1. **The direction names from this session's conversation** — the visual-thesis
   labels. These are the names the user thinks in and the only ones meaningful
   to a reviewer.
2. Each entry file's `<title>`.
3. The directory or file slug — a fallback, and mark it as one.

## 4. Confirmation gate — mandatory

Print a table: proposed name | name source | entry path | last modified. Accept
inline renames. Require explicit approval before staging.

Do not offer or honour a flag that skips this gate. Every other failure in this
flow is loud; this is the only step that can succeed and be wrong. Publishing a
stale option folder from a previous run returns a perfectly normal-looking
Access URL, behind a URL identical to last time's, that nobody can tell is wrong.

## 5. Auth preflight

Before any staging work, so failure is cheap:

```bash
sf whoami --json
```

`sf` is installed at `/usr/local/bin/sf` as a shim that pins Node 20 — the
default `node` here is v18, which crashes the CLI (`toSorted is not a
function`), and the standalone Bun binary warns that this CPU lacks AVX. If
`sf` is ever missing, fall back to
`PATH="$HOME/.nvm/versions/node/v20.20.2/bin:$PATH" npx -y spacefast@0.4.1 …`.

If `whoami` fails, stop and ask the user to re-authenticate. Do not attempt an
anonymous publish.

If there is no `sf` command and no `publish-to-spacefast` skill at all, ask
once whether the user has Spacefast. If not, take "Without Spacefast" below.

## 6. Space identity

Walk up from the scope root looking for `.spacefast/space.json`. Cross-check
with `sf spaces list`. Also check for a publish receipt earlier in this
conversation.

- Space found → publish a new version to that `spaceId`.
- No space → confirm with the user before creating one.

After a successful publish, write only the non-secret form at the **project
root** (never in the staging dir):

```json
{"space":"<spc_id>"}
```

Never write `state.json` or any credential file. Mention once that in a git repo
this file should be gitignored or committed deliberately — do not edit
`.gitignore` automatically.

## 7. Stage into a fresh scratchpad directory

Use a new directory under the session scratchpad, not a directory inside the
project. Two reasons, both load-bearing:

- The publish root becomes a provable whitelist of exactly what was copied,
  rather than "a repo minus exclusions." No ancestor `.env` or `.git` can leak
  by construction.
- A fresh directory per run makes stale carryover impossible. A persistent
  in-project staging dir would let run 2's third option ship inside run 3,
  invisibly, behind an identical URL.

**Layout mirrors the source shape.** Per-option directories stay directories,
each with its entry file as `index.html`:

```
stage/
  index.html            # generated
  assets/compare/       # generated in step 8b: the side-by-side screenshots
  01-<slug>/index.html + siblings
  02-<slug>/...
```

Flat siblings stay flat, so a shared `styles.css` is neither duplicated nor
orphaned. Dereference symlinks (`cp -RL`) or reject them — the publish walker
hard-fails on symlinks. Exclude `.DS_Store`, and an `assets/compare/` folder
in the source: those are screenshots from an earlier run, and step 8b takes
them again from what is staged. Print the absolute staging path in the final
report.

## 8. Link audit — never rewrite the options' HTML

Strip HTML comments first — a commented-out link is not a real dependency and
will otherwise fail the audit. Then walk every local `href` and `src` in the
staged tree and assert the target file exists, compared **case-sensitively** (APFS is case-insensitive and will hide a
`Styles.css` vs `styles.css` bug that 404s once published).

| Pattern | Action |
|---|---|
| `file://` path | **hard fail** — always broken once published; list every occurrence |
| `<base href>` | **hard fail** — almost certainly wrong after staging |
| root-relative `/styles.css` | report; breaks under per-option dirs. Offer flat staging or stop |
| `../shared/tokens.css` | fix by raising the staging root to the common ancestor — never by copying assets upward |
| `https://` CDN link | warn only, never block (the house samples use Google Fonts) |

If paths do not survive a straight copy, report and stop. Rewriting the
options' markup is where silent, plausible-looking damage happens.

## 8b. Capture the side-by-side screenshots

The index shows each option's full page in a scroll window, side by side, so
a reviewer compares them without opening each one. This is part of every
page that presents **2 to 6 options**, by default. Do not ask whether to
include it.

Skip this step, and leave `{{COMPARE}}` empty in step 9, when there is one
option, in site-preview mode, or with more than 6 options. Say which in the
report.

Run the capture script on the stage, naming the options as confirmed in step
4, in the index's order, each with its staged entry file:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/capture-compare.mjs" \
  --root "$STAGE" --section "$SCRATCH/compare-section.html" \
  "Option name=01-slug/index.html" "Second option=02-slug/index.html"
```

`--section` is a file in the scratchpad **outside the stage**: everything in
the stage is published. The script serves the stage on loopback, opens each
option in headless Chrome at 1440 and at 375 wide, scrolls it to the end so
lazy images load, waits for its web fonts, and writes
`assets/compare/<slug>-desktop.jpg` (960 wide) and `<slug>-mobile.jpg` (375
wide) into the stage, about 400 to 600 KB each. It writes the section's
markup to `--section`. It reads the options and never changes them: the
screenshots are new files.

Its last line decides what happens next:

| Last line | Then |
|---|---|
| `COMPARE_OK` | Step 9 substitutes the `--section` file for `{{COMPARE}}`. Read the `warnings` it printed for each screenshot (a same-origin 404, a broken image, a page wider than its viewport) and carry them to the report. |
| `COMPARE_SKIP`, `COMPARE_FAIL` | **Go on without the section.** The script has left no screenshots in the stage. `{{COMPARE}}` is empty, and the report says the side-by-side section is missing and gives the `reason`. Never fail the publish over this, never write the section by hand, and never ship a window with no picture in it. |

A failure is usually no Chrome on the machine (`CHROME_PATH` names one), or
a web font that did not load, which would make the picture a different
design from the one the link opens. Fix the cause and run the step again if
it is quick to fix; otherwise publish without the section.

Look at one desktop and one mobile screenshot before going on. A picture
that is blank, unstyled or cut off is a failed capture: delete
`assets/compare/` from the stage and go on without the section.

## 9. Choose the index template, then generate the page

Before filling anything, check whether a template was already chosen for this
project earlier in the session (this run, or a prior publish/design run —
check for a `.design-template` file at the scope root resolved in step 1).
If so, reuse it without re-asking.

Otherwise, read `${CLAUDE_PLUGIN_ROOT}/skills/publish-design-options/templates/
MANIFEST.md`, list every template there (name + one-line description) with the
one marked **Default** pre-selected, and ask the user which to use for this
partner share. A bare confirmation ("yes" / enter / "the default") picks the
default — this is a lightweight confirm, not a multi-question gate, and stays
that way even as more templates are added.

Fill the chosen template (today, only `${CLAUDE_PLUGIN_ROOT}/skills/
publish-design-options/templates/design-options-index.html`, the `deck`
template) and write the
result as `index.html` at the staging root. It follows the team's
presentation pattern: full-bleed blue cover with the Automattic logo (inline
SVG) and an oversized tight-tracked headline, then a numbered table of
contents in black on white, then the options side by side in scroll windows
(step 8b), then a provenance footer. Do not restyle it per
run — consistency across runs is the point. Change it only when the template
itself changes. This is the same template `create-design` fills for
`directions/index.html`, so a project's local nav page and its published
partner-facing page match.

Tokens to substitute, all of them required:

| Token | Value |
|---|---|
| `{{PROJECT}}` | Project or client name — appears in `<title>` and under the cover headline |
| `{{TITLE}}` | `Design options` (`Site preview` in site-preview mode) |
| `{{TITLE_LOWER}}` | `{{TITLE}}` in lowercase |
| `{{HEADLINE}}` | `Design&nbsp;options` (`Site&nbsp;preview`), inserted unescaped |
| `{{NOUN}}` | `options` (`views`) |
| `{{VERSION}}` | `Version 1.0`, or the round of review this is |
| `{{DATE}}` | Long-form date, e.g. `January 1, 2026` |
| `{{COUNT}}` | Number of options, or of views in a site preview |
| `{{OPTIONS}}` | One `<li>` per option, in the shape below |
| `{{COMPARE}}` | The contents of step 8b's `--section` file, inserted unescaped and unedited. Empty when step 8b was skipped or did not end `COMPARE_OK` |
| `{{PROVENANCE}}` | `<dt>`/`<dd>` pairs: a `Published` timestamp, then one per option naming its absolute source path, then, when the page has the side-by-side section, `Screenshots` with the time step 8b took them |

Each option is one list item — the numeral is generated by CSS, so do not write
one:

```html
    <li><a href="01-slug/index.html">
      <span>
        <span class="toc__name">Option name</span>
        <span class="toc__note">One line on what this direction does.</span>
      </span>
    </a></li>
```

HTML-escape every substituted value except `{{HEADLINE}}` and `{{COMPARE}}`, and assert no `{{` remains in the output
before continuing. Keep each `toc__note` to one line — what the direction does,
in the language used with the user, not a feature list.

The provenance block is the highest-value element on the page: every run sits
behind an identical-looking URL, so the timestamp and source paths are the only
thing that makes a stale or wrong publish visible to someone looking at it.

## 10. Verify before publishing

Serve the staging directory over loopback HTTP and check it in a browser — not
`file://`, which masks exactly the case-sensitivity and root-relative failures
that matter here.

Add a `launch.json` entry **in the working directory, never in the staging
dir** — a `.claude/` folder inside the stage would be published — and root the
server at the stage with `--directory`:

```json
{ "name": "design-options", "runtimeExecutable": "python3",
  "runtimeArgs": ["-m","http.server","--directory","<STAGE>","8731"], "port": 8731 }
```

Then `preview_start` it.

1. Index: `read_page` and assert exactly N option links, each resolving.
2. Each option: `read_network_requests` and **abort on any same-origin non-2xx.**
   This is the load-bearing check — a missing stylesheet renders an unstyled
   page that a screenshot cannot distinguish from an intentional brutalist
   direction. Third-party CDN failures warn only.
3. `read_console_messages` with `onlyErrors` per option; surface what it finds.
4. One screenshot per option as a human-checkable receipt.
5. The side-by-side section, when the page has one. On the index, measured
   in the page and not judged from a screenshot:
   - there are exactly N `.win` windows, in the table of contents' order,
     and each column's `.col__open` has the same `href` as that option's
     link in the table of contents;
   - at 1440 wide the windows share a row (two rows of two or three for 4 at
     narrower widths, and for 5 and 6), each image's `currentSrc` ends
     `-desktop.jpg` and its `naturalWidth` is 960;
   - at 375 wide the columns stack, and each image's `currentSrc` ends
     `-mobile.jpg` with `naturalWidth` 375. Scroll each window into view
     first: the images load lazily;
   - each window scrolls (`scrollHeight` greater than `clientHeight`), has
     `tabindex="0"` and an `aria-label`, and shows a focus ring when reached
     with Tab;
   - every `assets/compare/` request is a 200. A 404 here is a same-origin
     failure like any other, and aborts.

   When the page has no section, assert it has no `#compare` element and no
   `assets/compare/` folder in the stage.

Any same-origin 4xx or 5xx aborts before publish. If loopback is unavailable,
fall back to the static link audit from step 8 and say which mode ran.

## 11. Pre-publish assertion

```bash
find "$STAGE" \( -name .spacefast -o -name .git -o -name '.env*' \
  -o -name node_modules -o -name '*.zip' \) -print -quit
```

Must be empty. Otherwise abort.

Then the side-by-side files. With the section, `assets/compare/` holds
exactly two non-empty JPGs per option and nothing else, each one named in
`index.html`, and `index.html` names no screenshot that is not there:

```bash
ls -l "$STAGE/assets/compare"
grep -o 'assets/compare/[^" ]*\.jpg' "$STAGE/index.html" | sort -u \
  | while read -r f; do [ -s "$STAGE/$f" ] || echo "MISSING $f"; done
```

Expect 2N files and no `MISSING` line. Without the section, there is no
`assets/compare/` folder and `index.html` has no `id="compare"`. The
`--section` file must not be in the stage. If any of this is off, remove
`assets/compare/`, regenerate the index with `{{COMPARE}}` empty, and
publish without the section: do not abort the publish for it.

## 12. Publish

One CLI call. Updating an existing space:

```bash
sf publish "$STAGE" --space "$SPACE_ID" --team team-51 --wait --json -y \
  -m "Design options: <names> — <date>"
```

Creating the space the first time — drop `--space`, add:

```
--access private --name "<project> — design options"
```

`--wait` follows the `data.next` continuation loop, so there is no poll logic to
write here.

**The Bash sandbox blocks outbound network.** This step needs the
sandbox-disabled path. On a connect timeout to `api.spacefast.com`, say so
rather than retrying.

## 13. Get the shareable link, then report

**`sf publish` does not return `data.access`.** The `publish-to-spacefast`
skill claims owned publishes carry a reusable Access URL; this CLI emits none,
and the bare live URL returns **403** to anyone outside the team. Do not
report the live URL as though a partner can open it.

What actually exists: Spacefast **auto-creates a Link named `Open`** on the
space at first publish, carrying `page.view`, `comments.read`, and
`comments.write`, with no expiry. It survives later publishes. That is the
partner link — read it, never create one:

```bash
sf share link ls --space "$SPACE_ID" --team team-51 --json 2>&1
sf share link copy <lnk_id> --space "$SPACE_ID" --team team-51 --show-secret --json 2>&1
```

Two quirks, both verified: `share link ls` does **not** accept `--show-secret`
(only `copy` returns the URL), and `copy --json` writes its JSON to **stderr**,
so `2>&1` is required or you get an empty result. Pick the active link named
`Open`; if it is missing or revoked, say so and stop rather than minting a
replacement — creating a grant widens access and is the user's call.

Then report:

- The **share link URL** — this is the one to send to partners. It works with
  no sign-in; the token in the query string sets a session cookie, after which
  same-origin assets load normally.
- The Live URL and immutable version URL as metadata, each labelled
  **team-only, 403 for partners**.
- `data.activation.outcome` — what decides whether the version is serving.
  Never infer liveness from version status.
- The option list as published, and the staging path.
- Whether the page has the side-by-side section. If it does not, say so and
  why: one option, a site preview, more than 6 options, or the capture's
  `reason`.
- Warnings: CDN dependencies, root-relative paths, size diagnostics.
- One sentence worth passing on: the link is link-equals-access. Anyone who
  receives it gets in, including whoever a Slack channel forwards it to. It has
  no expiry; `sf share link revoke <id>` is how it ends.
- Republishing the same bytes returns the **same** version ID — content is
  deduplicated. That is not a failure; it means nothing changed.

Never print API keys, space keys, or state files. The share link itself is the
deliverable and is meant to be reported.

## Site-preview mode

For partner review of a whole site designed by `design-site-templates`
(usually `handoff/source/`, via `/prep-handoff`). The steps above all apply,
with these differences:

- **The scope root is the project, not the source folder.** The folder given
  is what gets published; the project's state lives above it. When it is
  `handoff/source/`, the scope root is the folder that holds `handoff/`, which
  is what step 1 passes as `--root`. Steps 6 and 9 read
  `.spacefast/space.json` and `.design-template` from there, and anything
  this skill records is written there. **Nothing is ever written into the
  source folder:** html-to-block-theme builds from it, and a new file there
  also makes `decisions.md` look older than the set, which sends
  `/prep-handoff` back to packaging.
- **Options become views.** Name them from the Views table in the notes file
  (`handoff/views.md`, or `views.md` in the folder) in its order: Home, Page,
  Blog post, Blog index, Search, 404, then the state files ("Blog post — no
  comments yet", …), then the sitemap pages (FAQ, Contact, …) in the notes'
  Sitemap order. Name source: the notes file. The confirmation gate (step 4)
  still applies.
- **Staging.** Copy the folder whole into `stage/site/` (excluding `*.md`
  files), keeping its layout so the views' relative links between each other
  keep working. The overview page goes at `stage/index.html`, because the
  folder's own `index.html` is the blog index, not an overview.
- **No side-by-side section.** The views are pages of one site, not options
  to compare. Skip step 8b and leave `{{COMPARE}}` empty.
- **Overview page.** Same template, with `{{TITLE}}` `Site preview`,
  `{{NOUN}}` `views`, `{{COUNT}}` the number of views, and one `<li>` per view
  linking `site/<file>`. Each `toc__note` is that view's line from the notes
  (what it is, not how it was made). Provenance names the source folder once,
  not each file.
- **Link audit.** In addition to step 8, every relative link between views
  must resolve inside `stage/site/`.
- **Verify (step 10).** Assert the overview links every view, including each
  Page row in the notes' Sitemap; check network and console errors on every
  view, including the state files and the sitemap pages.
- **Same space.** A site preview goes to the project's existing space (the
  one the options went to) as a new version, so the partner's link doesn't
  change. The publish message says `Site preview: <project> — <date>`.

## Without Spacefast

For someone with no Spacefast account. The packaging and the checks are the
same; only the publishing is left out.

- Run steps 1 to 4 and 7 to 11 as written, step 8b included. Skip steps 5,
  6, 12 and 13, and write no `.spacefast/` folder.
- The staged folder is the deliverable: a folder of static files with the
  overview page as its `index.html`, which any static host serves as it is.
  The scratchpad it was staged in does not last, so ask where to keep it, and
  copy it there or zip it there. Never into `handoff/source/`, and in a
  project repository only under `design/`.
- Report that folder's path, the option or view list, the audit's warnings,
  and that nothing was published. Say that who can open the preview depends
  on where the user hosts it: this command has set no access on it.
- Do not publish it to another service on the user's behalf.

## 14. On failure

Report the problem document's `code`, `type`, and `requestId`, and follow its
documented recovery.

Before retrying a publish, re-read `.spacefast/space.json` and `sf spaces list`.
A publish that names no existing `spaceId` **creates a new space**, so a blind
retry after an uncertain write silently duplicates the project's space.
Identical files alone do not make a retry safe.

## Out of scope

Creating or widening grants — the command reads the auto-created `Open` link
and never mints one. Reading the keychain or auth files. Anonymous
publish and claim flows. Rewriting option HTML to repair paths or inject a
`<base>`. Reimplementing the publish API, manifests, or resumable uploads.
Custom domains, rollback, `_redirects` / `_headers` / `sf.jsonc`. Editing
`.gitignore` or touching git state. Screenshots on the index page other
than step 8b's side-by-side windows: no thumbnails, no before/after pairs.
Design critique or accessibility checks — the `create-design` skill already
ran those. Slack or email delivery of the link.
