# html-to-block-theme

Convert a set of static HTML/CSS/JS design files into a standards-driven **WordPress block theme** on a local WordPress Studio site.

The files can be a handoff package from **sp-site-design-harness** (a site designed from a brief) or from **fig-to-html** (a designer's Figma file converted to HTML), or files exported from **Claude Design**. The two packages are laid out alike: `DESIGN.md`, `decisions.md` and `views.md`, with the pages in a `source/` folder beside them. `skills/html-to-block-theme/references/handoff-package.md` specifies them, one document that both producers ship too.

The agent maps the design to WordPress primitives — templates, template parts, `theme.json`, block styles, and page content an editor can change — rather than reproducing it with hand-written CSS. It plans a blueprint first, then builds section by section and refines its output against the originals in a real browser until it matches as closely as possible.

The source can also be an existing live site: the skill mirrors its pages into a design directory first (`scripts/mirror-site.py`) and then works the same way (`references/live-site-guide.md`). Replacing the old theme on production stays your step; the guide says what a run leaves for it.

## What it does

- **Plans before building.** Reads the design's stylesheets once for its tokens, analyses each distinct view (and its CSS/JS), and writes a blueprint that maps each section to core blocks, maps custom CSS classes to block styles, and records where any behaviour beyond core comes from.
- **`theme.json` is the source of truth.** Design tokens (colours, typography, spacing, layout widths) are unified across the whole design set into `theme.json`. A value written in pixels is a whole number of pixels, breakpoints included.
- **Minimal custom CSS.** Styling is expressed first through block supports, then through block style variations registered in `functions.php` with `register_block_style()`. Any block CSS is split into one file per block type under `assets/css/blocks/` and loaded on demand with `wp_enqueue_block_style()` — never a monolithic stylesheet. Hand-written CSS is a last resort and every rule is reported.
- **Custom blocks kept to a minimum, from the blocks monorepo.** Behaviour beyond core supports tries core features first: patterns, Block Bindings, the Interactivity API on existing blocks, variations and filters.
  - **Reuse:** failing those, the skill reuses a block from the blocks monorepo, by default the [A8C Special Projects blocks monorepo](https://github.com/a8cteam51/special-projects-blocks-monorepo) ([Settings](#settings)). It installs the block's release ZIP and styles it from the theme.
  - **New block:** only when nothing fits does it build a new, project-agnostic `a8csp/` block in a local monorepo clone, then check it in the newest Twenty-* theme and draft its New block proposal. Pushing, the pull request and the proposal wait for your approval. With no blocks repository set, a new block goes in a plugin of the site's own instead.
  - **Never in a theme:** it never creates a block in a theme.
- **Content stays editable.** Parts and templates are plain block markup, page content is written to the pages, and design images go to the media library. Every template lays post content out at content width, so a block can be aligned wide or full in the editor and a page's full-bleed sections are `alignfull` blocks. Nothing a visitor reads is held in a PHP pattern unless the project needs translatable template text. The consequence: page content and media are not in the theme, and reach another environment by a content migration.
- **Markup a person can read.** Every group block carries a name (`metadata.name`: "Hero", "Feature card"), so the tree can be followed in the markup and in the editor's List View. The standards audit fails on a group without one. A setting the editor has a control for is the block's attribute, never a helper class, and each view is compared with its design in the editor, for place, spacing and type, before it is handed back.
- **Refines against the originals.** Uses the Claude in Chrome browser extension to load the original design and the WordPress output side by side in a comparison harness, at an exact width, then compares by eye and by measurement across the design's breakpoints and iterates. The harness and its results sink are served on loopback addresses only, and the copy placed in the Studio site is removed when the server stops.
- **Works inside an A8C Special Projects project repository.** When the Studio site's `wp-content` is a clone of a repository generated from [`a8cteam51/a8csp-project-template`](https://github.com/a8cteam51/a8csp-project-template), the skill switches to *template mode* and builds into that repository's theme and features mu-plugin under its conventions (see [Template mode](#template-mode)).

## Install

```bash
/plugin marketplace add a8cteam51/claude-code-plugins
/plugin install html-to-block-theme@a8cteam51-claude-code-plugins
```

On Claude Code 2.1.275 or later, one step: `/plugin install html-to-block-theme --marketplace a8cteam51/claude-code-plugins`.

## Another agency

Start each site repository from our template, [`a8cteam51/a8csp-project-template`](https://github.com/a8cteam51/a8csp-project-template). It is public, and so is [`a8cteam51/a8csp-configs`](https://github.com/a8cteam51/a8csp-configs), which its Composer and npm dependencies and its CI's reusable workflows come from. In a repository generated from it, in any organisation, template mode, the design's `design/` folder and the one-request skills work as they do for us. A repository made from another template is built as a standalone theme, and the one-request skills do not take it.

The template fills in its own names after it is generated, from two custom properties of the repository: `human-title` and `php-globals-short-prefix`. An owner of the organisation defines them once, as strings:

```bash
gh api -X PUT orgs/<org>/properties/schema/human-title -f value_type=string
gh api -X PUT orgs/<org>/properties/schema/php-globals-short-prefix -f value_type=string
```

A personal account has no custom properties: make site repositories in an organisation.

The fill-in is a GitHub Actions run. It pushes with the run's own token and needs no secret or app, but Actions must be on in the organisation and allow the actions it uses: GitHub's own (`actions/*`) and `shivammathur/setup-php`. The template's CI also calls reusable workflows from `a8cteam51/a8csp-configs`.

## Settings

Three settings let an agency other than ours use its own defaults. Each person sets their own, and a project's `.claude/settings.json` cannot set them for a team. Give them at install with `claude plugin install html-to-block-theme@a8cteam51-claude-code-plugins --config blocks_repo=<owner/name>` (repeat `--config` for each), or change them later with `/plugin configure`. Left unset, each keeps its default, which is how the plugin behaved before it had settings.

| Setting | Default | What it decides |
|---|---|---|
| `github_org` | `a8cteam51` | Where `fig-to-block-theme` makes a new project repository. Outside `a8cteam51`, or without our `team51` command, it makes it with `gh`: from the template, with the two custom properties set, and waits for the fill-in. |
| `blocks_repo` | `a8cteam51/special-projects-blocks-monorepo` | Where a build reuses blocks from and builds new ones. `none`: no shared repository, and each new block is a plugin of the site's own, scaffolded with `@wordpress/create-block`. |
| `forms_plugin` | `jetpack` | The plugin a form uses when the design's documents name none. Only Jetpack has a guide: a form for any other plugin is built as a placeholder that says which form is to come, and the report lists it. |

A fourth setting, `browser`, is for an app that runs Claude Code and has a browser of its own. Leave it empty in a terminal: a build then uses Claude in Chrome. The app passes it for its own sessions, with `claude --settings '{"pluginConfigs":{"html-to-block-theme@a8cteam51-claude-code-plugins":{"options":{"browser":"<plugin>:<skill>"}}}}'`, so that nothing is saved in the person's settings. Its value is the name of a skill that the app loads in the session, which:
- maps each browser tool the guides name (`visual-refinement.md`) to one of the app's;
- says which of their steps for Claude in Chrome do not apply to its browser;
- says how the browser is signed in to the site's wp-admin.

The orchestration and every builder load that skill before any browser work, and stop if it or its tools are missing.

Another organisation's blocks repository works when it is laid out like ours: one plugin per top-level directory (`<dir>/<dir>.php`) with its blocks under `<dir>/src/**/block.json`, releases tagged `<dir>@<version>` with a `<dir>.zip` asset, and, to build a new block in a clone, a plugin at its root that loads the plugins built there. A new block is then made by that repository's own rules.

What is ours and is not a setting:
- **The template.** Template mode, and `fig-to-html` and `sp-site-design-harness` when they place a design in a repository, are written for repositories generated from it ([Another agency](#another-agency)).
- **The standards** in `references/standards.md` are this team's, as are the guides' conventions.

Where this sits among the other plugins, from a design to a built theme: [From a design to a block theme](../../README.md#from-a-design-to-a-block-theme). `scripts/design-pipeline-check.sh`, at the top of this repository, checks everything below at once.

## From a `.fig` in one request

With `fig-to-html` installed too (and `studio-repo-clone`, when the site is still to be made), one request runs the whole chain in one session:

> Take `~/Downloads/Example.fig` all the way to a block theme. Make a new project repository called `example-site` and a Studio site from it.

The `fig-to-block-theme` skill asks everything the stages need at the start, then makes the repository and the site, converts the file, commits the design on a branch, builds the theme and, with Kosh, tests and fixes first the pages and then the built site. It pushes nothing. In our organisation it makes the repository with the `team51` command; elsewhere, or without it, with `gh` in the organisation the `github_org` setting names ([Another agency](#another-agency)). Without either, make the repository first and name it.

## From an approved design in one request

With `sp-site-design-harness` installed too, the same goes for a design made with it, once the partner has signed off the full set of views:

> The partner signed off. Take the approved design all the way to a block theme on my Studio site `example-site`.

The `design-to-block-theme` skill packages the design with the harness's `/prep-handoff`, checks the package, commits it on a branch, builds the theme and, with Kosh, tests and fixes first the pages and then the built site. A design kept outside the site's repository is copied into it first. It pushes nothing and puts nothing on a shared site.

## Prerequisites

- **Claude Code on the pinned models.** The session and the analyzer run on `claude-fable-5-2`, which orchestrates, plans and verifies, and the builder on `claude-opus-5-5`, on a Claude Code recent enough to offer both: the builder at `xhigh` effort and the analyzer at `medium`. Both subagents are pinned, and the skill stops when the session is on another model. The evals check a guide against the model that reads it. The orchestration follows the session's effort: set it to the builder's. `scripts/model-pin.sh --set <model-id> --builder <model-id> [--effort <level>] [--analyzer-effort <level>]` moves every pin at once, after the evals have been run on the new pair.
- **WordPress Studio** with the `studio` CLI on your `PATH` — <https://developer.wordpress.com/studio/>
- A Studio site. The skill makes a new theme on it, and builds into an existing one only when you name it or an earlier run of the skill made it. It never builds into the active theme just because it is active.
- **Google Chrome with the Claude in Chrome extension**, connected to your Claude Code session and granted site permission for `localhost` / `127.0.0.1` (both the served design files and the Studio site are local). The refine phase drives your real browser — expect tabs to open and close. An app that runs the build with a browser of its own does not need it ([Settings](#settings), `browser`).
- **Python 3** (`python3`) — used by `serve-html.sh` to serve the design files and the comparison harness locally, by `mirror-site.py`, `import-media.sh` and `standards-audit.sh`, and by `monorepo-blocks.sh`.
- **The Safe SVG plugin**, when the design has SVG images: they are stored in the media library. The skill installs it, and says so in its summary.
- **[Kosh](https://github.com/a8cteam51/kosh)**, optional. When it is installed, a run goes on after its report: it runs Kosh's functional and accessibility tests on the finished site, fixes what they find in the build, and tests again. Without it the run ends at its report and says the tests were not run.
  Claude Code asks before a run may start a Kosh test by itself, because the test approves its own browser tools. The run brings that prompt to its start, while you are there. To be sure it never asks, in a session that is not in auto mode, add these to `permissions.allow` in `~/.claude/settings.json`:
  ```json
  { "permissions": { "allow": ["Skill(kosh:functional-design)", "Skill(kosh:a11y)"] } }
  ```
- **git**, for the blocks monorepo catalog and clone. The GitHub CLI (`gh`), when signed in, is used for release lookups; otherwise the public GitHub API is.
- **Node 22 or later**, to check a handoff package (`scripts/check-package.mjs`). Node/npm and Composer otherwise only when a run builds a new block in the monorepo.
- **Studio MCP server**, registered once at user scope (it ships with the `studio` CLI):

  ```bash
  claude mcp add --scope user wordpress-studio -- studio mcp
  ```

  The skill uses its block validator (`validate_blocks`) and `scaffold_theme`.

Browser checks use the Claude in Chrome extension's MCP tools (`mcp__claude-in-chrome__*`) directly, or an app's own browser — the plugin no longer bundles a browser MCP server.

## Usage

In a project repository the design is already there, at `design/handoff/`, so the Studio site is all the skill needs:

> Build the block theme on my Studio site `client-dev`.

Anywhere else, name the design directory too:

> Build a block theme from the designs in `~/designs/client/handoff` on my Studio site `my-theme-dev`.

The skill then:

1. Verifies preconditions (the model, the Studio CLI, the tools, the site) and decides which theme it builds into. If the site holds an interrupted run, it resumes that.
2. Tries everything the unattended run needs, so that a permission prompt reaches you while you are there, then writes a blueprint to `<site-path>/.h2bt/blueprint.md` and goes on. It does not wait for the blueprint to be approved. Its summary names what the run changes (the site, the theme, pages it overwrites, plugins it installs) and each decision it took without asking, such as fixing a defect of the design instead of copying it. The report repeats that summary, and lists anything that needs your approval: a push, a pull request, a block proposal.
3. Builds the `theme.json` foundation and the block styles, and installs or builds the blocks the blueprint calls for.
4. Builds each view, the shared header and footer first, validates the block markup, and refines it against the original in Chrome.
5. Reports per-file fidelity, residual drift, custom CSS used (and why), and every block beyond core with its source (and why).
6. With Kosh installed, tests the site it has just finished with Kosh's functional and accessibility tests, in Kosh's own browser. It writes every finding down, fixes each one that is the build's (the theme, or a page the run wrote), runs its own gates again on what changed, and has Kosh test once more. A finding that is not the build's to fix is named in the report with who owns it: a plugin's output, placeholder content, something only a site setting supplies. Kosh is not a gate: a finding that is still there after its fix is reported, first, and does not fail the run.

## Inputs

- **Design directory** — a folder of static `.html` files plus their linked `.css` / `.js` / image / font assets. In a project repository it is the repository's `design/handoff/source/`, found by `scripts/detect-project-template.sh`, and need not be named. Anywhere else you name it, or the package folder that holds it. Or the address of a live site to rebuild, which is mirrored into one.
- **Design documents** (optional) — `DESIGN.md`, `decisions.md` and `views.md`, read from the folder above a design directory named `source`, where `sp-site-design-harness` and `fig-to-html` both leave them, and otherwise from the design directory itself. The blueprint reads them, and the report says what they asked for and which content is still placeholder. A `fig-to-html` package may hold only some of a site's pages: the pages it lacks are reported, not built.
- **Studio site** — path or name. If omitted, the skill lists your sites and asks, unless there is exactly one. It does not pick a site by its name.
- **Project repository** (optional) — an `a8csp-project-template` repository to build into. If the site's `wp-content` isn't a clone of it yet, the skill sets that up with the [`studio-repo-clone`](../studio-repo-clone) plugin first.

## Template mode

`scripts/detect-project-template.sh` recognises a project-template clone by its `mu-plugins/mu-loader.php` and its `a8csp/configs` dependency. Template mode is written for that one template: a repository made from another is built as a standalone theme. It then reads the identifiers the template makes permanent: the theme slug and text domain, the PHP prefix from `.phpcs.xml`, the features mu-plugin, and the PHP, WordPress and Node floors.

The build then follows `references/project-template-guide.md`.

**Where things go:**
- The template's `functions.php` loader stays. Theme code goes in `includes/*.php`, root styles in `assets/sass/`, block CSS in `assets/sass/blocks/*.scss` (built to `assets/css/blocks/`), and theme JS in ES modules under `assets/js/src/`.
- Blocks come from the blocks monorepo, as in standalone runs. Only an exclusion an engineering lead has approved goes in the features mu-plugin: `scaffold-custom-block.sh --exclusion-approved` writes wp-scripts sources, registers them from a blocks manifest, and adds them to `.github/blocks-allowlist`.
- The template's example features (Book post type, WooCommerce cart stylesheet) show how a feature is built in the repository. The run strips each one the build does not itself use, with its own recipe.
- The conversion writes no tests. Under the repository's `tests/` it only deletes what an example's removal recipe names.

**How it's checked:**
- `scripts/standards-audit.sh` detects the template layout.
- `scripts/template-checks.sh --repo <wp-content> [--tests] [--e2e]` runs the repository's CI gates: build integrity, blocks allowlist, PHPCS and PHPStan, ESLint and stylelint, PHPUnit in wp-env, and Playwright. It runs them from a mirror of the tracked files, because the Studio site's `wp-content` also holds Studio's own runtime files.
- `scripts/parity-check.sh` takes pixel-exact full-page baselines and compares against them. Use it before porting a finished standalone build into a template repository or running auto-fixers; the guide ends with that porting recipe. With `--open-disclosures` it takes the shots with every `details` element, accordion item and tab panel open, which a full-page shot otherwise shows closed.

**Extra prerequisites:**
- Node at the repository's `engines.node`.
- A PHP CLI at the repository's PHP floor for Composer. Studio's own builds under `~/.studio/php-bin/` work.
- Docker, only for the wp-env test suites, and only if it is already running: the skill does not start it.

The skill works on a feature branch and never commits to `trunk` or `develop`, which deploy. It pushes and opens a draft PR only when you allow it.

## After the run

A second skill, `change-built-theme`, is for what follows a run: a fix, a design change, a new block style, new page content. The project template's CI does not run the standards audit, so nothing else holds such a change to the guides. The skill sends each change to the guide that governs it and ends with the audit, which it runs on the page content `scripts/export-pages.sh` exports from the site: the run's own page sources do not hold what changed since. The export reads pages and user patterns; `--post-type` names other post types whose block content a change wrote.

> Make the focus ring visible on the dark band, in the theme we built.

### Measuring a build

A run ends by counting what it built, with `scripts/measure-build.py`: the custom CSS beside the design's own and the rung of the ladder it sits at, the values on blocks that are tokens, what stands in for a custom block, the standards audit's counters, what each view showed in the editor, the minutes, and Kosh's findings. The numbers go into the report and into `<site-path>/.h2bt/measure.json`, and in a project repository into `design/build/build.json`. Nothing is judged, and there is no score.

```bash
python3 scripts/measure-build.py --site-path <site-path>                  # a run's build
python3 scripts/measure-build.py --theme-dir <theme> [--content-dir <dir>] [--design-dir <dir>]   # any block theme
python3 scripts/measure-build.py --compare <measure or build.json> <measure or build.json> [...]
```

`--compare` puts two or more builds in one table: the same design built by two versions of the plugin, or a build beside a theme the plugin did not make. Ipsum, the theme WordPress 7.2 ships, is a useful second column: it writes its own rules down, and holds 86% of its style declarations in `theme.json`.

## Notes

- All WP-CLI runs go through `studio wp ... --path=<site>` (Studio sites use SQLite); never bare `wp`.
- Page-content writes are SQLite-serial and use a sentinel-verified staged PHP script — do not parallelise them.
- Design images are imported with `scripts/import-media.sh`, which can be run again without uploading anything twice and keeps the run's media manifest.
- A run tries the theme on content its design does not show, with `scripts/sample-content.sh`, which removes that content again. `scripts/store-inventory.sh` lists what a live store's extensions print before its theme is replaced.
- The guides are written for WordPress 7.2, and a run stops on an older core. `scripts/render-probe.sh` shows what the installed core prints for a piece of block markup, without writing to the database.
- A run keeps its state and its records in `<site-path>/.h2bt/`: the facts of the run (`run.json`), the blueprint with each view's status, each builder's result, the page sources, the report, the lessons for that site, and `plugin-findings.md`, the generic findings to port back into this plugin. A run that was interrupted is resumed from those files: ask for the build again and it goes on from the blueprint, without analysing again. In a project repository the run also commits a copy of the report, the blueprint, the lessons and Kosh's findings at `design/build/`, for whoever takes the build over on another machine.
- What the run changes for its own use it puts back: WordPress's development mode, the comparison harness, temporary files. What it changes and leaves (the active theme, the front page, plugins) is listed in the report.
