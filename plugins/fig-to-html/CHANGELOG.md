# Changelog

## [0.7.2] - 2026-12-09

### Fixed
- **`plugin.json`'s description says the package has a log of every annotation beside it,** as the marketplace's description of this plugin already did. The two are now the same text, and `scripts/contract-checks.sh` fails when they differ.

## [0.7.1] - 2026-12-09

### Changed
- **The Kosh step is one document, `references/kosh-on-a-package.md`, shared with sp-site-design-harness** (a symlink to `shared/kosh-on-a-package.md` at the root of the repository), which now ends its handoff with the same tests. `SKILL.md` step 10 keeps what is this plugin's own: how the pages are served, what a fix covers and how it is written, where a fault the file drew is recorded, and what is checked after a fix. What a run does has not changed.

## [0.7.0] - 2026-12-09

### Added
- **The run ends by testing its pages with Kosh, when Kosh is installed** (`SKILL.md` step 10). It serves the pages on loopback and runs `kosh:functional-design` and then `kosh:a11y` on them, writes every finding to `<out>/kosh-findings.md` with what is done with each, fixes each one that is the pages' own, and runs the tests once more. Nothing the second test finds is fixed: it is reported, first. A fault the file drew is built as drawn and recorded in `decisions.md` § Standards, as before. Without Kosh the run ends at the package check and says the pages were not tested.
  - Kosh's tests are written for a WordPress site, and the step says what to do where a folder of pages differs: fewer pages than a test asks for, no list of published pages, and an address that does not exist, which the server answers and not the design. Each was seen in a trial of both tests on a one-page package.
  - The first line of `kosh-findings.md` is the step's status (`testing`, `fixing`, `retesting`, `done`), so that an interrupted run takes the step up where it stopped and a package is not committed half tested.
  - Step 1 notes whether Kosh is installed and brings its permission prompt forward, so that it does not come at the end of the run with nobody there.

### Changed
- **The report has a Kosh section,** and the output lists `kosh-findings.md`, which is beside the package and not part of it.

## [0.6.7] - 2026-12-09

### Changed
- **The package's specification is one document, `references/handoff-package.md`, shared with sp-site-design-harness and html-to-block-theme** (a symlink to `shared/handoff-package.md` at the root of the repository). It says what every package holds, what each producer adds, and the four things the two producers do differently. What was this plugin's own in the old file, how the package is written from a Figma file, is now `references/writing-the-package.md`. Nothing the plugin writes has changed.
- **`scripts/check-package.mjs` names, beside each check, the section of that document it enforces.** Comments only: it checks what it checked and prints what it printed.

## [0.6.6] - 2026-12-09

### Changed
- **`scripts/out-root.mjs` takes what a project repository is from `scripts/project-repository.mjs`,** a symlink to `shared/project-repository.mjs` at the root of the repository. Sp-site-design-harness's `project-root.mjs` had the same eight functions, written out a second time: the test for a project repository and for the two `.deployignore` lines that keep `design/` out of a deploy. The script takes the same options and prints the same lines as before.

## [0.6.5] - 2026-12-09

### Changed
- **`scripts/check-package.mjs` is a symlink to `shared/check-package.mjs`,** at the root of the repository, in place of one of three copies that had to be kept byte-identical. Installing the plugin puts the file itself there, so an installed plugin is as it was. The checker's own behaviour is unchanged.

## [0.6.4] - 2026-12-09

### Changed
- **`check-package.mjs` is one checker for the package, shared by the three plugins that write or read it.** sp-site-design-harness runs a byte-identical copy before it reports a package, and html-to-block-theme runs one when it starts on a package. Line 2 of each copy is `// identical-copy: handoff-package-check`, and the header says this copy is the one edited first. It tells the two producers' packages apart as html-to-block-theme does, by `annotations.md` or a Sitemap that names a frame or a page "not converted", and holds the harness's package to the harness's rules. A package of this plugin is checked as before.
- **Under each failure the checker prints what is wrong, each line starting with its file, and what to change.** Its last line is `HANDOFF_PACKAGE_CHECK result=pass|fail|error`. It exits 1 when a check fails, as before.

### Fixed
- **A numbered section heading (`## 6. Content status`) was not found,** so a package that numbered its sections failed every check of a section by name.
- **The header and footer of the chrome were read from the first `<header>` to the last `</header>`,** so a post's or a comment's own header or footer inside `<main>` made the chrome look different on every page that has one. The chrome is now the first `<header>` before `<main>` and the first `<footer>` after it, each to its own closing tag.
- A content status entry or a row of Views that names its file without backticks was not found.
- A font licence named `<Family>-OFL.txt`, or in a family's own folder under `assets/fonts/`, was not recognised.
- A fragment in the stylesheet, such as `url(%23g)` inside an SVG data URI, was taken for a missing file.
- A `--color-<slug>` that is a `var()` of another property is followed to its value.

## [0.6.3] - 2026-12-09

### Changed
- **`check-package.mjs` checks three more sections,** the ones html-to-block-theme reads by name: `views.md` § Sitemap and § Differences from the exports, and `decisions.md` § Interactions. The specification required them and the checker did not look. A package that has them passes as before, and one that renamed a heading fails with the heading it lacks.
- **`references/handoff-package.md` says how the two packages differ, in full.** It said html-to-block-theme "reads either without knowing which made it". The build does tell them apart, by `annotations.md`, and holds this package to rules of its own. The list of differences now has the sections whose names differ from the harness's, and no longer gives the team's palette names as a difference: the harness uses them too (sp-site-design-harness 0.4.2).

### Fixed
- `README.md` gave html-to-block-theme 0.10.0 as the first version to build from this package outside a repository. It is 0.11.1, the first to read everything the package holds.

## [0.6.2] - 2026-12-09

### Fixed
- **Step 3 named the wrong file for a frame's drawing differences.** It sent each `notAsFigmaDrawsIt` entry to `decisions.md` § Differences from the exports. That section is in `views.md` (`references/handoff-package.md`), and `views.md` is where html-to-block-theme reads it as settled: a difference written to `decisions.md` could be "corrected" by the build. The 0.6.0 entry below repeats the wrong file name.
- **The next step says to commit the ignore files too.** In a project repository the report now says to commit `.deployignore` and `.gitignore` with `design/handoff/` when either has uncommitted changes. html-to-block-theme asks about anything uncommitted outside `design/` before it builds, and the report already said the two files "are to be committed with it".

## [0.6.1] - 2026-12-08

### Changed
- **The report ends with the next step in words the user can act on:** what to commit, and the sentence that starts html-to-block-theme, for a project repository and for any other folder. It also says when the run added lines to the repository's `.deployignore` or `.gitignore`.
- `README.md` links the page that puts the plugins in order (the repository's `README.md` § From a design to a block theme).

## [0.6.0] - 2026-12-08

The reader draws a frame's picture from the `.fig`, so a run no longer waits for a person to export every frame from Figma. A `.fig` stores the outline of every shape and of every letter, each where Figma's layout put it, and `render` draws those: nothing is laid out again and no font file is needed. Measured against Figma's own exports of one page: 0.2% of pixels differed by more than 8% at 1440 wide and 0.4% at 390 wide, nearly all at the edges of shapes and letters. An open-source renderer that lays text out again from font files differed on 1.0% and 3.1% of the same two frames, with lines breaking at other words.

### Added
- **`fig.mjs render <fig> --node <id> --out <file.png>`** draws one node as a PNG at 1x (`--scale` for more). It writes an SVG of the stored outlines and has Chrome, Chromium, Edge or Brave turn it into pixels (`CHROME_PATH` names another); `--work <folder>` keeps the SVG and its images. Fills, linear and radial gradients, images with their crop, strokes on the inside, middle or outside of an edge, drop and inner shadows, layer blur, masks, opacity and blends are drawn. Its summary counts, under `notAsFigmaDrawsIt`, what is not drawn as Figma draws it: background blur, image adjustments, angular and diamond gradients, a blend a browser lacks, emoji.
- The skill draws the picture of every frame that has no export (step 3), into `<out>/extract/pictures/`, records what the summary lists in `decisions.md`, and says in its report which pages were checked against a drawn picture.

- An emoji is written into the drawing as text, so its characters are checked and escaped first: a file cannot put markup or a script into the drawing the browser opens.

### Changed
- **1:1 PNG exports are optional.** An export from Figma is still used wherever one is supplied. The skill no longer asks for exports, and no longer stops at a page that has none.
- **An instance resized with Figma's Scale tool is read at its scaled size and position.** The file leaves out a size or a position that is exactly the component's own times the scale factor, so `extract` placed such a layer's children at the component's size. This was the displaced cloud divider on a mobile frame. On the file tested, `extract`'s output is otherwise unchanged.

### Not verified
- Only what the two measured frames hold was checked against Figma: solid and linear-gradient fills, cover and cropped images, drop shadows, inside and centre strokes, opacity and text. Masks, radial gradients, inner shadows, layer blur, tiled and fitted images, outside strokes, underlines and blends are drawn and have no export to be checked against. Seventy further frames of the same file were drawn without a failure, which shows only that they draw.
- Inside a scaled instance, `layers.txt` still gives the component's own paddings, gaps and stroke weights.
- No conversion has been run end to end from a drawn picture.

## [0.5.0] - 2026-12-08

Where a run writes is decided by a script, not by how the request was worded or by the directory the session was in (issue #38). The script was run against a clone of `a8csp-project-template`, with and without the two ignore lines, from the repository's top level and from a folder inside it, and with `--out` naming the repository, its `design/` folder, another folder of it and a directory outside it. No conversion has been run with it yet.

### Added
- **`scripts/out-root.mjs`** gives the output directory. In a project repository (one generated from `a8cteam51/a8csp-project-template`) it is `<repository>/design/`, so the package is at `design/handoff/`, where html-to-block-theme 0.13.0 reads it. Anywhere else it is the directory named with `--out`. With neither, it fails and the skill asks.
- It refuses a repository whose `.deployignore` lacks `/design` or `design/**`, or whose `.gitignore` lacks `/design/extract/`, naming the lines to add: the repository is the site's `wp-content`, and a deploy ships every path `.deployignore` does not name. It also refuses a folder of the repository other than `design/`.

### Changed
- **There is no default output directory.** It was `./fig-to-html/<file name>/`, relative to wherever the session was.
- The skill's first step runs the script before it asks anything, and asks where the package goes only when the script cannot say.
- The report says where the package is, and in a repository that `design/handoff/` is not yet committed. The `.fig` and the PNG exports stay outside the repository.

## [0.4.0] - 2026-11-12

The designer's annotations, logged by the reader as a file of the package. Until now they reached the build only as the section of `decisions.md` the converting agent wrote, so the build had no record to check that section against. Tried on a file with twelve extracted frames: 17 annotations on 28 layers, every one found in the log by the package check. For the eleven of those frames also extracted with 0.3.1, `notes.md`, `layers.txt` and `node.json` came out the same.

### Added
- **`annotations.md`** in the handoff package: every annotation in the frames that were extracted, each once and exactly as written, with its category and pinned properties, and every frame and layer it is on; then note layers, component and style descriptions, and a table of the frames read with how many annotations each has. A frame with none is still listed, so "no notes" can be told from "not read".
- **`fig.mjs annotations <folder of extracts> --out <file>`** writes it. It stops, naming the folders, when one was extracted before `notes.json` existed, so that the log is never silently short.
- **`notes.json`** beside each extract's `notes.md`: the same notes as data, with the id of the layer each annotation is on.
- `check-package.mjs` fails a package with no `annotations.md`, or one whose log lacks a frame or an annotation that is in `extract/`.

### Changed
- `decisions.md` § The designer's notes is unchanged: it still groups the notes by view and says what was done with each. The log is the complete record beside it.
- html-to-block-theme 0.11.1 reads the log when a package has one.

## [0.3.1] - 2026-11-12

Two places where 0.3.0 disagreed with html-to-block-theme's own standards.

### Fixed
- **The type-rendering baseline writes `text-wrap-style: pretty`**, not the `text-wrap` shorthand, with `balance` on headings where a browser has no `pretty`. The shorthand also sets `text-wrap-mode` and undid an inherited `nowrap` in one html-to-block-theme build. `check-package.mjs` fails a stylesheet that uses the shorthand.
- **No palette slug is `border`, `text` or `link`**: core already uses `has-border-color`, `has-text-color` and `has-link-color` as classes on blocks. `check-package.mjs` fails a `DESIGN.md` that has one.

## [0.3.0] - 2026-11-12

The team's standards, taken from `sp-site-design-harness` and cut down to what applies to converting a designer's file. Tried on the homepage converted for 0.1.0: the new checks found a focus outline that could not be seen on the footer, two rows that moved with no way to stop them, five kinds of target under 44px, a missing type-rendering baseline and a name that wrapped at 320px, all now fixed; and an open-menu frame and a 404 in the file that had been reported as missing. An independent reviewer then found three more differences from the exports, also fixed. The page is now 1px from its desktop export in height and 4px from its mobile one, and has no sideways scroll at ten widths from 320 to 1920.

### Added
- `references/standards.md`: what wins when the file and a standard disagree; the criteria the HTML must meet; the criteria the design is checked against, with what to fix unseen and what to report; the hand-off checklist the file is audited against; named team defaults for what the file leaves open; the type-rendering baseline; palette slot names; the widths to check; an independent look by a reviewer that did not build the page.
- `scripts/check-package.mjs`: checks a package's files, links, fonts, shared header and footer, documents, colours and contrast, baseline and page structure, and exits non-zero on a failure.
- `scripts/page-audit.js`: run in the page, returns sideways scroll, small and crowded targets, small text, tight lines, unlabelled fields and what moves.
- `decisions.md` § Standards: what was met, what was fixed without changing the look, what the design fails, what the file lacks, and which team defaults were used.

### Changed
- **Palette names.** A palette colour is `--color-<slug>`, with the team's `canvas`, `surface`, `ink` and `accent` for the colours that play those roles and a slug from the Figma name for the rest. `DESIGN.md` keys its colours by slug, records the Figma variables beside each, and lists the colour pairings the pages use so their contrast is computed.
- **A state or overlay the file draws is built from its frame.** Step 2 searches the whole file against the hand-off checklist before anything is called missing.
- **Adding pages to a package** re-measures the pages already in it.

## [0.2.0] - 2026-11-12

The output is now the handoff package `sp-site-design-harness` writes, so that `html-to-block-theme` builds from either. The homepage converted for 0.1.0 was moved into the new layout and re-measured at both widths with no change, and it passes the package checks. `html-to-block-theme`'s `group-designs.py` reads it. No theme has been built from it.

### Changed
- **Output layout.** `<out>/handoff/` holds `DESIGN.md`, `decisions.md`, `views.md` and `source/`; `<out>/extract/` holds the reader's output. `designer-notes.md` is gone: the designer's notes are a section of `decisions.md`, quoted as before.
- **`source/`** follows the harness's rules: `home.html` for the homepage and `<slug>.html` per page, `<view>--<state>.html` for a second state, one `assets/site.css` and one `assets/site.js`, font files and their licences in `assets/fonts/` with nothing loaded from another host, the header and footer identical in every file, a `#` for any link with no file or address, and nothing labelled as placeholder on the page.
- **A run can add to a package** an earlier run made.

### Added
- `references/handoff-package.md`: the specification of every file in the package, and the checks it must pass before it is handed over.
- `DESIGN.md` in the harness's schema, with tokens under their Figma names and a value per mode; `views.md` with a sitemap that says which pages are not converted yet, and a content status listing every placeholder and `#` link.

## [0.1.0] - 2026-11-12

### Added
- Initial release.
- `scripts/fig.mjs`: a zero-dependency reader for Figma `.fig` exports (Node
  22.15+). Lists pages and frames, and extracts one node as a JSON tree with
  component instances expanded and overrides applied (component properties in
  both stored forms, and slots), the images it draws, vector artwork as SVG,
  the variables and styles it uses with their value per mode, and the
  designer's annotations and notes. Text is reported at the size the frame
  draws it, so a frame set to a mobile mode reads with its mobile sizes.
- `fig-to-html` skill: converts named frames to responsive vanilla
  HTML/CSS/JS, with the desktop frame as the source of truth and the mobile
  frame as the narrow end, checked against 1:1 PNG exports, and writes
  `designer-notes.md` for the WordPress builder. Starts by asking what the
  request leaves out, works from the file's hand-off page, and reads its style
  guides as reference for the pages.
