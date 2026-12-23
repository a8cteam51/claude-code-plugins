# Changelog

Earlier history is in `STATUS.md` and `DECISIONS.md`.

## [0.6.1] - 2026-12-23

### Changed
- **`design-site-templates` asks which store pages are to be designed** when the site has a shop: product, product search, cart, checkout, account and order confirmation, beside the listing. The ones left out are named under Open items in `views.md`, so the build knows they have no design. With no answer the listing alone is designed, as before.

No design has been made with this wording yet.

## [0.6.0] - 2026-12-16

### Added
- **The index page shows the options side by side.** Each option gets a column with its number and name, a fixed-height window that scrolls a full-page screenshot of its homepage, and a link that opens the real page. At 48rem and below the columns stack and the window shows a phone screenshot instead. The windows are keyboard stops with labels, and scrolling inside one does not drag the page. The section sits after the table of contents and before provenance.
  - It is on by default, with no question, whenever the page presents 2 to 6 options: `create-design`'s `directions/index.html` and the page `/publish-design-options` packages. Two options get two columns and taller windows, three get three, four get four (two by two on a narrower screen), five and six wrap in rows of three.
  - There is no section for one option, for a site preview, or for more than 6 options.
  - `scripts/capture-compare.mjs` takes the screenshots and writes the section's markup, so neither skill writes it by hand. It serves the folder on loopback and drives headless Chrome, with no new dependency: per option, a desktop JPG (drawn 1440 wide, saved 960 wide) and a phone JPG (375 wide) in `assets/compare/` beside the index, about 400 to 600 KB each. It scrolls each page to its end first and waits for images and web fonts. It reads the options and never changes them.
  - If a screenshot cannot be taken (no Chrome, a font that did not load), the script removes what it wrote, the page goes out without the section, and the report says so. A publish never fails over it.
- **`{{COMPARE}}` in the index template's token contract** (`templates/MANIFEST.md`), with the markup the script writes and what a template must do with it, so a future template implements the section the same way.

### Changed
- **`/publish-design-options` has a step 8b** that takes the screenshots from the staged options. Its verify step checks the windows, the phone swap, the links and the screenshot requests; its pre-publish step checks that the stage holds exactly the screenshots the page names. Staging leaves out an `assets/compare/` folder from an earlier run. "Screenshot thumbnails on the index page" is no longer wholly out of scope: the side-by-side windows are in, thumbnails and before/after pairs are not.

## [0.5.4] - 2026-12-09

### Added
- **`/prep-handoff` ends by testing the pages with Kosh, when Kosh is installed** (its new Step 6). It serves the pages on loopback and runs `kosh:functional-design` and then `kosh:a11y` on them, writes every finding to `kosh-findings.md` beside `handoff/` with what is done with each, fixes each one the partner would not see as a change to the design, and runs the tests once more. Nothing the second test finds is fixed: it is reported, first. A fault in the approved design is not changed: it is recorded under Open items in `views.md`, which `decisions.md` carries to the build, and reported as the designer's, with its measured value. Without Kosh the report says the pages were not tested.
  - The step is `references/kosh-on-a-package.md`, one document shared with fig-to-html (a symlink to `shared/kosh-on-a-package.md` at the root of the repository).
  - A fix is logged in `handoff/changes.md`, and `decisions.md` is written again after the fixes, so that it carries them and stays newer than every page.
  - Step 5 brings Kosh's permission prompt forward, while the user is there.

### Changed
- **Step 0 sends a packaged design to Step 6** when Kosh is installed and `kosh-findings.md` is missing or not at `Status: done`, so a handoff that was interrupted during the tests, or packaged before this version, is tested when `/prep-handoff` runs again.

## [0.5.3] - 2026-12-09

### Changed
- **The package's specification is one document, `references/handoff-package.md`, shared with fig-to-html and html-to-block-theme** (a symlink to `shared/handoff-package.md` at the root of the repository). It says what every package holds, what each producer adds, and the four things the two producers do differently. `prep-handoff`, `dev-handoff`, `design-site-templates` and `design-md-schema.md` point at it where they described the package's shape, and keep how the harness writes one. Nothing the harness writes has changed.
- **`scripts/check-package.mjs` names, beside each check, the section of that document it enforces.** Comments only: it checks what it checked and prints what it printed.

## [0.5.2] - 2026-12-09

### Changed
- **`scripts/project-root.mjs` takes what a project repository is from `scripts/project-repository.mjs`,** a symlink to `shared/project-repository.mjs` at the root of the repository. Fig-to-html's `out-root.mjs` had the same eight functions, written out a second time: the test for a project repository and for the two `.deployignore` lines that keep `design/` out of a deploy. The script takes the same options and prints the same lines as before.

## [0.5.1] - 2026-12-09

### Changed
- **`scripts/check-package.mjs` is a symlink to `shared/check-package.mjs`,** at the root of the repository, in place of one of three copies that had to be kept byte-identical. Installing the plugin puts the file itself there, so an installed plugin is as it was. The checker's own behaviour is unchanged.

## [0.5.0] - 2026-12-09

### Added
- **`scripts/check-package.mjs` checks the package before it is reported.** It is fig-to-html's checker, shipped here as a byte-identical copy, and html-to-block-theme runs the same file when it starts on a package. `/prep-handoff` runs it in Stage 5 and when it finds the package done, fixes what fails and runs it again, and reports a package that still fails with each failing check named, never as ready. `dev-handoff` run on its own does the same when `handoff/` holds `source/` and `views.md`.
- **It holds this plugin's package to this plugin's rules.** It tells the two producers' packages apart as html-to-block-theme does: a package with no `annotations.md`, whose Sitemap names no Figma frame and nothing "not converted", is this plugin's. Its colours are right when `:root` holds each `DESIGN.md` value, following `var()`: under `--color-<slug>` when there is one, and otherwise under any property, such as the palette's own name. The type-rendering baseline is not required in `site.css`, because this plugin has the build apply it. Of `views.md` it reads the file names in the Sitemap, Views, Shared chrome and Content status, so a name in Fixes to the homepage is not taken for a missing file. What only fig-to-html's package has is not checked: `annotations.md`, § Differences from the exports, § The designer's notes, § Standards, `pairs`, and that nothing in `assets/` is unused, which is listed to read instead.

### Changed
- **`dev-handoff` Step 4 names the two headings of `decisions.md` that are found by name,** `## Content status` and `## Interactions`. The package check and html-to-block-theme look for both, and the step had named neither as a heading.

### Not verified
- No `/prep-handoff` or `dev-handoff` has run with it. It was run on two packages written by earlier versions of this plugin. Each still fails something this version's rules ask for: the `text-wrap` shorthand in `site.css` (0.4.2), a header that differs between pages, or a `decisions.md` with no section named Interactions.

## [0.4.3] - 2026-12-09

### Changed
- **`views.md` gives the two widths the views were designed at** (1440 and 375), on a line after its Concept. html-to-block-theme takes a design's widths from its documents, and assumed a 390px phone width when they gave none.

### Fixed
- **`design-standards.md` no longer names a "Step 11 Final QA".** It was a step of an earlier build skill, and no skill of this plugin or of html-to-block-theme has it. The three passages now say what is true: html-to-block-theme's standards audit holds the build's CSS to its own rules, and the grep for the type-rendering baseline is a check to make by hand.
- **`/iterate`'s example of a palette preset is `accent`,** not `border`, a slug html-to-block-theme's standards audit fails.

## [0.4.2] - 2026-12-09

Three places where the package and html-to-block-theme disagreed.

### Fixed
- **The palette's slots are the team's: `canvas`, `surface`, `ink` and `accent`.** `design-standards.md` still gave `contrast`, `base` and their numbered variants, which `DECISIONS.md` (2026-10-08) replaced and said would be aligned. html-to-block-theme uses `DESIGN.md`'s color keys as written, so a package made by the old table gave a theme with the old slugs. A color beyond the four takes the design's own name, and never `border`, `text` or `link`.
- **The type-rendering baseline writes `text-wrap-style: pretty`,** not the `text-wrap` shorthand, which html-to-block-theme's standards and fig-to-html's both forbid: the shorthand resets `text-wrap-mode`, and a marquee's text wrapped because of it.
- **`/iterate` finds a theme that html-to-block-theme built.** Nothing wrote `.theme-path` after a build, so `/iterate` took a finished set for the site phase and edited `handoff/source/`, which is frozen once a theme exists. In a project repository it now reads the build's record (`<repository>/../.h2bt/run.json`) and writes `.theme-path` from it, when the record is of this set and the run reached its build phase; anywhere else it asks once when the user says a theme was built.

### Changed
- **`/prep-handoff`'s next step says to commit the ignore files too,** when either has uncommitted changes: html-to-block-theme asks about anything uncommitted outside `design/` before it builds.

### Not verified
- No `/iterate` has been run against a built theme since this change.

## [0.4.1] - 2026-12-08

### Changed
- **A project repository without the `.deployignore` lines no longer stops the run.** The skill adds the two lines the script prints, runs the script again, and says the file was changed and is to be committed. fig-to-html and html-to-block-theme already did this; the harness handed the lines to the user.
- **`/prep-handoff` ends with the next step in words the user can act on:** what to commit, and the sentence that starts html-to-block-theme, for a project repository and for any other folder. It named a version of html-to-block-theme and a folder.
- `README.md` has the install line, and links the page that puts the plugins in order (the repository's `README.md` § From a design to a block theme).

## [0.4.0] - 2026-12-08

Three things left undone while this plugin was a mirror of a standalone repository, now that it is developed here (`MAINTENANCE.md`).

### Added
- **`scripts/project-root.mjs`** decides the project folder, the one that holds `research/`, `directions/` and `handoff/`. In a project repository (one generated from `a8cteam51/a8csp-project-template`) it is `<repository>/design/`, so the package is at `design/handoff/`, where html-to-block-theme reads it and where fig-to-html writes its own. It refuses a repository whose `.deployignore` lacks `/design` or `design/**`, naming the lines to add, and a folder of the repository other than `design/`: the repository is the site's `wp-content`, and a deploy ships every path `.deployignore` does not name. Anywhere else it gives what the skills used before: the folder named, else the git top level, else the working directory. Run against a clone of the project template and against ordinary folders; no design run has used it yet.
- **`references/project-folder.md`** states the rule once. Every skill that reads or writes the project folder runs the script first: `research-intake`, `create-design`, `dev-handoff`, `prep-handoff`, `iterate` and `publish-design-options`.
- **`publish-design-options` § Without Spacefast.** Spacefast and the `publish-to-spacefast` skill are Automattic's own. Without them the command runs the same discovery, confirmation, staging, link audit and browser check, then hands over the staged folder to host elsewhere, and publishes nothing.

### Changed
- **In a project repository, a session at its top level no longer writes `research/`, `directions/` and `handoff/` there.** The old rule made the git top level the project folder, which in a project repository put the design where a deploy would publish it.
- `README.md`, `ARCHITECTURE.md` and the template manifest describe the project folder by that rule. `projects/<slug>/` was the folder's name inside the standalone repository.
- `README.md` says what needs an Automattic account (publishing to Spacefast) and that nothing else does.

### Removed
- The name of a private repository and the addresses of an internal handbook, from the source lines of `design-standards.md` and `accessibility-standards.md`, and the repository's name from one `DECISIONS.md` entry. The values were already written out in those files, and nothing fetched from either source.
- A path on one person's computer, used as the example in `scan-font-sources`.
