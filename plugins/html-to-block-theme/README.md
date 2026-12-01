# html-to-block-theme

Convert a set of static HTML/CSS/JS design files into a standards-driven **WordPress block theme** on a local WordPress Studio site.

The files can be a handoff package from **sp-site-design-harness** (a site designed from a brief) or from **fig-to-html** (a designer's Figma file converted to HTML), or files exported from **Claude Design**. The two packages are laid out alike: `DESIGN.md`, `decisions.md` and `views.md`, with the pages in a `source/` folder beside them.

The agent maps the design to WordPress primitives — templates, template parts, `theme.json`, block styles, and page content an editor can change — rather than reproducing it with hand-written CSS. It plans a blueprint first, then builds section by section and refines its output against the originals in a real browser until it matches as closely as possible.

The source can also be an existing live site: the skill mirrors its pages into a design directory first (`scripts/mirror-site.py`) and then works the same way (`references/live-site-guide.md`). Replacing the old theme on production stays your step; the guide says what a run leaves for it.

## What it does

- **Plans before building.** Reads the design's stylesheets once for its tokens, analyses each distinct view (and its CSS/JS), and writes a blueprint that maps each section to core blocks, maps custom CSS classes to block styles, and records where any behaviour beyond core comes from.
- **`theme.json` is the source of truth.** Design tokens (colours, typography, spacing, layout widths) are unified across the whole design set into `theme.json`. A value written in pixels is a whole number of pixels, breakpoints included.
- **Minimal custom CSS.** Styling is expressed first through block supports, then through block style variations registered in `functions.php` with `register_block_style()`. Any block CSS is split into one file per block type under `assets/css/blocks/` and loaded on demand with `wp_enqueue_block_style()` — never a monolithic stylesheet. Hand-written CSS is a last resort and every rule is reported.
- **Custom blocks kept to a minimum, from the blocks monorepo.** Behaviour beyond core supports tries core features first: patterns, Block Bindings, the Interactivity API on existing blocks, variations and filters.
  - **Reuse:** failing those, the skill reuses a block from the [A8C Special Projects blocks monorepo](https://github.com/a8cteam51/special-projects-blocks-monorepo). It installs the block's release ZIP and styles it from the theme.
  - **New block:** only when nothing fits does it build a new, project-agnostic `a8csp/` block in a local monorepo clone, then check it in the newest Twenty-* theme and draft its New block proposal. Pushing, the pull request and the proposal wait for your approval.
  - **Never in a theme:** it never creates a block in a theme.
- **Content stays editable.** Parts and templates are plain block markup, page content is written to the pages, and design images go to the media library. Every template lays post content out at content width, so a block can be aligned wide or full in the editor and a page's full-bleed sections are `alignfull` blocks. Nothing a visitor reads is held in a PHP pattern unless the project needs translatable template text. The consequence: page content and media are not in the theme, and reach another environment by a content migration.
- **Markup a person can read.** Every group block carries a name (`metadata.name`: "Hero", "Feature card"), so the tree can be followed in the markup and in the editor's List View. The standards audit fails on a group without one. A setting the editor has a control for is the block's attribute, never a helper class, and each view is opened in the editor before it is handed back.
- **Refines against the originals.** Uses the Claude in Chrome browser extension to load the original design and the WordPress output side by side in a comparison harness, at an exact width, then compares by eye and by measurement across the design's breakpoints and iterates. The harness and its results sink are served on loopback addresses only, and the copy placed in the Studio site is removed when the server stops.
- **Works inside an A8C Special Projects project repository.** When the Studio site's `wp-content` is a clone of a repository generated from [`a8cteam51/a8csp-project-template`](https://github.com/a8cteam51/a8csp-project-template), the skill switches to *template mode* and builds into that repository's theme and features mu-plugin under its conventions (see [Template mode](#template-mode)).

## Install

```bash
/plugin marketplace add a8cteam51/claude-code-plugins
/plugin install html-to-block-theme@a8cteam51-claude-code-plugins
```

On Claude Code 2.1.275 or later, one step: `/plugin install html-to-block-theme --marketplace a8cteam51/claude-code-plugins`.

## Prerequisites

- **Claude Code on the pinned model.** The plugin runs on `claude-opus-5-5`, on a Claude Code recent enough to offer it: the builder at `xhigh` effort and the analyzer at `medium`. The evals check the guides against that model, so both subagents are pinned to it and the skill stops when the session is on another model. The orchestration follows the session's effort: set it to the builder's. `scripts/model-pin.sh --set <model-id> [--effort <level>] [--analyzer-effort <level>]` moves every pin at once, after the evals have been run on the new pair.
- **WordPress Studio** with the `studio` CLI on your `PATH` — <https://developer.wordpress.com/studio/>
- A Studio site. The skill makes a new theme on it, and builds into an existing one only when you name it or an earlier run of the skill made it. It never builds into the active theme just because it is active.
- **Google Chrome with the Claude in Chrome extension**, connected to your Claude Code session and granted site permission for `localhost` / `127.0.0.1` (both the served design files and the Studio site are local). The refine phase drives your real browser — expect tabs to open and close.
- **Python 3** (`python3`) — used by `serve-html.sh` to serve the design files and the comparison harness locally, by `mirror-site.py`, `import-media.sh` and `standards-audit.sh`, and by `monorepo-blocks.sh`.
- **The Safe SVG plugin**, when the design has SVG images: they are stored in the media library. The skill installs it, and says so in the blueprint summary.
- **git**, for the blocks monorepo catalog and clone. The GitHub CLI (`gh`), when signed in, is used for release lookups; otherwise the public GitHub API is.
- **Node/npm and Composer**, only when a run builds a new block in the monorepo.
- **Studio MCP server**, registered once at user scope (it ships with the `studio` CLI):

  ```bash
  claude mcp add --scope user wordpress-studio -- studio mcp
  ```

  The skill uses its block validator (`validate_blocks`) and `scaffold_theme`.
- **kosh**, optional: the team's QA plugin, from its own marketplace (`/plugin install kosh --marketplace a8cteam51/kosh`). With it, a run and a later change end with its accessibility and functional passes on the local site. Without it, the skill asks once whether you want to install it, waits for your answer, and goes on without it on a no. It never installs it for you (`references/kosh-guide.md`).

Browser checks use the Claude in Chrome extension's MCP tools (`mcp__claude-in-chrome__*`) directly — the plugin no longer bundles a browser MCP server.

## Usage

Point the skill at the directory of design files and (optionally) the target Studio site:

> Build a block theme from the designs in `./design` on my Studio site `my-theme-dev`.

The skill then:

1. Verifies preconditions (the model, the Studio CLI, the tools, the site) and decides which theme it builds into. If the site holds an interrupted run, it resumes that. It asks about kosh here when it is not installed, since installing takes a restart.
2. Writes a blueprint to `<site-path>/.h2bt/blueprint.md` and surfaces it for review. The summary names what the run will change: the site, the theme, pages it will overwrite, plugins it will install. This is the one check-in: once you approve it, the run goes on to the report without waiting for you, and anything that needs your approval (a push, a pull request, a block proposal) is listed there. Before it asks, it tries everything the unattended part needs, so that a permission prompt reaches you while you are there.
3. Builds the `theme.json` foundation and the block styles, and installs or builds the blocks the blueprint calls for.
4. Builds each view, the shared header and footer first, validates the block markup, and refines it against the original in Chrome.
5. Runs kosh's accessibility and functional passes on the local site, when kosh is installed, and fixes or names what they find.
6. Reports per-file fidelity, residual drift, custom CSS used (and why), every block beyond core with its source (and why), and what kosh found. The hosted site's own kosh passes stay your step, after the first deploy.

## Inputs

- **Design directory** (required) — a folder of static `.html` files plus their linked `.css` / `.js` / image / font assets. Or the address of a live site to rebuild, which is mirrored into one.
- **Design documents** (optional) — `DESIGN.md`, `decisions.md` and `views.md` in the design directory or its parent, as `sp-site-design-harness` and `fig-to-html` both leave them beside `source/`. The blueprint reads them, and the report says what they asked for and which content is still placeholder. A `fig-to-html` package may hold only some of a site's pages: the pages it lacks are reported, not built.
- **Studio site** — path or name. If omitted, the skill lists your sites and asks, unless there is exactly one. It does not pick a site by its name.
- **Project repository** (optional) — an `a8csp-project-template` repository to build into. If the site's `wp-content` isn't a clone of it yet, the skill sets that up with the [`studio-repo-clone`](../studio-repo-clone) plugin first.

## Template mode

`scripts/detect-project-template.sh` recognises a project-template clone by its `mu-plugins/mu-loader.php` and its `a8csp/configs` dependency. It then reads the identifiers the template makes permanent: the theme slug and text domain, the PHP prefix from `.phpcs.xml`, the features mu-plugin, and the PHP, WordPress and Node floors.

The build then follows `references/project-template-guide.md`.

**Where things go:**
- The template's `functions.php` loader stays. Theme code goes in `includes/*.php`, root styles in `assets/sass/`, block CSS in `assets/sass/blocks/*.scss` (built to `assets/css/blocks/`), and theme JS in ES modules under `assets/js/src/`.
- Blocks come from the blocks monorepo, as in standalone runs. Only an exclusion an engineering lead has approved goes in the features mu-plugin: `scaffold-custom-block.sh --exclusion-approved` writes wp-scripts sources, registers them from a blocks manifest, and adds them to `.github/blocks-allowlist`.
- The template's example features (Book post type, WooCommerce cart stylesheet) show how a feature is built in the repository. The run strips each one the build does not itself use, with its own recipe.
- The conversion writes no tests. Under the repository's `tests/` it only deletes what an example's removal recipe names.

**How it's checked:**
- `scripts/standards-audit.sh` detects the template layout.
- `scripts/template-checks.sh --repo <wp-content> [--tests] [--e2e]` runs the repository's CI gates: build integrity, blocks allowlist, PHPCS and PHPStan, ESLint and stylelint, PHPUnit in wp-env, and Playwright. It runs them from a mirror of the tracked files, because the Studio site's `wp-content` also holds Studio's own runtime files.
- `scripts/parity-check.sh` takes pixel-exact full-page baselines and compares against them. Use it before porting a finished standalone build into a template repository or running auto-fixers; the guide ends with that porting recipe. With `--open-disclosures` it takes the shots with every `details` element, accordion item and tab panel open, which a full-page shot otherwise shows closed. `--widths` takes other widths than 1440 and 390, such as the run's, for a change a media query holds.
- `scripts/theme-screenshot.sh --url <home-url> --theme-dir <theme-dir>` writes the theme's `screenshot.png`: the first 1200 by 900 of the page, drawn in headless Chrome, signed out and at scale 1.

**Extra prerequisites:**
- Node at the repository's `engines.node`.
- A PHP CLI at the repository's PHP floor for Composer. Studio's own builds under `~/.studio/php-bin/` work.
- Docker, only for the wp-env test suites, and only if it is already running: the skill does not start it.

The skill works on a feature branch and never commits to `trunk` or `develop`, which deploy. It pushes and opens a draft PR only when you allow it.

## After the run

A second skill, `change-built-theme`, is for what follows a run: a fix, a design change, a new block style, new page content. The project template's CI does not run the standards audit, so nothing else holds such a change to the guides. The skill sends each change to the guide that governs it and ends with the audit, which it runs on the page content `scripts/export-pages.sh` exports from the site: the run's own page sources do not hold what changed since. The export reads pages and user patterns; `--post-type` names other post types whose block content a change wrote. `--facts facts-<name>` also writes a record of those posts to `<site>/.h2bt/facts-<name>`, to diff before and after a content script.

> Make the focus ring visible on the dark band, in the theme we built.

## Notes

- All WP-CLI runs go through `studio wp ... --path=<site>` (Studio sites use SQLite); never bare `wp`.
- Page-content writes are SQLite-serial and use a sentinel-verified staged PHP script — do not parallelise them.
- Design images are imported with `scripts/import-media.sh`, which can be run again without uploading anything twice and keeps the run's media manifest.
- Many attribute forms the guides rely on (per-viewport values, hover states, block visibility) need WordPress 7.1 or later. `scripts/render-probe.sh` shows what the installed core prints for a piece of block markup, without writing to the database.
- A run keeps its state and its records in `<site-path>/.h2bt/`: the facts of the run (`run.json`), the blueprint with each view's status, each builder's result, the page sources, the report, the lessons for that site, and `plugin-findings.md`, the generic findings to port back into this plugin. A run that was interrupted is resumed from those files: ask for the build again and it goes on from the blueprint, without analysing again, and without asking again for what was already approved.
- What the run changes for its own use it puts back: WordPress's development mode, the comparison harness, temporary files. What it changes and leaves (the active theme, the front page, plugins) is listed in the report.
