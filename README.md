# Automattic Special Projects Claude Code Plugins

Claude Code plugins built by [Automattic's Special Projects team](https://specialprojects.automattic.com/) for WordPress development, security, and client work.

## Install

Add the marketplace once, then install whichever plugins you need:

```bash
/plugin marketplace add a8cteam51/claude-code-plugins
/plugin install <plugin-name>@a8cteam51-claude-code-plugins
```

Taking a design to a block theme uses several of these in a row: [From a design to a block theme](#from-a-design-to-a-block-theme) has the order, what each needs, and where each leaves its work.

| Plugin | What it does | Trigger |
| --- | --- | --- |
| [plugin-review](#plugin-review) | Security review a WordPress plugin and produce an approve/conditional/reject report | `/plugin-review [slug or URL]` |
| [pr-feedback](#pr-feedback) | Work through unresolved GitHub PR review threads and apply the valid fixes | `/pr-addr-feedback <PR URL>` |
| [studio-repo-clone](#studio-repo-clone) | Back a local WordPress Studio site with a GitHub repo as its `wp-content` | `/studio-repo-clone:init` |
| [wpbakery-to-gutenberg](#wpbakery-to-gutenberg) | Convert WPBakery pages on a Studio site to Gutenberg block markup in place | `/wpbakery-to-gutenberg:wpbakery-batch`, natural language |
| [html-to-block-theme](#html-to-block-theme) | Turn static HTML/CSS/JS designs into a standards-driven WordPress block theme | Natural language |
| [figma-extract](#figma-extract) | Pull images and design context out of the current Figma selection | `/figma-extract:extract` |
| [fig-to-html](#fig-to-html) | Convert frames of a Figma `.fig` export to responsive HTML/CSS/JS, from the file alone | Natural language |
| [sp-site-design-harness](plugins/sp-site-design-harness/README.md) | Design a site from a brief: research, homepage options, the rest of the site as HTML, and a handoff package for html-to-block-theme | Natural language, `/prep-handoff`, `/iterate` |
| [poseidon-local](#poseidon-local) | Run the Poseidon plan/implement agents locally instead of via GitHub Actions | `/poseidon-plan`, `/poseidon-implement` |
| [ai-canvas](#ai-canvas) | Design a WordPress page locally as a full-width Custom HTML block, then move it to the site through your logged-in Chrome with no connection setup | Natural language |
| [site-launch-comparison](#site-launch-comparison) | Screenshot two versions of a site and build a side-by-side before/after report | Natural language |
| [vip-plugin-updates](#vip-plugin-updates) | Turn a folder of plugin zips into one PR per plugin against a VIP repo that vendors its plugins | Natural language |
| [pressable-to-wpcom-migration](#pressable-to-wpcom-migration) | Audit a Pressable site for a move to WordPress.com, generate its runbook, and work through the migration with checks | Natural language |
| [fresh-eyes-review](#fresh-eyes-review) | Re-check a change Claude just made for missed bugs and regressions, then fix them | Natural language |
| [tumblr-to-block-theme](#tumblr-to-block-theme) | Turn a Tumblr theme's HTML into a WordPress block theme in one quick pass | Natural language |
| [exposed-files](#exposed-files) | Find database dumps, exports, backups and logs anyone can download from a site, rate them, and guide the cleanup | Natural language |
| [studio-site-delivery](#studio-site-delivery) | Hand a local Studio build over to WordPress.com: the site, the repository with the local history, and all the content, or a pull request for a site that exists | Natural language |

## From a design to a block theme

Four plugins take a design to a WordPress block theme on a local Studio site. Each has its own README; this section is the order they go in, what each needs, and where each leaves its work.

```text
a Figma .fig file ──► fig-to-html ─────────────┐
                                               ├──► design/handoff/ ──► html-to-block-theme ──► Kosh
a brief, no design ──► sp-site-design-harness ─┘        (in the project's repository)
```

### Before you start

Add the marketplace and install the plugins, from a terminal:

```bash
claude plugin marketplace add a8cteam51/claude-code-plugins
claude plugin marketplace update a8cteam51-claude-code-plugins
claude plugin install studio-repo-clone@a8cteam51-claude-code-plugins
claude plugin install fig-to-html@a8cteam51-claude-code-plugins
claude plugin install html-to-block-theme@a8cteam51-claude-code-plugins
claude plugin install sp-site-design-harness@a8cteam51-claude-code-plugins   # only to design from a brief

claude plugin install kosh --marketplace a8cteam51/kosh   # optional: tests the pages, then the finished build
```

Then check the computer. The script changes nothing, and prints the command that puts right each thing it finds missing or out of date:

```bash
bash ~/.claude/plugins/marketplaces/a8cteam51-claude-code-plugins/scripts/design-pipeline-check.sh
```

It covers Claude Code and each plugin's version, the Studio CLI and its MCP server, Node, Python, `unzip`, `git`, and the browsers. Three things it cannot see, and names for you to check:

- The Claude in Chrome extension is installed, connected to the session, and allowed on `localhost` and `127.0.0.1`.
- The session that runs html-to-block-theme is on the model its README names.
- A plugin installed or updated while a session is open is not in that session. Start a new one.

### In one request

The three steps below can be asked for as one, in a session on the model html-to-block-theme's README names:

> Take `~/Downloads/Example.fig` all the way to a block theme. Make a new project repository called `example-site` and a Studio site from it.

html-to-block-theme's `fig-to-block-theme` skill then asks every question at the start and runs the steps in order, with nobody between them. It commits on a branch and pushes nothing. The steps are also how to do it by hand, one at a time.

A design made with sp-site-design-harness has the same, once the partner has signed off the full set of views:

> The partner signed off. Take the approved design all the way to a block theme on my Studio site `example-site`.

html-to-block-theme's `design-to-block-theme` skill then packages the design with the harness's `/prep-handoff`, checks the package, commits it and builds, in the same way.

### 1. The repository and the site

The design, the theme and the site's code all live in the project's repository, which is the site's `wp-content`.

1. Make the repository from [`a8cteam51/a8csp-project-template`](https://github.com/a8cteam51/a8csp-project-template), as its README describes. With the `team51` command: `team51 github:create-repository <name> --type=project`, which needs no site on any host. The template is public: another agency generates its site repositories from it too, in its own organisation ([html-to-block-theme § Another agency](plugins/html-to-block-theme/README.md#another-agency)).
2. Put it in a Studio site as `wp-content`, with `studio-repo-clone`:

   > Set up a new Studio site called `example-site` from the repository `a8cteam51/example-site`.

A repository made from the template before December 2026 has no rule that keeps `design/` out of a deploy. Each plugin checks for it before it writes anything, adds the missing lines to `.deployignore` (and `.gitignore`), and says so. Commit them with the design.

### 2. The design, as HTML

Start Claude Code **in the repository** (`<site>/wp-content`), so the package lands in `design/handoff/` without being told where.

**From a Figma file.** Save a local copy of the file from Figma (File → Save local copy), keep the `.fig` outside the repository, and say:

> Convert the homepage in `~/Downloads/Example.fig` to HTML.

fig-to-html asks which frames, draws each frame's picture from the file to check its pages against, and writes the package. If you have 1:1 PNG exports from Figma, name their folder and it checks against those instead. With Kosh installed it ends by testing the pages it wrote: Kosh's functional and accessibility tests, one round of fixes, and the tests once more. Its findings are in `design/kosh-findings.md`.

**From a brief.** With no design, `sp-site-design-harness` makes one: `research-intake`, then `create-design` for homepage options, then `/prep-handoff` once a direction is chosen. It writes `research/`, `directions/` and `handoff/` under `design/`. With Kosh installed, `/prep-handoff` ends the same way fig-to-html does: Kosh's two tests on the pages, one round of fixes, and the tests once more.

Either way the result is the same package:

```text
design/
  handoff/
    DESIGN.md  decisions.md  views.md
    source/            the pages as HTML, and their assets
```

What each file holds, and what each producer adds, is in [`shared/handoff-package.md`](shared/handoff-package.md), which all three plugins ship.

Commit `design/handoff/` on a branch. Nothing commits it for you. Commit `.deployignore` and `.gitignore` with it when either shows as changed: `studio-repo-clone` adds Studio's lines to `.gitignore` when the repository lacked them, and html-to-block-theme asks about anything uncommitted outside `design/` before it builds.

### 3. The theme

Start a **new** Claude Code session on the model html-to-block-theme's README names, with the Studio site running and Chrome open, and say:

> Build the block theme from this repository's design on my Studio site `example-site`.

It finds `design/handoff/` by itself. It asks its questions at the start, tries each permission it will need while you are there, and then runs to its report without stopping. With Kosh installed it goes on from there: it tests the site, fixes what the tests find in the build, and tests once more.

What to expect while it runs:

- **It takes hours, not minutes.** One earlier build of sixteen views ran across two days.
- **It drives your real Chrome.** Tabs open and close for the whole run. Kosh uses a browser of its own.
- **A permission prompt stops it until you answer.** The trial at the start is there to bring those forward, Kosh's included: Claude Code asks before a run may start a Kosh test by itself. In auto mode it does not ask. In any other mode, answer that prompt so it does not ask again, or add the two rules html-to-block-theme's README gives, and the Kosh phase runs with no prompt. Kosh's own `approve_browser_tools` option is not needed for this.
- **It can be resumed.** Its state is on disk. Say the same sentence again and it takes up where it stopped.

### Where everything is afterwards

| What | Where |
|---|---|
| The design package | `<repository>/design/handoff/`, committed with the repository |
| What fig-to-html read from the `.fig` | `<repository>/design/extract/`, ignored by git |
| The theme | Under `<repository>/themes/`, on the run's branch |
| The build's report, blueprint and records | `<site>/.h2bt/` (`report.md` first), on this computer only. The run commits a copy of the report, the blueprint, the lessons and Kosh's findings at `<repository>/design/build/` |
| Kosh's reports | `kosh-reports/` in the folder the session started in. The build's report gives the path |
| Page content, images and menus | The Studio site's database and media library. Another environment gets them by a content migration, not by a deploy |

Pushing the branch and opening a pull request are yours to do, or to ask for.

### A later change

Do not run the conversion again over a built theme. Say what to change; the `change-built-theme` skill (part of html-to-block-theme) holds the change to the same guides and ends with the same audit. For a change to the design itself before the build, the harness has `/iterate`.

## plugin-review

Automated WordPress plugin security review and risk assessment. Point it at any plugin slug, wordpress.org URL, or local plugin directory and get a structured report with an approve/conditional/reject recommendation.

**What's included:**

- **plugin-review skill** - Full security review workflow: static analysis, vulnerability database checks, manual code review, and risk rating

**What it checks:**

- PHPCS with WordPress security sniffs
- Grep-based scanning for 29 vulnerability signatures (PHP + JS)
- WPScan vulnerability database (optional, requires free API key)
- NVD CVE database
- WordPress.org metadata (installs, ratings, reviews, support forum)
- GitHub repository signals
- Manual code review of AJAX handlers, REST routes, shortcodes, file uploads

**Requirements:**

- PHP, Composer, PHPCS (auto-detected by dependency checker)
- `WPSCAN_API_TOKEN` environment variable (optional, for WPScan lookups — get a free key at https://wpscan.com/register)

```bash
# Install plugin review
/plugin install plugin-review@a8cteam51-claude-code-plugins

# Review a plugin by slug
/plugin-review akismet

# Review a plugin by URL
/plugin-review https://wordpress.org/plugins/contact-form-7/

# Review the plugin in the current directory
/plugin-review
```

## pr-feedback

Address unresolved PR review comments directly from Claude Code. Point it at any GitHub PR URL and it fetches open review threads, evaluates whether the feedback is valid, applies clear fixes automatically, and surfaces questionable feedback for your decision.

**What's included:**

- **pr-addr-feedback command** - Slash command that processes unresolved review threads one by one

**What it does:**

- Fetches unresolved review threads via GitHub GraphQL API
- Reads the relevant code context for each comment
- Evaluates whether feedback is technically valid or a style preference
- Applies valid fixes automatically with minimal changes
- Prompts you on questionable feedback before acting
- Prints a summary table of all actions taken

**Requirements:**

- `gh` CLI authenticated with access to the target repo

```bash
# Install pr-feedback
/plugin install pr-feedback@a8cteam51-claude-code-plugins

# Address feedback on a PR
/pr-addr-feedback https://github.com/org/repo/pull/123
```

## studio-repo-clone

Back a local WordPress [Studio](https://developer.wordpress.com/studio/) site with a GitHub repo as its `wp-content`. Either scaffold a brand-new site from scratch, or convert an existing site's `wp-content` into a clone while preserving its uploads, SQLite database, and installed plugins and themes.

**What's included:**

- **`/studio-repo-clone:init` command** - Explicit slash command with `<owner/repo|git-url> [project-name]` arguments
- **clone-new-site skill** - Natural-language trigger for phrases like "spin up a Studio site from <repo>"
- **clone-into-existing-site skill** - Converts an already-working site's `wp-content` into a clone, preserving uploads, the SQLite database, the `db.php` drop-in, the `sqlite-database-integration` mu-plugin, and installed plugins/themes
- **scaffold.sh / clone-into-existing-site.sh** - Deterministic bash scripts that do all filesystem work; the agent only gathers inputs
- **install-safety-net.sh** - Installs and activates [safety-net](https://github.com/a8cteam51/safety-net) into every site it sets up, so a fresh clone of a production `wp-content` can't email real users or reach Jetpack from a developer's laptop. `scaffold.sh --no-safety-net` leaves it out of a site that starts empty, and `pull-database.sh` installs it before a hosted site's database is imported

**What it does (new sites):**

- Preflights repo access with `git ls-remote` so private-repo auth failures surface before any download
- Downloads `wordpress.org/latest.zip` and SHA1-verifies the archive
- Stages WordPress + the cloned repo (as `wp-content`) in a temp dir, then moves into the target as the last step
- Patches `wp-content/.gitignore` to ignore Studio-generated files (`/database`, `/db.php`, `/index.php`), anchored to the wp-content root so unrelated `index.php` files in themes/plugins are unaffected
- Creates and starts a Studio site at the target via `studio site create` (SQLite, default WP/PHP versions)

**What it does (existing sites):**

- Confirms the exact set of moves with you before mutating anything
- Moves the current `wp-content` aside, clones the repo in its place, then moves `uploads/`, `database/`, `db.php`, and `mu-plugins/sqlite-database-integration/` back as whole units
- Restores `plugins/` and `themes/` child by child, so plugins and themes committed to the repo survive and only conflicting names are overwritten by the local copy

**Requirements:**

- `curl`, `unzip`, `git`, and `studio` (Studio CLI 1.8+) on `$PATH`
- A working git credential helper for private repos (e.g. `gh auth login` or SSH agent)

```bash
# Install studio-repo-clone
/plugin install studio-repo-clone@a8cteam51-claude-code-plugins

# Scaffold a site from a repo shorthand
/studio-repo-clone:init Automattic/some-repo

# Scaffold with an explicit project name
/studio-repo-clone:init Automattic/some-repo my-cool-project

# Convert an existing site — trigger the skill in natural language:
# > point my local site my-cool-project at Automattic/some-repo
```

## wpbakery-to-gutenberg

Convert a WPBakery (Visual Composer) page on a local WordPress [Studio](https://developer.wordpress.com/studio/) site to Gutenberg block markup in place. Hand it a page URL on a running Studio site and it resolves the URL to a post ID, extracts WPBakery's compiled CSS from the rendered page, walks the shortcode tree using a documented mapping table, validates the converted blocks against the site's real block editor, and writes the result back as a new revision.

**What's included:**

- **wpbakery-to-gutenberg skill** - Natural-language trigger for phrases like "convert this page", "migrate this page to blocks", or "convert WPBakery on <URL>"
- **`/wpbakery-to-gutenberg:wpbakery-batch` command** - Batch mode over a whole site: discovers candidate pages, asks you to scope the run, then dispatches **one subagent per page** so the main context only ever holds the candidate list and per-page summaries — never the post content or block markup — and writes a single combined report
- **references/shortcode-mappings.md** - Source of truth for `vc_*` shortcode → block mappings, including attribute decoders for `link=`, `font_container=`, and `css=`
- **scripts/update-post-content.php.tmpl** - Sentinel-verified PHP write template, staged inside the site directory to work around `studio wp eval-file -` silently no-op'ing on stdin heredocs

**What it does:**

- Resolves the page URL to a post ID via `url_to_postid` and verifies the post actually contains `[vc_` shortcodes before doing any work
- Fetches the rendered page and extracts WPBakery's `<style data-type="vc_shortcodes-custom-css">` block so per-shortcode `.vc_custom_*` styling can be applied to the converted block attributes
- Walks the shortcode tree depth-first, applying the mappings table and decoding `link=` / `font_container=` / `css=` attributes
- Downgrades unknown `vc_*` shortcodes to `core/html` with a `TODO(wpbakery-migration)` comment rather than inventing mappings
- Validates the converted markup via the Studio MCP `validate_blocks` tool (runs each block through the editor's real `save()` and returns the expected HTML for mismatches), with auto-fix from the expected HTML and a two-call ceiling
- Captures the pre-write revision ID so the rollback instructions in the final report are unambiguous
- Writes back via a staged PHP script with a sentinel echo, re-reads the post to confirm `<!-- wp:` markup landed, and smoke-tests the rendered page

**Requirements:**

- `studio` (Studio CLI 1.8+), `curl`, `perl` on `$PATH`
- Studio MCP server registered in Claude Code (one-time: `claude mcp add --scope user wordpress-studio -- studio mcp`) for the `validate_blocks` validation pass
- The target Studio site must be running

```bash
# Install wpbakery-to-gutenberg
/plugin install wpbakery-to-gutenberg@a8cteam51-claude-code-plugins

# Then trigger the skill in natural language with a page URL on the running site:
# > convert this page: http://localhost:8881/about-us/

# Or batch-convert a whole site
/wpbakery-to-gutenberg:wpbakery-batch ~/Studio/my-site
```

## html-to-block-theme

Convert a set of static HTML/CSS/JS design files into a standards-driven **WordPress block theme** on a local [Studio](https://developer.wordpress.com/studio/) site. The files can be a handoff package from `sp-site-design-harness` or `fig-to-html`, or files exported from **Claude Design**. The agent maps the design to WordPress primitives — templates, template parts, block patterns, `theme.json`, block styles, and page content — rather than reproducing it with hand-written CSS. It plans a blueprint first, then builds section by section and refines against the originals in a real browser.

**What's included:**

- **html-to-block-theme skill** - Natural-language trigger for phrases like "build the block theme on my Studio site" (in a project repository, where the design is at `design/handoff/`) or "build a block theme from the designs in ~/designs/client/handoff"
- **fig-to-block-theme skill** - One request from a Figma `.fig` file to a built theme: it asks every question at the start, then runs `studio-repo-clone`, `fig-to-html` and the build in order, and pushes nothing
- **design-to-block-theme skill** - One request from an approved sp-site-design-harness design to a built theme: it packages the design with `/prep-handoff`, commits it and runs the build, and pushes nothing
- **change-built-theme skill** - For changes to a theme after its run: sends each change to the guide that governs it and ends with the standards audit, run on the page content `export-pages.sh` exports from the site
- **blueprint-analyzer / section-builder agents** - Subagents for the planning pass and per-section build, keeping design HTML out of the main context
- **scripts/** - `scaffold-custom-block.sh`, `serve-html.sh`, `standards-audit.sh`, and a sentinel-verified `write-page-content.php.tmpl`
- **No bundled browser server** - Browser checks go through the Claude in Chrome extension

**What it does:**

- **Plans before building** — analyses every HTML file and its linked CSS/JS, then writes a blueprint to `<site-path>/.h2bt/blueprint.md` and builds from it without waiting for approval; in a project repository the design is read from `design/handoff/`
- **Makes `theme.json` the source of truth** — design tokens (colour, typography, spacing, layout widths) are unified across the whole design set
- **Minimises custom CSS** — styling goes through block supports first, then block style variations registered with `register_block_style()`; any block CSS is split per block type under `assets/css/blocks/` and loaded on demand with `wp_enqueue_block_style()`, never as one monolithic stylesheet. Hand-written CSS is a last resort and every rule is reported
- **Keeps custom blocks to a minimum, from the blocks monorepo** — core features first (patterns, Block Bindings, the Interactivity API on existing blocks), then a block from the [A8C Special Projects blocks monorepo](https://github.com/a8cteam51/special-projects-blocks-monorepo), and only then a new project-agnostic block built in a monorepo clone. It never creates a block in a theme
- **Refines against the originals** — loads the original design and the WordPress output side by side in a comparison harness, through the Claude in Chrome extension, at an exact width, then iterates
- Reports per-file fidelity, residual drift, custom CSS used (and why), and custom blocks created (and why)
- **Then tests what it built**, when the [Kosh](https://github.com/a8cteam51/kosh) plugin is installed: runs Kosh's functional and accessibility tests on the finished site, fixes the findings that are the build's, and tests again

**Requirements:**

- `studio` (Studio CLI) on `$PATH`, and a Studio site. The skill makes a new theme on it, or in a project repository builds into the repository's theme
- Studio MCP server registered: `claude mcp add --scope user wordpress-studio -- studio mcp`
- Google Chrome with the Claude in Chrome extension, connected to the session and allowed on `localhost` and `127.0.0.1`
- Python 3, and a session on the model the plugin's README names

```bash
# Install html-to-block-theme
/plugin install html-to-block-theme@a8cteam51-claude-code-plugins

# Then trigger the skill in natural language:
# > Build a block theme from the designs in ~/designs/client/handoff on my Studio site my-theme-dev.
# In a project repository the design is found at design/handoff/, so the site is enough:
# > Build the block theme on my Studio site client-dev.
```

## figma-extract

Extract images and design context from the **current Figma selection** straight out of Figma desktop's local **Dev Mode MCP** server — no Figma API token, no cloud round-trip.

**What's included:**

- **extract-figma-assets skill** - Natural-language trigger for phrases like "extract the assets from this Figma frame"
- **`/figma-extract:extract` command** - Slash command taking `[node-id|figma-url] [--out <dir>] [--context]`
- **scripts/extract-figma-assets.mjs** - Standalone Node script; uses only Node built-ins, so there is no npm install

**What it does:**

Writes to an output directory (default `./figma-extract`). By default it saves **images only**; pass `--context` (alias `--full`) to also save the design-context files.

| File | Contents | When |
| --- | --- | --- |
| `assets/*` | Every referenced image — PNG, JPG, GIF, WEBP, SVG — original filenames preserved | always |
| `assets/manifest.json` | Maps each design-context variable (`constName`) → filename, kind (`raster`/`svg`), source URL, relative path | always |
| `screenshot.png` | A render of the selection | unless `--no-screenshot` |
| `code.tsx` | Figma-generated reference code (trailing LLM-instruction text stripped) | `--context` |
| `variables.json` | Published Figma variables for the selection | `--context` |
| `metadata.xml` | The node's structural metadata | `--context` |

It opens an MCP session to `http://127.0.0.1:3845/mcp`, calls `get_design_context` / `get_variable_defs` / `get_metadata` / `get_screenshot`, parses the `const imgFoo = "..."` declarations out of the returned code, and downloads each asset (4 in parallel, with per-asset timeouts and a cache check so re-runs are cheap). A selection referencing no placed images is still a success.

**Requirements:**

- **Figma desktop** running with **Dev Mode MCP enabled** (Figma → Preferences → *Enable Dev Mode MCP server*)
- A frame/node selected in Figma, or an explicit node id / URL
- **Node.js 20+** on `$PATH`

```bash
# Install figma-extract
/plugin install figma-extract@a8cteam51-claude-code-plugins

# Current selection → ./figma-extract
/figma-extract:extract

# A specific node, into a chosen directory
/figma-extract:extract 1:23 --out ./design
```

## fig-to-html

Convert frames of a Figma `.fig` export into responsive vanilla HTML, CSS and JavaScript, working from the file alone: no Figma app, account or API.

**What's included:**

- **fig-to-html skill** - Natural-language trigger for phrases like "convert the homepage in this .fig to HTML"
- **scripts/fig.mjs** - Standalone reader for `.fig` files, which also draws a frame as a PNG; uses only Node built-ins, so there is no npm install

**What it does:**

Reads the frames you name: structure, text, tokens, the images each frame draws, vector artwork as SVG, and the designer's annotations. Writes one HTML file per page with the desktop frame as the source of truth and the mobile frame as the narrow end, checks each page against a picture of its frame that the reader draws from the file (or a 1:1 PNG export from Figma, where you supply one), and writes the same handoff package as `sp-site-design-harness`: `DESIGN.md`, `decisions.md` (with the designer's notes) and `views.md`, beside a `source/` folder. In a project repository the package is written to `design/handoff/`, where `html-to-block-theme` finds it; anywhere else you name the directory. With the Kosh plugin installed, the run then tests the pages with Kosh's functional and accessibility tests, fixes what is the pages' own, and tests once more.

**Requirements:** Node.js 22.15+. `unzip` when reading a `.fig` directly. Chrome, Chromium, Edge or Brave to draw each frame's picture.

**Usage:**

```bash
# Install fig-to-html
/plugin install fig-to-html@a8cteam51-claude-code-plugins

# Then trigger the skill in natural language:
# > Convert the homepage in ~/Downloads/Client.fig to HTML.
```

## poseidon-local

Run the [Poseidon](https://github.com/a8cteam51/poseidon-actions) **plan** and **implement** agents locally in your Claude Code session instead of via GitHub Actions — on the model you choose. In CI each agent is a composite action wrapping `anthropics/claude-code-action` with a fixed model and a hard turn cap; this plugin runs the same agents in your session, so you pick the model with `/model` and there is no turn cap.

**What's included:**

| Command | Ports | What it does |
| --- | --- | --- |
| `/poseidon-plan [owner/repo] <issue> [site:<blog-id>]` | `issue-plan` | Reads the issue, gathers site context via the `team51` MCP, posts a build-ready `### Poseidon plan` comment |
| `/poseidon-implement [owner/repo] <issue>` | `issue-implement` | Reads the approved plan, implements on `fix/issue-N` (Git Flow aware), lints, opens the PR(s) |

**Always up to date — nothing cached.** Neither skill stores the Poseidon instructions. Each run fetches the upstream `action.yml` live from `poseidon-actions@trunk` with `gh` and follows both embedded instruction blocks, so behaviour always tracks the deployed Poseidon version.

**Local deltas vs CI:**

- **MCP** — your local `team51` MCP replaces the OpsOasis credential-brokering gateway
- **Identity** — you act as your own `gh` user (CI used the `t51eng-poseidon[bot]` App)
- **Questions** — if the plan agent needs clarification it asks you in-session and continues, instead of posting a questions comment and waiting for a label re-add
- **Dropped** — run-tokens, progress pings, cost telemetry, `poseidon-pr` labeling, and the `pr-review-fix` auto-chain
- **Not ported** — `issue-implement-v2` (Pressable clone + Playwright verify)

**Requirements:**

- `gh` authenticated with access to **`a8cteam51/poseidon-actions`** (to fetch the instructions) and to the target repo
- For site-specific tickets: the `team51` MCP server (`mcp__team51__wpcom_*` / `pressable_*`)
- `poseidon-implement` must run from inside a clone of the target repo

```bash
# Install poseidon-local
/plugin install poseidon-local@a8cteam51-claude-code-plugins

# Plan an issue (set your model first with /model)
/poseidon-plan a8cteam51/some-repo 45

# Implement the approved plan, from inside a clone of the repo
/poseidon-implement 45
```

## ai-canvas

Design a WordPress page with Claude on your own computer, then move it to your site when it is ready. Claude writes the page as a single full-width Custom HTML block (markup, CSS, and JS) in a local folder, shows it in a local preview, and changes it on your feedback. Nothing touches the site until you ask; then the page goes in through your own logged-in Chrome, with no password, key, or connection to set up. The site needs [Jamie's Visual HTML Editor](https://wordpress.org/plugins/jamies-visual-html-editor/) from the plugin directory, which gives the block full-width alignment and lets the site owner click text and images on the finished page to edit them in wp-admin. Both skills are written for non-technical users.

**What's included:**

- **design skill** - Local design loop: one block per page in `ai-canvas/<slug>/block.html`, saved where the user chooses (the skill asks; the Desktop is the usual answer), a lint for the rules WordPress enforces silently, five preview pages (the page inside a stand-in header and footer, the page alone, the page as wp-admin's editor shows it, the page under a hostile theme stylesheet, the page at phone width), snapshots for "undo that", and performance and WCAG 2.1 AA rules applied on the first draft
- **publish skill** - Asks whether the page keeps the site's header and footer (**AI Canvas** template) or stands alone (**AI Canvas (blank)**), creates whichever template the site lacks, moves the page into wp-admin by clipboard through the post editor's Code editor, refuses to save unless the editor holds exactly the local page, saves a draft, and checks the result on the site; also sends later changes, brings a page edited on the site back down, and makes a draft live on request
- **scripts/canvas.sh** - Local helper that never contacts a site: `lint`, `preview`, `serve`, `keep`, `undo`, `hash`, `copy`, `paste`, `record`, `status`, `contrast`; needs only bash and the system's standard tools
- **scripts/report.js** - `aiCanvasReport()` in every preview page: one line of JSON covering script errors, heading structure, overflow, images, target sizes, and which theme styles reached the block

**What it does:**

- Keeps the page on your computer while you and Claude work on it, and moves it to the site only when you ask
- Verifies like a user: opens the preview in Chrome, reads the report, screenshots, uses the widgets by mouse and keyboard, checks phone width; after publishing, checks the page inside the real theme
- Publishes byte for byte: the page travels by clipboard rather than through the model, and matching hashes are required before and after the save
- Notices when a page was edited in wp-admin since it was last sent, and brings that version down before changing anything

**Requirements:**

- A WordPress site with a block theme and [Jamie's Visual HTML Editor](https://wordpress.org/plugins/jamies-visual-html-editor/) active
- You, logged in to wp-admin in Chrome as an Administrator, and [Claude in Chrome](https://claude.com/chrome) for publishing and for visual checks

```bash
# Install ai-canvas
/plugin install ai-canvas@a8cteam51-claude-code-plugins

# Design locally
# > build me a landing page for our spring launch
# > undo that change

# Move it to the site when it is right
# > put it on my site https://example.com
# > make it live
```

## site-launch-comparison

Capture full-page **before/after screenshots of two versions of a website** and build a self-contained, side-by-side HTML report you can open, scroll, and hand to a client. Built for relaunches — re-themes, redesigns, replatforms — and equally useful for routine staging-vs-production design QA. Stack-agnostic: WordPress/WooCommerce, a static site, or anything else serving HTML.

**What's included:**

- **site-launch-comparison skill** - Natural-language trigger for phrases like "compare our staging and production sites" or "screenshot the before and after"
- **scripts/setup_browser.sh** - Cross-platform headless Chromium install; falls back to unpacking Chromium's shared libraries into a local prefix when there's no root
- **scripts/discover_pages.py** - Intersects both sites' sitemaps and nav, keeps only URLs that return 200 on both, and ranks them so you get one of each template type
- **scripts/capture.py / capture_all.sh** - Resumable full-page capture at desktop and mobile viewports
- **scripts/build_report.py** - Assembles the side-by-side HTML report
- **references/troubleshooting.md** - Auth, bot blocks, mismatched URLs, output size

**What it does:**

- Proposes a page list for you to approve before spending time capturing anything
- Captures each page full-height at 1440px and 390px, with a viewport toggle in the report
- Waits out "Checking your browser" bot-check interstitials and validates page height before saving, so a challenge page never gets shipped as a screenshot
- Suppresses cookie banners, chat widgets and newsletter modals, and pre-scrolls each page so lazy-loaded images actually render
- Merges pages served at several URLs into one row (`/shop/` and `/products/`, `/cart/` and `/checkout/` when empty)
- Flags pages whose before and after are pixel-identical — usually a page the migration missed
- Resumable and budget-limited, so a long capture survives agent shells that cap each call at a couple of minutes

**Requirements:**

- Python 3.9+ and `pip install playwright pillow` (the setup script does this)
- macOS, Linux, or WSL. On a rootless Linux sandbox `apt-get` is used to fetch Chromium's libraries without installing them system-wide
- Roughly 10–20 seconds per screenshot. A 14-page, two-viewport run takes about 15 minutes and produces 100–200 MB of PNGs, so keep the output out of git or pass `--no-full`

```bash
# Install site-launch-comparison
/plugin install site-launch-comparison@a8cteam51-claude-code-plugins

# Then trigger the skill in natural language:
# > We just re-themed the client's store. Old site is at https://staging.example.com,
# > new one is live at https://www.example.com. Grab before/after screenshots of the
# > main pages and put them in one page I can send the client.

# Or name the pages yourself and it skips discovery:
# > Compare https://staging.example.com against https://www.example.com on
# > /, /shop/, and /about/. Desktop only.
```

## vip-plugin-updates

Turn a folder of downloaded plugin zips into **one pull request per plugin** against a WordPress VIP repo that vendors its plugins in git. VIP's dashboard generates these PRs only for repos inside the `wpcomvip` organisation, so repos owned elsewhere — `Automattic/store.a8c.com`, `Automattic/mercantile.wordpress.org` — do the job by hand every month, for a dozen plugins at a time. You download the zips (most are premium, behind vendor logins) and merge and test; everything between is the skill's.

**What's included:**

- **vip-plugin-updates skill** - Natural-language trigger for phrases like "the new plugin zips are in ~/Downloads/store-plugins, open the update PRs" or "run the monthly plugin updates"
- **scripts/detect_repo.sh** - Reads the testing branch, production branch, plugins directory, PR label, production-branch guard workflows and process docs out of the repo itself, so a repo it has never seen needs no configuration
- **scripts/stage_updates.sh** - Unpacks zips and loose folders into one clean staging directory: wrappers removed, `__MACOSX`/`.DS_Store` stripped, flat archives given a slug from the archive name
- **scripts/plugin_inventory.py** - Matches staged plugins to vendored ones, reads versions with fallbacks for unusable headers, and compares with a PHP-compatible `version_compare`
- **scripts/open_plugin_pr.sh** - One plugin per run: branch, swap, commit, push, PR, return to where you started
- **references/troubleshooting.md** - Unreadable versions, slug mismatches, awkward zip layouts, `.gitignore` swallowing plugin files, `gh` failures, recovering a half-finished run

**What it does:**

- Opens one PR per plugin, never a batch, so a plugin that breaks the site is one revert
- Treats the branch as the authority on what gets updated: a zip with no counterpart tracked on that branch is skipped, never added, and "tracked" is asked of git rather than inferred from a directory sitting on disk
- Stops for a decision on downgrades and on updates that would delete files someone patched by hand in the vendored copy
- Recovers versions that a script cannot parse — `@@VERSION@@` build placeholders, missing headers — from version constants, `readme.txt`'s `Stable tag`, `composer.json` or the zip name, without ever editing the vendor's files
- Follows the repo's own process docs where they differ from the skill's defaults, and reads production-branch guard workflows before the production pass instead of running into a red required check
- Hands back after each pass — it never merges a PR, pushes to a base branch, or claims the site was tested

**Requirements:**

- `git`, `rsync`, `unzip`, `python3`
- `gh` authenticated with push access to the repo
- A local working copy of the target repo, and a folder of plugin zips you downloaded

```bash
# Install vip-plugin-updates
/plugin install vip-plugin-updates@a8cteam51-claude-code-plugins

# Then trigger the skill in natural language:
# > The new plugin zips for the swag store are in ~/Downloads/store-plugins.
# > Open the update PRs against develop in ~/GitHub/store.a8c.com.

# After merging and testing the staging site:
# > Staging looks good — run the production pass.
```

## pressable-to-wpcom-migration

Move a Team 51 site from Pressable to WordPress.com. A read-only audit inspects the site and writes a report (blockers, decisions, manual work) and a runbook tailored to that site, with commands filled in. The other skills walk the runbook: the Reprint sync through the Migration Assistant, platform items, a rehearsal, the cutover freeze and DNS change, the tasks after cutover such as merging stats and migrating subscribers to the new blog ID, the staging site and decommissioning. Each migration's report and progress are published to a shared Team 51 space on Spacefast, so anyone can see who is migrating what and where it stands.

**Status: 0.1.0, a draft for evaluation.** One site, kwamebrathwaitearchive.org, has been migrated end to end with it, and the audit has been run against others. Runbook steps not yet run on a real migration are marked UNTESTED.

**What's included:**

- **migration-audit skill** - "Audit example.org for migration to WordPress.com". Read-only. Writes `migrations/<domain>/REPORT.md` and `RUNBOOK.md`
- **migration-run skill** - "Continue the example.org migration". Does the agent's steps, hands a person theirs with the links and blog IDs they need, and asks before anything that writes
- **migration-verify skill** - "Is the copy in parity?" Data fingerprint, plugin and config comparison, URL crawl, and a check for writes to the old site after the freeze
- **migration-dns skill** - Registrar and name server audit, whether the partner's registrar login is needed, record cutover, and a zone comparison before name servers change
- **migration-status skill** - "What's the status of the example.org migration?" Read-only answers from the shared Team 51 migrations space on Spacefast, for anyone, with or without a local migrations folder
- **scripts/checks.py** - The check catalogue: VideoPress content, WooCommerce gateways and webhooks, WooPayments, blog ID change, wp-config constants, files outside `wp-content`, deploy currency and drift, DNS and email records, and more. One function per check
- **scripts/runbook.py** - The steps, switched on by what the audit finds
- **scripts/space.py** - Reads and publishes each migration's page and status in the Team 51 migrations space, and signs in to Spacefast from within the skills
- **assets/** - Two mu-plugins that only filter at runtime: a quarantine for the copy (no email, scheduled jobs, webhooks or checkout until cutover) and a read-only freeze for the live site during the final sync

**What it does:**

- Starts from the production site, not from repo or project names, when working out what deploys to it
- Flags VideoPress content, Jetpack plan gaps and WooPayments as work for a person, and holds sites whose registrar or DNS login is the partner's until that access is confirmed
- Refuses to connect WordPress.com deploys where the existing deploy is stale, drifted or absent, and removes the Pressable deploy allowlist from `.deployignore` first
- Checks the migrations space before starting, so two people never run the same migration, and updates it after every step
- Never uses SafetyNet on a migration target. The migrated site stays Team 51-managed: nothing is transferred and Team 51 tooling stays
- Says what it could not check instead of reporting a gap as clean

**Requirements:**

- `team51` CLI authenticated through 1Password, `gh` with access to `a8cteam51`
- `dig`, `whois`, `python3`, `php`, and Node (`npx`) for the Spacefast CLI; the skills ask you to approve a Spacefast sign-in when needed
- The `team51` and `context-a8c` MCP servers for Pressable, DeployHQ, Linear, Slack and P2 lookups (the audit runs without them and reports what it skipped)

```bash
# Install pressable-to-wpcom-migration
/plugin install pressable-to-wpcom-migration@a8cteam51-claude-code-plugins

# Then trigger the skills in natural language:
# > Audit example.org for migration to WordPress.com.
# > What's next for the example.org migration?
```

## fresh-eyes-review

Re-examine a change Claude **just made in this session** and fix what the first pass missed. The stance is to distrust recent work: the bugs that survive are the ones Claude was confident about, so the skill re-derives from the real diff and the real APIs instead of re-confirming from memory. Distinct from a first-pass review of unfamiliar code.

**What's included:**

- **fresh-eyes-review skill** - Natural-language trigger for phrases like "recheck with fresh eyes", "double-check this", "did we miss anything" or "sanity-check the change", typically after implementing a change or opening a PR

**What it does:**

- Re-reads the actual diff rather than its memory of what it wrote
- Greps every caller of a function, hook, constant or return shape whose contract changed, including callers outside the edited file
- Checks guessed identifiers, field names, paths and config keys against the real schema, API response or file, and flags anything it could not verify
- Proves a change is additive rather than assuming it, by asking whether inputs that used to work still behave the same
- Re-checks gates and allowlists for fail-closed behaviour, over-broad grants and smuggled writes
- Confirms logging, caching and other side effects fire on the right path the right number of times, and that tests cover the risky cases
- Applies the fixes, re-runs tests and linters, and reports found-and-fixed, needs-your-decision and checked-clean separately, without inventing issues to look thorough

```bash
# Install fresh-eyes-review
/plugin install fresh-eyes-review@a8cteam51-claude-code-plugins

# Then, after Claude has made a change:
# > Recheck that with fresh eyes — anything we missed?
```

## tumblr-to-block-theme

Turn the HTML of a **Tumblr theme** into a WordPress block theme. One file in, one theme out, in a single quick pass. It does not connect to Tumblr, and it moves no posts: the input is the theme's HTML alone.

**What's included:**

- **tumblr-to-block-theme skill** - Natural-language trigger for phrases like "convert this Tumblr theme to WordPress" or "make a block theme from this theme.html"

**What it does:**

- Renders the Tumblr theme with sample posts of every type (text, photo, photoset, quote, link, chat, audio, video), since a theme file alone shows nothing, downloads its fonts, pictures and scripts, and writes the colours, sizes and post box it measures into the new theme
- Starts from a small starter theme with no build step, with ready layouts for what Tumblr themes use most (cards, sidebars, grids, tiles, masonry), and maps post types to post formats, theme options to `theme.json` presets, and the rest of the theme language to core blocks, as Automattic's [Tumblr Theme Garden](https://github.com/Automattic/tumblr-theme-garden) reads it
- Ports what the theme's scripts do: to core where core has it, to a recommended plugin (Jetpack first) for likes, sharing, forms and load more, else to small scripts behind block styles. Trackers are left out
- Follows the core rules of [html-to-block-theme](#html-to-block-theme): no Custom HTML blocks, CSS only as a last resort, one stylesheet per block type
- Compares every view with the original at two widths, names what is missing, validates each template in the block editor with and without the recommended plugins, fixes once, and lists what was dropped (reblogs, likes, asks and other features WordPress has no counterpart for)

For a design that is plain HTML, or a theme that must match to the pixel, use html-to-block-theme.

**Requirements:**

- Node 22 or later, and Google Chrome. WordPress runs in [Playground](https://wordpress.github.io/wordpress-playground/), which the first run downloads; nothing is installed on the machine.

```bash
# Install tumblr-to-block-theme
/plugin install tumblr-to-block-theme@a8cteam51-claude-code-plugins

# Then trigger the skill in natural language:
# > Convert ~/Downloads/theme.html from Tumblr to a WordPress block theme called "Garden".
```

To run it on the model it was tuned for, Opus 5.5 at medium effort, type the skill's name: `/tumblr-to-block-theme:tumblr-to-block-theme ~/Downloads/theme.html`. Asked for in words, it runs on the model of your session.

## exposed-files

Find files on Team51 sites that **anyone can download** and that may hold private data: database dumps, WordPress exports, backup and migration archives, plugin exports, copies of `wp-config.php`, spreadsheets and logs. The [team51 CLI](https://github.com/a8cteam51/team51-cli) does the scanning; the skill runs it, explains what was found and how serious it is, and walks through the cleanup.

**What's included:**

- **exposed-files skill** - Natural-language trigger for phrases like "scan example.com for exposed files", "check this site for public backups before handover", "run the exposed files sweep" or "clean up what the scan found"

**What it does:**

- Scans one or a few sites with `team51 site:scan-exposed-files` and reports how many files are public, how many are high risk, and what each one probably is, with harmless files (WP Rollback packages, demo content, sitemap copies) left out
- Runs the fleet-wide sweep with a dated ledger and report, resumes it if it stops, and compares it with the last sweep to show what is new
- Explains the special cases: a backup plugin that keeps writing new files, media library and form uploads that may be linked on purpose, and firewalls that block the check so nothing can be confirmed
- Cleans up with `team51 site:quarantine-exposed-files` only with your go-ahead and after a dry run: each file is downloaded, its SHA-256 verified, then deleted from the site and the edge cache purged
- Checks what a downloaded copy really holds by printing counts and column names only, never values, and says when to escalate to security (password hashes, `wp-config.php` copies, customer or donor lists, data about children)
- Keeps file paths out of public channels and GitHub, since they can point at personal data

**Requirements:**

- The team51 CLI with the `site:scan-exposed-files` and `site:quarantine-exposed-files` commands (a8cteam51/team51-cli#213), and 1Password unlocked
- An encrypted disk, outside synced folders, for the copies the cleanup keeps

```bash
# Install exposed-files
/plugin install exposed-files@a8cteam51-claude-code-plugins

# Then trigger the skill in natural language:
# > Scan example.com for exposed files.
# > Check this site for public backups before handover.

# Across the fleet, compared with last month:
# > Run the exposed files sweep across production and compare it with last month's.

# Clean up (it previews first and asks before deleting anything):
# > Clean up what the scan found on example.com.
```

## studio-site-delivery

Hand a site built on a local Studio site over to WordPress.com, once, without `studio push`, which would replace the whole target. The local site's `wp-content` is a git repository, usually one made from `a8csp-project-template`.

**What's included:**

- **deliver-site skill** - Natural-language trigger for phrases like "hand this Studio build over", "create the site and repository for this build" or "put the build and its content on the new site"

**What it does:**

- Folds Site Editor changes (templates, parts, global styles, fonts) into the theme's files with Create Block Theme, and writes `theme.json` back in the theme's own form
- For a new project: creates the WordPress.com site and the repository with `team51 wpcom:create-site`, replaces the repository's first commits with the local history (keeping the agent context files the command adds), and checks that the site serves the theme trunk holds
- Moves everything local to the new site: every post type, the media library, terms, comments, users without passwords, and the Settings screens' values, with ids in the blocks changed to the site's; then compares every page with the local site
- For a site and repository that exist: pushes the branch and opens a pull request into `develop`, and lists the content for an engineer
- Shows a dry run and asks before each step that changes something outside the local site; the delivery refuses the wrong site and a site with content of its own, reads everything back, and creates only what is missing when run again
- Not yet run against WordPress.com: the push, the deploy check and the delivery over SSH were tested on Studio sites and with stand-ins

```bash
# Install studio-site-delivery
/plugin install studio-site-delivery@a8cteam51-claude-code-plugins

# Then:
# > Hand my Studio site example-site over.
```

## Contract checks

`scripts/contract-checks.sh` checks what a machine can decide about how the plugins fit together. GitHub Actions runs it on every pull request and on each push to `trunk`; run it yourself before you open one:

```bash
bash scripts/contract-checks.sh
```

It checks that:

- `.claude-plugin/marketplace.json` parses, every plugin directory, skill and command is in it and exists, and each skill's `SKILL.md` has a `description` and a `name` that is its directory's
- each plugin's version is the same in the marketplace, its `plugin.json`, the newest heading of its `CHANGELOG.md` and, where there is one, the `STATUS.md` "Current version"
- each `plugin:skill` reference in this README and the four plugins of [From a design to a block theme](#from-a-design-to-a-block-theme) names a skill, command or agent that exists, and each `${CLAUDE_PLUGIN_ROOT}/…` path in a plugin's markdown names a file in that plugin. Changelogs are not read: they say how things were
- every symlink in a plugin is relative and leads to a file under `shared/` or inside its own plugin, and every file under `shared/` has a plugin that links to it
- every shell, Python and PHP script, and the JavaScript in `plugins/*/scripts/`, parses (PHP only where `php` is installed)
- html-to-block-theme's eval check passes, once `npm install` has run in `plugins/html-to-block-theme/evals`

Each failure names the file and what to change. The last line is `CONTRACT_CHECKS_OK`, or `CONTRACT_CHECKS_FAIL failed=<n>`.

## License

MIT License - see [LICENSE](LICENSE) file for details.
