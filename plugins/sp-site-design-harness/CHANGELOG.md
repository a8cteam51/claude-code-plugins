# Changelog

Earlier history is in `STATUS.md` and `DECISIONS.md`.

## [0.6.0] - 2026-12-16

### Added
- **A comparison judge says whether a revision made the page better.** After each revision made from a critique, `create-design` gives a second subagent screenshots of the version before and the version after, labelled A and B in random order, with the same product, direction and user goal the critic gets and nothing else. It answers which version is better, whether the difference is clear, slight or none, and what the weaker version does better. A clear win lets the loop continue, a slight one or none stops it, and a win for the earlier version means restoring what it did better and stopping. Anything the earlier version did better is put back in every case. The prompt and the rules are in `references/critique.md` § Comparison judge. Gate 3 now requires the comparison.
- **The critic's brief has a "Material supplied" section**: which images came from the partner and which are placeholders, and whether the copy and figures are final.

- **A project can have a quality standard: one to three existing sites the user names as the level of craft to hold the page to** (`references/critique.md` § A quality standard for the project). The critic measures the page against them on polish, coherence, typography, composition, detail and restraint, in place of a top-studio version it imagines, so every critic of a project uses the same yardstick. Four rules keep the standard from becoming a template: the critic compares execution and not choices, its findings say what the page lacks for its own direction and never what to adopt, a revision is made from the finding and not from the standard, and the critic and the judge both report anything in the page that looks taken from it, which is undone as a regression. Every capture of a standard is checked before it is used (the right site, the whole page, nothing repeated, fonts and images loaded, nothing covering it, a real phone layout), and one that fails is captured again or left out. The critic's standing of the page against the standard on each dimension is reported to the user with the design score.

### Changed
- **The critic gives a design score.** Step 7 of its prompt sorts every finding into design findings (a revision could fix them with the material supplied) and material findings (they need photography, facts or names the project does not have), and scores only the first, against the best the page could be with that material. The material findings are reported to the user as "Material to ask the partner for".
- **The default budget is one critique, one revision, one comparison, one final critique**, which is one more subagent per direction.
- **The loop stops on the judge's answer**, where it stopped on "scores plateau across two iterations". Scores from separate critics are no longer compared: each critic is new and sets its own baseline.
- **`design-site-templates` reports the design score and the material list.** Its added question is now step 7 of the critic prompt, before the sort. It does not run the comparison judge.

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
