# Changelog

## [0.34.0] - 2026-12-23

A build is checked with content its design does not show, and a store's pages are planned whether or not the design draws them. Until now a build was compared only with its design, so a long title, a missing picture or an empty list was first seen by the site's owner, and a store's undrawn pages were found at the end or not at all.

### Added
- **`sample-content.sh`** adds posts, products and one order that show the cases designs leave out, prints the addresses to look at, and removes all of it again. It sends no mail, webhook or outside request, and schedules nothing that would. It finds its samples by a mark, so it also cleans up after a run that was interrupted.
- **`h2bt.faults()` in the comparison harness** says what is broken in a page with no original to compare it to: sideways overflow, texts and controls drawn over each other, cut text, words broken over two lines, and blocks that take up room and show nothing.
- **Phase 4 uses both,** on every template that lists or shows posts or products, and the report says what broke (`visual-refinement.md` § Content the design does not show).
- **Every page a store answers gets a blueprint row, with its states** (`woocommerce-guide.md` § The store's pages and their states): a stand-in, or WooCommerce's own template. The summary and the report name those with no design behind them.
- **`store-inventory.sh`, for a live store:** what its extensions and its old theme print through the hooks of WooCommerce's classic templates, what becomes of each on block pages, and what each extension declares for the cart and checkout blocks (`live-site-guide.md` § A live store: what its extensions print). `store-inventory.php` can be run on a host as it is.
- **WooPayments' card fields keep their old look after a deploy** for shoppers who come back. The WooCommerce guide says why and which button renews it, and `change-built-theme` sends a restyle there.

### Checked
- On a new site with WordPress 7.2, WooCommerce 11.4.1 and the Ipsum theme. Every address the script prints, and the cart both empty and filled, was checked at 1440, 390 and 320px in headless Chrome. The check found a long category name, a six-image gallery, a grouped product's table, a three-attribute form and the filled cart running off the page. Screenshots of three of the pages agreed with it.
- On a page made for the purpose: all ten faults in it were reported, and none of thirteen lookalikes (tight headings, a label inside its field, a closed panel, boxes that scroll sideways or down, hyphenated and Japanese text).
- All 47 tables of the database, and the uploads folder, before the samples and after their removal: the same, but for one option that was written again with the same value.
- With WooCommerce off, over leftovers of an earlier run, and with nothing to remove.
- The inventory's verdicts, by printing a mark from every hook of the classic templates: none of the 64 it calls `gone` appeared on the block cart or checkout. It also ran on a local copy of a store with 13 extensions.

### Not checked
- No whole build has run with these steps, and no live store has been rebuilt with the inventory.
- The WooPayments passage was read in WooPayments 11.3.0's source and not seen in a browser.
- `faults()` was not run in the block editor's canvas.

## [0.33.0] - 2026-12-16

A live site whose pages are drawn by scripts can be planned from what a visitor sees. Until now the script-free copy and the reading aid were made from the page's own HTML, which on such a site is a template or an empty element, and nothing said so.

### Added
- **`mirror-site.py` names a page that its scripts draw** (`DRAWN`, and `drawn=<n>` in the last line): one with next to no text without its scripts, or with placeholders that a script fills in.
- **`h2bt.saveRendered()` in the comparison harness, and `mirror-site.py --rendered <file>=<saved page>`.** The page as the browser drew it is saved, and the script-free copy and the reading aid are made from it, also when the page is captured again. `group-designs.py` reads it and marks the file `rendered`, and the analyzer is told which copy to read.
- **The social image is fetched** (`og:image`, `twitter:image`). Its tag keeps the live address, and its line says when it was not fetched.

### Fixed
- **A tracker on the site's own address is no longer kept without a word.** Every script file that was fetched is read for the names an inline script is removed for, and printed as `REVIEW` when it has one. It is never removed for that: the same file can draw the page.
- **The list of missing files no longer brings a consent script back.** The guide said to fetch everything on it. It now says to read it for trackers first and to remove the script that asks for them, and `--assets-from` skips the names it knows.
- **Capturing some pages again keeps the manifest's records of the others.** They were dropped, although their files stayed in the mirror.
- **`group-designs.py` passes over wrappers in `body` that hold one wrapper and nothing else,** on a page with no `main`. A page drawn inside four of them counted as two sections.

### Checked
- On the home page of one live site whose template holds 62 placeholders: the saved copy holds none, its 1,614 words and 13 elements on the first two levels are the page's own, and with the tracker's script removed by a rule the missing list no longer names its consent script. In headless Chrome, not through Claude in Chrome.
- On a small test site: an empty page drawn late with styles that only a script wrote, a template that a script fills in, a code sample with braces (not flagged), a missing social image, `--refetch`, and the arguments that `--rendered` refuses.
- On the designs and templates found on one computer, 60 directories: the grouping changed in three, none of them a design handoff.
- No whole build has run from a page saved this way.

## [0.32.0] - 2026-12-15

Each view is compared with its design in the block editor too. Until now it was opened there once and only had to look unbroken, and "the canvas need not match the front end" was the reason builders gave for leaving text and pictures out of place.

### Added
- **The comparison harness shows the editor's canvas** (`viewport.html`) beside the design, at an exact width and without the editor's own bars, for a page, a post in its template, or a template. It waits until the editor has finished with every block, those off the screen included, and chooses the editor's Tablet or Mobile preview for the width. It says what to do when the browser is not logged in, or the address is one WordPress lets no other page read.
- **`h2bt.compareLayout()`**: where the same words and pictures stand in the two pages. It pairs them by content, so a missing header or an added title shifts nothing, and gives what moved, the spaces that differ, the type that differs and what only one page has. One cause is one entry.
- **The editor's own canvas gets the column of the template's `main`** (`block-styles-guide.md`, and Phase 2 in `SKILL.md`). A page opens without its template, so what `main` sets is missing.
- **A manual grid's children name their row in every state** (`mapping-guide.md`). Otherwise the first save in the editor puts them on one row on phones, on the front end too.

### Changed
- **The standard for the editor:** what stands in the wrong place, at the wrong distance or in the wrong type is fixed there as on the front end (`visual-refinement.md` § The editor canvas). The editor's own parts, such as placeholders and sample values, are not drift. `section-builder`, Phase 4, the report and `change-built-theme` follow it.

### Checked
- On copies of two finished builds, WordPress 7.2, in headless Chrome, at 1440px and 390px: 15 pages and templates, the first build's eight measured twice with the same answers. On the first, every page measured had its text or pictures out of place; one editor rule took the home page from 50 of 50 out of place to none. Two views were also opened through Claude in Chrome, with the same findings.
- The grid fault was first found by this comparison, in a build that had passed its editor check, and then seen in the plain editor's Mobile preview. Saving the page broke it on the front end at phone width, and no longer did once the rows were named.
- On three front-end pages that already matched their designs `compareLayout()` finds nothing, and the harness's earlier calls answer as before.
- No whole build has run with it, and it was not tried in a hidden tab.

## [0.31.1] - 2026-12-15

### Changed
- **`design-to-block-theme` names the handover that follows it as it now is.** Its report described `studio-site-delivery:deliver-site` as moving pages, patterns, menus and media to a new, empty site that already had the theme. From studio-site-delivery 0.2.0 it makes the WordPress.com site and repository for a new project, puts the local history in the repository and moves all the content, or opens a pull request into `develop` for a site that exists.

## [0.31.0] - 2026-12-15

What a page sends is checked on every view before Kosh's tests (#84). A whole performance audit is not: most of what it measures belongs to the host, and a local site gives wrong answers.

### Added
- **`h2bt.weight()` in the comparison harness** (`viewport.html`): what a page sends on a first load, by type and with text as gzip would send it, its largest files and fonts, its failed requests, and the images sent larger than they are drawn, with what the right size would save. It gives no loading time.
- **The size a block names** (`mapping-guide.md` § Images). WordPress tells a browser that an image is as wide as the file its block names, so `full` in a narrow column loads the original. Each block names the smallest size that is wide enough. It is an attribute: no CSS and no filter.
- **What a page sends** (`visual-refinement.md`): how to read the answer, and what to fix.

### Changed
- **Phase 4, step 1 runs it on every view** at desktop and phone width, and fixes oversized images, failed requests and fonts the design does not load. The report has a line for it. `standards.md` and `change-built-theme` hold the image rule.
- **Phase 5 says where Kosh's performance test belongs:** on the site's host, after it is delivered.

### Checked
- On the homepages of two finished builds, WordPress 7.2, in headless Chrome and with nothing written to either: on one, three images at full size in half-width and column slots, which the right sizes make 884 KB lighter on a page of 1,464 KB. On the other, nothing. It has not been called through Claude in Chrome.
- On a throwaway site: naming the sizes took a page from 1,594 KB to 764 KB at 1440px, and Studio's validator accepted the markup. The files `weight()` says a browser takes are the ones Chrome took at pixel densities of 1 and 2.
- Why loading times are left out: a layout shift of 0.44 on a throttled connection fell to 0.004 when the same page was sent through gzip, which Studio does not do.
- No whole build has run with it.

## [0.30.0] - 2026-12-15

### Added
- **`browser`, a setting for an app that runs a build with a browser of its own.** It holds the name of a skill that maps the guides' browser tools to the app's and says which steps for Claude in Chrome do not apply (`SKILL.md` § The browser; README § Settings). Left empty, which is what it is in a terminal, the browser is Claude in Chrome as before. The app passes it for its own sessions, and it is not recorded in `run.json`, so a run can be resumed with another browser.
- **The builder has the setting in its own instructions** (`agents/section-builder.md` § Refine), since it does most of the browser work and a brief could leave it out.

### Changed
- The check that the browser's tools are there, the trial of wp-admin, the look at each view after Kosh's fixes, and the two steps of `custom-blocks-guide.md` that open a new block name the run's browser and not Chrome.

### Checked
- `${user_config.<key>}` is filled in a subagent's instructions as it is in a skill's, set with `--settings` and empty by default, on Claude Code 2.1.347 with a plugin loaded by `--plugin-dir`.
- In Neptune, with this version loaded by `--plugin-dir`: the session and one `section-builder` each loaded the app's skill unprompted and used its browser for the comparison harness. No whole build has run that way.

## [0.29.0] - 2026-12-15

The Figma chain for another agency, from our template (#85). An agency generates its site repositories from `a8cteam51/a8csp-project-template`, which is public, in its own organisation: template mode, the design's `design/` folder and the one-request skills then work as they do for us, with nothing to generalise in them. What was ours alone was making the repository.

### Added
- **`github_org`, a third setting** (default `a8cteam51`): the organisation `fig-to-block-theme` makes a new project repository in.
- **`fig-to-block-theme` makes the repository with `gh`** outside `a8cteam51`, or without our `team51` command: from the template, with the `human-title` and `php-globals-short-prefix` custom properties the template's fill-in reads, then a `fill_scaffold` dispatch, and it waits for the run. It asks the title and the PHP prefix with the defaults the name gives, and stops while the user is there when the organisation has not defined the two properties. A resumed run finishes a fill-in that never ran, and follows one still running rather than start a second. No run after five minutes stops it: Actions is off or restricted in the organisation.
- **README § Another agency:** start from our template, the two properties an organisation owner defines once, that a personal account cannot, and the Actions the fill-in needs. The root README's design-to-theme steps point to it.

### Checked
- Read only, in `a8cteam51`: the two properties are strings in the organisation's schema, and `GET orgs/<org>/properties/schema/<name>` answers by name. A repository generated on 2026-12-14 holds both values, and its fill-in ran on a `repository_dispatch` and took three minutes. Its publish job pushed with the run's own `github.token` (`contents: write`), the commit that deletes the workflow files included: no secret or app.
- The template and `a8csp-configs` are public, and the template's CI calls only `a8csp-configs`' reusable workflows on GitHub-hosted runners, with no secrets.
- The `gh` route has not been run: it makes a real repository. Nor has the chain been run in another organisation.

## [0.28.0] - 2026-12-14

Two settings, so that an agency other than ours can run a build with its own defaults (#85), and a rule for a form plugin with no guide (#66). Left unset, both settings keep their defaults, which is how the plugin behaved before.

### Added
- **`blocks_repo` and `forms_plugin`, the plugin's settings** (`userConfig` in `plugin.json`). Each person sets their own with `/plugin configure`, or with `--config` at install; a project's settings file cannot set them. `SKILL.md` reads them, records them under `settings` in `run.json`, and the guides and the builders read them there. A value Claude Code does not fill in is the default.
- **A blocks repository of another organisation** (`blocks_repo`). `monorepo-blocks.sh` takes `--repo <owner/name>` on each subcommand, which the skill passes. A repository laid out like ours works: one plugin per top-level directory, blocks under `<dir>/src/`, releases tagged `<dir>@<version>` with a `<dir>.zip` asset, and a root plugin that loads a clone's builds. A new block in it follows that repository's own rules (`custom-blocks-guide.md` § Building a new block in the monorepo).
- **No blocks repository** (`blocks_repo` is `none`). A new block is a plugin of the site's own, scaffolded with `@wordpress/create-block`, in place of a block in the monorepo (`custom-blocks-guide.md` § With no blocks repository). In template mode it goes in the features plugin, as an exclusion does. Never in the theme, as before.
- **A form plugin with no guide is a placeholder** (`mapping-guide.md` § Forms, #66). A form uses the plugin the design's documents name, and otherwise `forms_plugin`. For any plugin but Jetpack the build makes a named group with one line saying which form is to come and from which plugin, the builder records it under `drift`, and the report lists it near the top as not built. A design that asked for MailPoet had been given a Jetpack form.
- **README § Settings:** the two settings, the layout another blocks repository needs, and what stays ours: template mode is for `a8csp-project-template` repositories only, a repository from another template is built as a standalone theme, and the two one-request skills need our template and the `team51` command.

### Changed
- **`monorepo-blocks.sh` names its cache after the repository's owner and name** (`~/.cache/h2bt/<owner>__<name>`, in lower case), so that a fork, which keeps our name by default, never shares ours. The site's clone keeps the bare name, which is its autoloader's slug, and a cache or clone already there whose `origin` is another repository is refused (`H2BT_MONOREPO_CATALOG_FAIL`, `H2BT_MONOREPO_CLONE_FAIL`). The cache is refreshed from the repository's default branch (`origin HEAD`) instead of `trunk`. The existing `H2BT_BLOCKS_MONOREPO` variable still sets the default; `--repo` wins over it. Our monorepo's cache moves to a new directory and is cloned again once; the old `~/.cache/h2bt/special-projects-blocks-monorepo` can be deleted.

### Checked
- `${user_config.<key>}` in a skill's text is replaced with the value, and the default when none is set, on Claude Code 2.1.346 with a plugin loaded by `--plugin-dir`. `CLAUDE_PLUGIN_OPTION_<KEY>` is not in the environment of the commands a skill runs, which is why the scripts take a flag. A value set by a person, and a plugin installed from the marketplace, were not tried.
- `monorepo-blocks.sh catalog`: our monorepo by default and by `--repo` in other capitals (one cache), a fresh clone and a refresh of the cache (27 plugins), another repository into a cache of its own, a fork's name refused on our cache, and `none` and a malformed name refused. `clone` refused a clone of another repository on a site; `same_repo` matched an SSH and an HTTPS origin. `install`, and a `clone` that completes, were not run against a site.
- `@wordpress/create-block` 5.3.0 with `--target-dir`, `--namespace` and `--variant dynamic` writes the plugin, its block under `src/<slug>/` and the build. No build has used the route.

## [0.27.0] - 2026-12-11

What the first build on 0.26.0 found. It ran on WordPress 7.2 in template mode, through the Kosh tests, and recorded what would have helped any build. This takes the findings that were a defect of the plugin or a gap in its guides. The notes its builders left on single core blocks and on the editor canvas are not here.

### Changed
- **`group-designs.py` compares what each page's `main` region holds, at any depth.** It compared the first two levels only, and called six inner pages of one design the same as a seventh although they held a gallery, a table and a list of works that it did not. A file now differs by `components` when it holds something its representative lacks, with `adds` naming what, and the representative is the file that holds the most. On that design of fifteen files it asks for twelve analyses where it asked for seven; the run had made nine.
- **A state file stands for no other file** (`group-designs.py`). `<view>--<state>.html` beside `<view>.html` sorted ahead of its view and became the representative, with the view as "same". Its role is now `state`, `of` names its view, and `adds` is what it holds that the view does not. The last line gains `states=<n>`, and `analyse` no longer counts them. `SKILL.md` Phase 1 says what the orchestrator does with each.
- **A breakpoint the design writes in `rem` stays in `rem`** (`mapping-guide.md` § Per-viewport values, § Pixel values are whole pixels; `theme-json-guide.md`). One guide said a viewport bound is a whole pixel and the other that the setting takes `px`, `em` or `rem`. Both now say the bound keeps the design's unit.
- **A space that is not a whole pixel is a `rem` value** (`theme-json-guide.md` § Fluid tokens). Nothing said which unit a spacing preset takes, and the audit fails a fraction of a pixel.
- **The `:empty` rule for a bound value is for a screen reader as well as for the space** (`custom-blocks-guide.md`). A builder left it out because the page measured the same height without it, and an accessibility test found the empty paragraph.
- **The largest-image rule says who decides the loading threshold** (`standards.md`): the blueprint, never one view's builder.
- **The menu file's `sed` line is shown filled in** (`mapping-guide.md` § core/navigation notes), with how many backslashes reach the file.
- **The cover-reminder recipe's four devDependencies are the template's to name now** (`project-template-guide.md`), and the guide says what no recipe covers.

### Added
- **`h2bt.domFacts()` lists empty text elements** (`empty_text`): paragraphs, headings, list items, captions and quotations that are rendered and hold nothing. `visual-refinement.md` § Checks to run before the final validation asks for it on each state of a view.
- **A default for an accessible name core cannot carry** (`mapping-guide.md` § Links, headings and lists). `core/list`, `core/gallery` and `core/query-pagination` take no `ariaLabel` on 7.2. The name is dropped and recorded, except on a navigation landmark, which is a group with the `nav` element, and where the name tells two landmarks of one kind apart, which keeps it with a render filter.
- **A Block Bindings source escapes what a visitor typed** (`custom-blocks-guide.md`): WordPress passes a bound value through `wp_kses_post()`, which does not escape text.
- **Two layout traps** (`mapping-guide.md`): a child floated out of a constrained container needs `!important` on its outer margin, and a width only an ancestor knows is a container unit.
- **A search that lists pages** (`mapping-guide.md` § Query loops): pages get the excerpt field, and each page the excerpt the design shows.
- **Three rules for a builder** (`agents/section-builder.md`): a value a second view reuses becomes a preset; a theme-wide filter is not a view's fix; a script that wrote sibling templates is not what later work depends on. `SKILL.md` Phase 3 adds that a brief names a standard's section and does not restate it.
- **Phase 5 says what a round with Kosh needs** (`SKILL.md`): one step a call in Kosh's browser; the reachability check as a call of its own; a retest that starts from a closed browser, whichever test it is; a prefix for the run's screenshots; the design's own open items read before the findings are classed; and where the phone-width look is taken when Chrome's window will not narrow.
- **`zsh` does not split an unquoted variable** (`SKILL.md` § Critical environment quirks).

### Not verified
- No build has run on these changes.
- `group-designs.py` was run on one design of fifteen files and on a fixture of nine (posts of one template, a nested and an orphan state name, pages with no `main`). On a design whose posts carry no content container, posts that differ in their prose still differ by `sections`, as before.
- `empty_text` was tried in Chromium on one page: it listed an empty paragraph, one holding only spaces, an empty heading and an empty list item, and left out a hidden one, one inside `aria-hidden`, and a paragraph that holds only a control.
- The default for a dropped accessible name is a ruling to confirm, not a measurement.
- That a size container leaves a fixed-position descendant against the window was tried on one page in Chromium 158, Firefox 159 and WebKit 27.2.

## [0.26.0] - 2026-12-10

WordPress 7.2 is the core every build runs on from here. The guides were read against it (issue #80): the diff of every `block.json` between 7.1.5 and 7.2, and each rule that depends on core tried on a new 7.2 site: written by the editor, loaded in it again, and read on the front end in Chromium, Firefox and WebKit. Most of the guides hold. This changes what does not, and stops naming older cores. 0.25.0 is pull request #79's.

### Changed
- **A run stops on a core older than 7.2** (`SKILL.md`, Preconditions step 8). The "WordPress 7.1 and later" stamps and the "on an older core" branches are gone from the guides, the analyzer's brief and the README.
- **Text shadow is an attribute on a heading and a paragraph** (`mapping-guide.md`): `style.typography.textShadow`, or a preset by slug, with the inline style or the class in the saved markup. It was a rule in a block style.
- **Gradient text on a heading or a paragraph is two attributes** (`block-styles-guide.md` § Gradient text): `style.background.gradient` with `style.background.backgroundClip`. The guide warns off the `gradient` attribute with a clip, which draws invisible text.
- **`position` takes a viewport state** (`mapping-guide.md` § Per-viewport values). A band that is sticky above a width needs no stylesheet rule.
- **`core/query-pagination` takes border, padding, margin and block gap as attributes.** The guide said it had no such supports.
- **A registered icon keeps its strokes** (`mapping-guide.md` § Icons). Outlining a stroke glyph before registering it is no longer asked for. A `line`, a `polyline` and an `ellipse` are still dropped, and any other element is removed with its children kept: a `g` loses its transform, and the shapes inside a `clipPath` are drawn.
- **An icon that follows the post is a binding** on `core/icon`'s `icon` attribute, not a filter.
- **Tabs show every panel without JavaScript.** The guide said none showed.
- **Form fields are `theme.json` elements** (`theme-json-guide.md` § styles): `textInput` with focus and placeholder, `select` with hover and focus, and `label`. A search field's focus ring and placeholder were block CSS. A dropdown panel's shadow is `styles.blocks.core/navigation-submenu.shadow`.
- **`defaultTextShadowPresets: false`** joins the defaults a theme disables, with what it does not do: core's variables and classes still print on the front end.
- **A bare `var(--wp--custom--<name>)` is kept as a block gap.** `calc()`, `clamp()` and a `var()` with a fallback are still dropped.
- **A stack turns into a row at a viewport state, a Buttons row stops wrapping at one, and minimum sizes are attributes on text blocks.** A gallery takes `columns` per viewport, and a grid gallery its column count.
- **Tabs follow a link to a panel's anchor, and core stops a cover's background video under reduced motion.** Neither needs a theme script.
- **A new block is checked in Twenty Twenty-Five by activating it** (`custom-blocks-guide.md`): a new Studio site on 7.2 runs Ipsum.
- **Corrected, and wrong before 7.2 too:** `path` on a block stylesheet lets WordPress inline it and does not scope its loading; `register_block_style()` takes styling arguments, which the skill does not use; the editor does offer a template that is only a file, under its slug.
- **The lock rule names what was seen in the 7.2 editor.** An accordion panel locked `all` or `contentOnly` still loses its stored children on load.
- **A submenu in a custom overlay opens and closes by its own toggle,** and a Navigation block there keeps a horizontal layout. The Site Editor rewrites only a Navigation block with no `ref`, and the theme's menu file fills one in from `menuSlug` before the editor loads the part. The guide had every submenu open, a `core/details` for a disclosure, and a block style for a row.

### Added
- **The standards audit lists a block whose saved HTML does not hold what its attributes ask for** (`saved_review` in its last line). WordPress adds no preset class and no inline style to a block that saves its own HTML, and Studio's validator passes a paragraph with a `fontSize`, a `textShadow` or a `style.dimensions.minWidth` and no class or style behind it: the editor shows the value and the front end does not. The audit reads typography presets, a text shadow and minimum sizes on core blocks. It listed the four such blocks of a fixture, and nothing in three built themes, in the pages the 7.2 editor wrote for these checks, or in the patterns and templates of Twenty Twenty-Four, Twenty Twenty-Five and Ipsum.

### Fixed
- **The standards audit sees a block's own CSS inside a state** (`style["@mobile"].css`, `style[":hover"].css`), which 7.2 renders and strips like the top-level one. It read `style.css` only.
- **The audit no longer reports a colour function in such CSS as dropped.**
- **The audit flags `has-<slug>-text-shadow` on a block with no `textShadow` attribute,** as it does for the font size and font family classes.

### Not verified
- No build has run on these guides. Issue #80 asks for one that uses the text shadow, the pagination supports and the per-viewport position.
- The evals were last measured on WordPress 7.1, and `eval.config.json` and the eval site still say 7.1. One probe changed with its rule (`text-shadow-is-an-attribute`), and its check of the saved markup needs an eval site on 7.2. The evals were not run.
- `saved_review` knows core blocks only, and reads three kinds of value. A colour, a spacing or a border attribute with no markup behind it is not listed.
- The bound icon was tried with one source, registered in PHP.
- The audit's last line gains a counter, as pull request #79's does: the second of the two to merge joins them by hand.

## [0.25.0] - 2026-12-10

A build was graded against the rules that Ipsum, the theme WordPress 7.2 ships, writes down for itself (#78). It was ahead of four conversions made without the plugin, and lost marks in places the audit did not look at: values on blocks that were no preset, filters that rewrite a block's output, template text no translation reaches, and a theme header with no `Tested up to`. Nothing measured a build as a whole either, so two builds could not be put side by side (#65).

### Added
- **Four kinds of `REVIEW` line in the standards audit,** each with a counter after `root_css` in its last line. None fails it.
  - `value_review`: a colour, font size, padding, margin or block gap on a block that is neither a preset nor zero, wherever it sits in the block's style (under an element, a state or a viewport too). One line for each distinct value, with the blocks that carry it. It names the preset when `theme.json` already holds that value. A custom property of WordPress's (`var(--wp--…)`), a keyword, a space in `em` and a space of one pixel are not listed.
  - `filter_review`: each `render_block`, `render_block_<block>`, `render_block_data`, `render_block_context` and `pre_render_block` filter in the theme's PHP, other than the two of the plugin's menu file.
  - `text_review`: the pieces of text a visitor reads in `templates/*.html` and `parts/*.html`, a block's `label`, `placeholder`, `buttonText` and `ariaLabel` included, on one line for the theme. A block whose content is bound is not counted.
  - `header_review`: a field the theme header lacks, of Theme Name, Version, Text Domain, `Requires at least`, `Tested up to` and `Requires PHP`.
- **`scripts/measure-build.py` counts what a finished build holds** and writes it to `<site-path>/.h2bt/measure.json`: the design's CSS and the theme's, the declarations that are a registered block style's (rung 2) and the rest (rung 4), the share of the design's declarations found in the theme unchanged, the share of all style declarations that `theme.json` holds, the values set as block attributes and how many are tokens (rung 1), the block types beyond core, the filters and bindings sources (rung 3), every counter of the audit, each view's status, drift and what its builder saw in the editor, the minutes, and Kosh's findings by what the run did with each. It judges nothing and gives no score. `--theme-dir` measures any block theme, and `--compare` prints two or more measures in one table.
- **The run measures its build** (Phase 4, step 6, and again after Phase 5), puts the table in the report under **The build's numbers**, and in template mode `write-build-record.sh` copies the measure into `design/build/build.json`.
- **`run.json` keeps `timings`:** when the run started and finished, and each view's builder. The measure reads the minutes from it.

### Changed
- **A value on more than one block is a preset** (`mapping-guide.md` § CSS → block supports, `standards.md`, and the builder's instructions). Until now the guides said to draw values from presets "wherever a preset exists", and nothing said when one should exist.
- **Wording a core block prints is a bound heading or paragraph where the words are all that changes** (`custom-blocks-guide.md`), and a filter where core's block prints nothing in some state or carries an id or a link. The report names every filter on a block's output with its reason.
- **The foundation writes `Tested up to`** in the theme header, from the site's WordPress version (Phase 2, step 1). The project template's header has none.
- **The report gives three of the new counts whatever the build did:** each fixed value that stays, each filter, and the number of pieces of template text beside the blueprint's decision on where content lives.

### Declined, from #78
- **A `readme.txt` in the theme.** The font's licence is beside the font, a project repository has a README the guides already keep true, and the theme is not distributed.
- **"Block Bindings first" for every filter that changes wording.** Of the four such filters in the graded build, three rely on core's block printing nothing in some state, or on its link. A bound heading or paragraph prints in every state: an empty string from its source prints an empty element.
- **A check for block CSS that `theme.json` could hold.** The issue counted about 19 declarations that could move. Eighteen were a registered block style's, and seven of the 19 were `gap` properties, which `styles.blocks` has no place for. WordPress 7.2 does print a registered style's values from `styles.blocks.<block>.variations.<slug>`, but one style would then be written in two places. On a block's own selector alone, a check found nothing to move in any of three builds, so it is not added.
- **A score.** The pass marks behind the issue's 74% were set so that Ipsum passes, on one theme. The measure keeps the numbers and leaves the marks out.

### Not verified
- No run has ended with the new steps. The audit's new lines and the measure were run on three themes the plugin built, one built without it, Ipsum, and a theme written to try each check and its exemptions. `timings` was read from times written by hand.
- No fixed test design exists yet, so #65's first aim, a build of a test design that ends with these numbers, is not met here. Two builds of one design can be compared once both are measured.
- `text_review` reads text nodes and four attributes. Text another attribute holds is not counted.
- `filter_review` reads the theme only: not the features plugin, and not a filter added through a variable hook name.
- What a bound heading prints was read from `do_blocks()` on WordPress 7.2: not in the editor, and not on an earlier core.
- The share of the design's declarations found unchanged compares selector, at-rules and value as written. A rule moved to another selector with the same values does not count as carried over.
- No eval case covers the new checks or the new passages.

## [0.24.0] - 2026-12-10

A template-mode build put about 190 lines of rules for post content in root partials: the space between its blocks, a column every page shares, and the look of the plain lists, tables, quotes and separators an editor types. The guides had asked for it. One told the foundation to write a post content rule "in the root stylesheet", and another to put root layout rules in a partial that `style-editor.scss` loads too, so that they reach the editor. The rules then loaded on every page of the site, whether it printed post content or not, and rules that match only the editor's markup were printed on the front end with them. The audit passed, because it checked which files exist and never read a root stylesheet's selectors.

### Added
- **The standards audit reads the root stylesheet for block CSS** (check 15, `root_css` in its last line). It fails on a rule of the built `style.css` that selects a block (`.wp-block-<name>`, `.is-style-<slug>`), whatever the rule is scoped to, and prints each as a `ROOT BLOCK CSS` line with the file, the line and the selector. The site wrapper placing its own parts (`.wp-site-blocks > header.wp-block-template-part + *`) is not counted. In template layout it reads `style-editor.css` too, where a rule may select a block only if it matches the editor's own markup, and it fails on a rule of `style.css` that matches only that markup (`EDITOR RULE`). It reads the built files, since a Sass partial nests its selectors and takes some from variables. `root_css` is the last field of the sentinel, after the review counters.
- **`block-styles-guide.md` § Post content, and the plain blocks inside it** says where those rules go: post content's own in `core-post-content.css`, a plain block's in that block's file, scoped to post content, and a rule for several blocks or none in post content's. It also says why the editor still gets them: the canvas loads every block type's stylesheet, and the post editor's root container carries the post content class.

### Changed
- **The guides no longer send a block rule to the root stylesheet.** `standards.md` says what the root stylesheet may hold: token overrides, resets, the text-wrapping rule and the site wrapper's layout. `mapping-guide.md` § Layout traps puts the rule that sets post content's bands flush in `core/post-content`'s stylesheet. `project-template-guide.md` § Where each piece goes keeps the shared partials for tokens and the site wrapper, says that no partial holds a rule that selects a block, and sends a rule for the editor's own markup to a partial only `style-editor.scss` loads. `theme-json-guide.md` and the builder's template-mode list say the same in a line each, and Phase 2 of `SKILL.md` no longer lists the bands rule among the root layout rules.
- **`project-template-guide.md` names the project template's own root rules that select blocks** (`.wp-block-post-date`, `.wp-block-post-template`, `.wp-block-post`). The build replaces the example's partials, and the audit now fails on one it keeps. The template itself is not changed here.
- **A theme built before this version can fail the audit on `root_css` alone.** `change-built-theme` audits before a change and answers only for what the change added, so such a failure is named in the pull request and not fixed in passing, unless the fix is what was asked for.

### Not verified
- The check was run on one template-mode theme, before the move (39 rules found) and after it (none), on the evals' fixture theme (none), and on two stylesheets written to try its exemptions: nested rules, `@media`, `@font-face` and `@keyframes`, a block class inside a string, `:not(.editor-styles-wrapper)`, and the wrapper's parts, with and without spaces around `>`. No standalone theme built by a run has been through it.
- It reads a class in a selector, not what the rule does. A rule that reaches a block only through an element selector (`main > ul`) passes, and so does one that selects a core class without a block prefix (`.comment-reply-title`, `.alignfull`).
- The claim that the editor's canvas loads every block type's stylesheet, and that its root container carries the post content class, was checked in the post editor on WordPress 7.2 only: not in the Site Editor, and not on an earlier core.
- The moved rules lose their copy in `style-rtl.css`: the project template builds no right-to-left file for a block stylesheet. The theme they were moved in is left-to-right only, so nothing was measured.
- No eval case covers the new check or the new section.

## [0.23.4] - 2026-12-09

### Changed
- **`design-to-block-theme` says what sp-site-design-harness 0.5.4 now does in its stage.** With Kosh installed, `/prep-handoff` tests the pages, fixes what is theirs and tests once more. The skill says so where it tells the user what happens without them, copies `kosh-findings.md` into the repository with the package, and commits it with the design. html-to-block-theme's own tests on the built site are unchanged.

## [0.23.3] - 2026-12-09

### Changed
- **`fig-to-block-theme` says what fig-to-html 0.7.0 now does in its stage.** With Kosh installed, fig-to-html tests the pages, fixes what is theirs and tests once more before the design is committed. The skill says so where it tells the user what happens without them, commits `design/kosh-findings.md` with the design when there is one, and takes an unfinished round of those tests (no `design/kosh-findings.md` with Kosh installed, or one whose first line is not `Status: done`) as an interrupted conversion. html-to-block-theme's own tests on the built site are unchanged.

## [0.23.2] - 2026-12-09

### Changed
- **The package's specification is one document, `skills/html-to-block-theme/references/handoff-package.md`, shared with fig-to-html and sp-site-design-harness** (a symlink to `shared/handoff-package.md` at the root of the repository). It says what every package holds, what each producer adds, and how the two are told apart. Phase 1, step 5 points at it for what a package is, and keeps what the build does with one.
- **`scripts/check-package.mjs` names, beside each check, the section of that document it enforces.** Comments only: it checks what it checked and prints what it printed.

## [0.23.1] - 2026-12-09

### Changed
- **`scripts/check-package.mjs` is a symlink to `shared/check-package.mjs`,** at the root of the repository, in place of one of three copies that had to be kept byte-identical. Installing the plugin puts the file itself there, so an installed plugin is as it was. The checker's own behaviour is unchanged.

## [0.23.0] - 2026-12-09

A design made with sp-site-design-harness had no run of its own. Its `/prep-handoff` ends by telling the designer to commit the package and ask for the build in a new session, and `fig-to-block-theme` covers a Figma file only.

### Added
- **`design-to-block-theme` skill: one request from an approved design to a built theme.** It starts once the partner has signed off the full set of views, since partner review is the one stage that needs a person. It asks everything at the start, then runs the harness's `/prep-handoff` packaging and its package check, makes the site and the branch when there is none, commits the design, and runs the build with its Kosh tests. A package kept outside the site's repository is copied into `design/handoff/` first, and never over one that is already there. It stops on a design that is not finished, a set that is not signed off, or a package check that still fails. It pushes nothing and delivers nothing: its report names `studio-site-delivery:deliver-site` as the next step.
- It reuses `fig-to-block-theme`'s steps by name where they are the same (the checks before the start, the repository, the site, the branch, the commit and the build), and says only what differs.

### Not verified
- No run has used the skill. It was written from the two skills it joins and from `fig-to-block-theme`, which has run once end to end.
- The evals have no routing case for it.

## [0.22.0] - 2026-12-09

### Added
- **The run checks a handoff package when it starts** (Preconditions step 3), while the user is there. `scripts/check-package.mjs` is the checker fig-to-html and sp-site-design-harness run before they hand a package over, shipped here as a byte-identical copy. A failing check does not stop the run by itself: the run shows what failed and asks once whether to go on, because a package from an older version of its producer can fail a rule that does not change the build. When the user goes on, the summary names the checks that failed. A resumed run does not ask again.
- **`fig-to-block-theme` stops on a failing check at that start,** as it does when fig-to-html's check fails: nobody is there to answer the question.

### Changed
- `README.md` lists Node 22 or later, which the checker needs.

### Not verified
- No conversion has run with this step. The checker was run on five packages, three written by fig-to-html and two by earlier versions of sp-site-design-harness, and on copies of two of them with a section heading renamed, which failed it.
- The evals have no probe for the step.

## [0.21.0] - 2026-12-09

A build can change hands. Its report, blueprint and lessons were in `<site-path>/.h2bt/` on the machine that ran it and in no repository, so a designer's build that engineering took over, or the reverse, arrived as a theme with no account of what was decided, what failed and what Kosh found.

### Added
- **The run commits its record to the project repository** (Phase 4 step 6, and again after Phase 5). `scripts/write-build-record.sh` copies the report, the blueprint, the lessons and Kosh's findings to `<repo>/design/build/`, beside a `build.json` of the run's facts: the plugin's version, the design and the commit it was at, the theme, the branch and commit the build was at, WordPress's version, each view's status and whether Kosh's tests ran. Paths in the copies are written from the repository, the site or the home folder. `design/` is not deployed, so the record is not.
- **A new run reads an earlier run's record** before it asks whether to replace a theme it did not build, and `change-built-theme` reads it on a machine that has no `.h2bt/`.

### Not verified
- No run has written its record. The script was run on the records of one finished run, into a copy of that run's repository.
- Kosh's HTML reports are not copied: the record gives their paths on the build machine.
- `sp-site-design-harness`'s `/iterate` still learns whether a theme was built from `.h2bt/run.json`, which another machine does not have.

## [0.20.0] - 2026-12-09

Every menu of a built theme is now a menu an editor can manage. The first run through the chain left the main menu in two places that already differed: a navigation post of six links in the header, and eight links typed into the overlay's template part. The footer's links were typed into its part too.

### Added
- **A Navigation block names its menu by slug** (`mapping-guide.md` § core/navigation notes). A block in a template part carries `menuSlug`, and a file the plugin ships, copied into the theme as `includes/menus.php`, fills in the block's `ref` from it: when the block is rendered, and in the part content the editor loads. The Site Editor then shows that menu and saves an edit to the navigation post, and the part stays a file. A `ref` an editor chose is kept, and a block whose menu is not there prints nothing.
- **`scripts/theme-menu-by-slug.php.tmpl`,** that file. Filled in with one build's prefix, it passes the project template's PHPCS and PHPStan.

### Changed
- **Every list of links in the chrome that an editor would manage is a Navigation block:** the header's, the overlay's, a column of the footer's links, a row of legal links. The rule was one navigation post for the header, and a `core/list` for every other menu, because two blocks that name no post show the same one. A menu shown in the header and in its overlay is one post, edited once.
- **The run makes one navigation post per slug,** and the report lists each with its slug as content another environment needs.
- **The audit's `nav_review` reads theme files too.** It lists a Navigation block in a template or part that names no menu, one that names a menu by slug where no PHP file of the theme reads `menuSlug`, and one that names a menu beside links of its own. In a pattern or page content it lists one that names a menu by slug, since the editor loads neither through the menu file. A theme built before this version gets a line for its header's menu. None fails the audit.

### Not verified
- No conversion has run with this rule. The file was tried on a Studio site on WordPress 7.2 with hand-written parts: three menus in two parts, a custom overlay, a submenu, a stale `ref` and a missing menu, in the page and in the Site Editor.
- Not tried: a Navigation block that names its menu by slug in a template as against a part, and a site on WordPress.com. What the editor shows for one in a pattern or page content is derived from core's source.
- The evals have no probe for the rule.

## [0.19.3] - 2026-12-09

### Changed
- **Phase 1, step 5 says how to tell the two packages apart:** by `annotations.md`, which `fig-to-html` (0.4.0 or later) writes and `sp-site-design-harness` never does. The step had rules for a `fig-to-html` package and no way to know one.
- **`fig-to-block-theme` says that its branch and commits are its own.** `clone-new-site` ends by saying not to touch the cloned repository's history, which is about its own setup.
- The plugin's description names the third skill.

## [0.19.2] - 2026-12-09

### Fixed
- **`fig-to-block-theme` gives the true reason its design commit holds the two ignore files.** It said fig-to-html had added lines to them. In a repository from the current template fig-to-html adds none, and the change in `.gitignore` is `studio-repo-clone`'s: the Studio lines it adds when it makes the site. Both are committed because html-to-block-theme asks about any uncommitted change outside `design/` before it builds, and in this run nobody is there to answer.

## [0.19.1] - 2026-12-09

### Changed
- **`fig-to-block-theme` makes the site without Safety Net when it made the repository itself.** `studio-repo-clone` installs Safety Net on every site, to keep a clone of production from mailing real users. A site made for a new build is empty and has no database pulled into it, so it holds nothing for the plugin to protect. The chain passes `scaffold.sh --no-safety-net` (studio-repo-clone 1.4.0) for a repository it has just made, and not for one that already existed. With an older `studio-repo-clone` it makes the site as before and says so. The last message says whether the site has Safety Net.

### Not verified
- No run has been through the chain with the flag. The flag itself was tried on a throwaway site (studio-repo-clone 1.4.0).

## [0.19.0] - 2026-12-09

The first run through `fig-to-block-theme` finished: one homepage, from a `.fig` to a theme tested twice by Kosh, with nobody between the stages. The build passed every gate of its own, and Kosh then found five things that were the build's to fix. All five were in places the design never drew, or drew wrong itself. This release carries what that run showed into the skills and guides.

### Changed
- **A design with few views still gets a whole site.** With `templates/index.html` alone, every page without a template showed its excerpt, and the not-found address showed the index's no-results line under no heading. The chrome row now adds a stand-in for each address the design draws no view for: `templates/singular.html`, `templates/404.html` and, as before, `templates/search.html`. Each is named as a stand-in in the summary and the report (`SKILL.md` Phase 1 step 5, Phase 2 steps 1 and 2).
- **Two foundation rules no design draws** (`mapping-guide.md`): the site's wrapper is at least as tall as the window, so the footer of a short page sits at the bottom, and `core/search` is styled, with what `theme.json` reaches of it and what it does not.
- **The chain says at its start whether Docker is running** (`fig-to-block-theme` step 1, `project-template-guide.md` § Preconditions). The wp-env suites run only when it already is, and the run learned that at its end.
- **A Kosh finding that is the designer's has a place** (`SKILL.md` Phase 5 step 2). `design` now also holds a fault the package lists as built as drawn, and a finding that asks for more than the standard the package records. The run had filed four such findings under `needs the user`, which is for a missing fact.
- **The chain's last message names the typefaces and the files the theme ships for them,** then any that was substituted or left out. "Which fonts were substituted" produced a line its reader had to ask about.

### Fixed
- **The block-validation summary gives each source's block count beside the validator's** (`SKILL.md` Phase 4 step 2, Report). The validator reported 95 of 95 on a page of 118 blocks: it skips a block its editor does not register, with everything inside it. The builder's instructions already said so; the orchestrator's summary and the report did not.
- **A gradient button gets a background colour** (`mapping-guide.md` § Buttons). WordPress's own `theme.json` gives buttons `#32373c`, which stays under a gradient the theme sets alone.
- **A region is named once** (`standards.md` § Accessibility): a named section around a carousel of the same name is two regions of one name.
- **The first Kosh HTML reports are copied before the second test** (`SKILL.md` Phase 5 step 5). Kosh names a report by site, test and day, so the second test wrote over the first. Kosh keeps the earlier JSON itself.
- **`detect-project-template.sh` no longer lists a build's own `templates/singular.html` as the template's example.** It looked at the file's name alone. It now looks for the example's own `className`, `site-main`.
- **Linting while building, in a project repository** (`project-template-guide.md` § Checks): PHPCS takes each component's own ruleset, since the repository has none at its root, and PHPStan takes `--memory-limit=1G`.
- **`composer packages-install` can stop on the PHP version** (`project-template-guide.md` § Preconditions): `roave/security-advisories` conflicted with Studio's newest 8.5 build. The guide gives the install that gets past it, and has the run report it.
- **The `book-cover-reminder` removal recipe leaves four devDependencies** (`project-template-guide.md` § Template example features). The recipe is the project template's to correct; until it is, the guide names them.

### Not verified
- No run has started from this text. The stand-in templates, the wrapper rule, the search field's styles, the button's background colour and the region's name are what one run ended with after Kosh's tests, on WordPress 7.2, not what a run began with.
- The detection change was run on that one built site, where it now prints `examples=none` and printed `examples=singular-template` before. It was not run on a repository that still holds the example.
- The plugin's registry check passes (`H2BT_EVAL_CHECK_OK`). No probe covers the new passages.

## [0.18.0] - 2026-12-08

### Added
- **`fig-to-block-theme` skill: a `.fig` to a built theme in one run, with nobody between the stages.** One request used to need three sessions and a person to start each: make the site, run fig-to-html, commit the design, run html-to-block-theme. Each of those skills asks its questions when it starts and ends on a report that tells the user what to run next, so an agent given the whole job stopped at the first report. The new skill does none of their work. It asks every stage's questions once, finds the frames and tries the permissions before the user leaves, makes the repository (`team51 github:create-repository --type=project`) and the site (`studio-repo-clone`) when there is none, runs fig-to-html into the repository, commits `design/handoff/` on a feature branch, and follows html-to-block-theme to its report and through Kosh. It pushes nothing.

### Not verified
- No run has been through the new skill. What it relies on was checked one piece at a time: `out-root.mjs --out <repository>` places the package in `design/`, fig-to-html's `pages` and `frames` need only the file, and the `team51` command's source shows it waits for the repository to fill in its names.

## [0.17.1] - 2026-12-08

### Fixed
- **Kosh's tests no longer stop the run to ask.** Measured in Claude Code 2.1.339: a skill that approves tools of its own asks before the session may start it, and its approvals last for the message it was started in and no longer. So the first Kosh test of Phase 5 asked, hours into a run nobody was watching, and a run resumed in the middle of a test asked at every browser step. Three changes:
  - The trial at the start invokes the two Kosh skills, so their prompt comes while the user is there. It loaded a page in Kosh's browser, which asked about something else and carried nothing forward.
  - A resumed run starts an interrupted test again by invoking its skill, and never carries one on.
  - Where a Kosh test would wait for the user (a gated site, a redirect, a refused call), the run records that the test could not finish and goes on.
- `README.md` gives the two permission rules that make this certain, for a session that is not in auto mode.

### Changed
- **The report opens with where everything is,** as absolute paths: the theme, the design, the report and the run's records, Kosh's reports, and in template mode the repository and its branch. They were named in different sections, or not at all.
- `README.md` links the page that puts the plugins in order (the repository's `README.md` § From a design to a block theme).

## [0.17.0] - 2026-12-08

A run ended at its own checks, which compare the build with its design. Nothing tested the site as a visitor meets it. With the [Kosh](https://github.com/a8cteam51/kosh) plugin installed, a run now goes on after its report: it has Kosh test the finished site, and fixes what the tests find. The plugin's registry check passes (`H2BT_EVAL_CHECK_OK`). **No run has been through the new phase.** One earlier build was tested with Kosh and fixed from outside the plugin; its findings are where the kinds below come from.

### Added
- **Phase 5 — Kosh, then its findings** (`SKILL.md`). After Phase 4 has cleaned up and written the report, the run invokes `kosh:functional-design` and then `kosh:a11y` on the site, in Kosh's own browser.
  - Every finding, at every severity, and each open question is written to `<site-path>/.h2bt/kosh-findings.md` before one is fixed, with what is done with it: `fix`, or one of six reasons it is not the build's to change (`design`, `content`, `not the theme's`, `local`, `not so`, `needs the user`). `not so` needs a measurement.
  - Each `fix` finding is fixed under the same guides as the build (`change-built-theme` § *Read the guide the change needs* and *Make the change*), on the run's branch, with page content rewritten from `.h2bt/pages/`.
  - Phase 4's gates run again on what changed: block validation and the editor, the standards audit, and in template mode the build and `template-checks.sh`.
  - Kosh tests once more. Each fixed finding is marked `gone` or `still there`. A new finding that a fix caused is fixed; any other is recorded. There is no third test.
  - The report gains a **Kosh** section: the reports' paths, the counts before and after, and the findings table in full.
- `run.json` has a `kosh` phase and a `kosh` key, so an interrupted Phase 5 is resumed from what is on disk, without bringing the design server back.
- A run that stops on one of its own gates does not go on to Kosh, and a gate that still fails after a Kosh fix ends the run from Phase 5 with the failure said first. `kosh-findings.md` is archived with a run's other records when a new run starts.
- The trial that ends Phase 1, step 1 loads one page in Kosh's browser, so its first permission prompt reaches the user while they are there.

### Changed
- **With Kosh installed, the run's last message is Phase 5's.** Phase 4 still cleans up and writes the report first, so the site is tested as the run leaves it, and the report exists whatever happens to a test.
- The preconditions note whether Kosh is installed and tell the user which it is. It is not a precondition, and the run does not install it.
- **Kosh is not a gate.** A test that cannot run, or a finding still there after its fix, is said in the report and does not fail the run.

### Not included
- Kosh's performance, AEO and shop tests. The first two say little about a local site.

## [0.16.0] - 2026-12-08

### Changed
- **Two models, where there was one.** The session and the analyzer are pinned to `claude-fable-5-2`, which orchestrates, plans and verifies. The builder stays on `claude-opus-5-5`. The skill stops when the session is on another model than the first. The foundation (`theme.json`, `functions.php`, the build pipeline) is written by the session, as before, so it is now on that model too.
- **`scripts/model-pin.sh` keeps both pins.** `--set <model-id>` moves the session's and the analyzer's model, and the new `--builder <model-id>` the builder's. `--check` prints both. Tried on a copy of the plugin: both pins moved and moved back, leaving every file as it was.
- **The evals have not been run on the new model.** `eval.config.json` names the builder's model, and the 31 probes whose reader is the builder are unaffected. The 4 probes whose reader is the orchestrator, and the routing check, were answered on `claude-opus-5-5`: `evals/README.md` says how to run them on the session's model.

## [0.15.0] - 2026-12-08

### Changed
- **Font sizes are written in `rem`, fluid or fixed.** 0.14.0 gave a fluid font size pixel ends, so it ignored the text size a visitor sets in the browser. The form is now the one WordPress core, Utopia and web.dev use: `rem` (or `em`) ends, and a middle value of a `rem` length plus a `vw` length, as in `clamp(1.5rem, 1.3143rem + 0.7619vw, 2rem)`. At the default text size it draws the same sizes as before. WordPress 7.1 prints it unchanged, with `settings.typography.fluid` off or on. A token whose larger end is more than 2.5 times its smaller is built as designed and named in the summary and the report, since zoom cannot then double the text at every width (WCAG 1.4.4). Spacing keeps pixels: there is no settled practice for it (`theme-json-guide.md` § Fluid tokens, `mapping-guide.md`). No build has run with this change.

## [0.14.0] - 2026-12-08

The points still open from issues #11 and #13. No build has run with these changes. What each rests on is said with it.

### Changed
- **Type and spacing tokens are fluid by default** (#11). A font size or a space that the design steps, one value and another inside a media query, becomes a single `clamp()` preset that runs between its two ends. The rule used to be "a per-design decision": a stepped design was built stepped, with token overrides in `style.css`. A step is kept where a design document says it is meant, where a token has three or more values that do not sit on one line, and for a live site. Between its two ends such a build differs from a stepped original by decision: the summary and the report list it, and the comparison matches the token at its two ends only (`theme-json-guide.md` § Fluid tokens, `visual-refinement.md` § Widths and heights to check, SKILL.md Phase 1 steps 5 and 7). The form of the expression is the one a 16-view build already used for tokens its design wrote as `clamp()`, where WordPress 7.1 prints it unchanged for font sizes and spacing.
- **In a project repository the type-rendering baseline is the template's** (#11). The build replaces the template's Sass partials, and now keeps the four declarations on `body` in `base/_typography.scss` when it does (`project-template-guide.md`). This goes with a8csp-project-template#41, which adds them to the template.

### Added
- **Jetpack's "(required)" marker** (#11), in `jetpack-forms-guide.md`: `requiredText` on the label block sets its text, `requiredIndicator` on the field block removes it, and the input keeps `required` either way. Rendered six ways on Jetpack 16.4. The note on the submit button now says the rule sets its `min-height` and padding.
- **Why declarative style variations are not used** (#13), in `block-styles-guide.md`, with the count from one build: 30 of 589 declarations under a style variation were ones a `theme.json` variation could hold.

## [0.13.1] - 2026-12-08

### Fixed
- **Monorepo block plugins do not update themselves.** `custom-blocks-guide.md` and `project-template-guide.md` said an installed block plugin updates itself from an internal service. The monorepo's README says they do not: a newer version is installed over the old one from the monorepo's releases, on any host. Both guides now say so.

## [0.13.0] - 2026-12-08

Two changes to how a run starts and where it reads from. Neither has been through a run: the detection script was tried on a clone of `a8csp-project-template` with and without a package and with and without the `.deployignore` rule, and `npm run check` passes.

### Changed
- **The run no longer stops for the blueprint to be approved.** The blueprint is still written, with a summary as its first section, and the run goes on in the same message. What the approval used to cover is handled in one of three ways:
  - **Asked at the start, while the user is there:** Site Editor overrides to remove and uncommitted work in a repository (Preconditions step 10), and for a live site all of its questions, which were split between the start and the blueprint (`live-site-guide.md` § What to ask, and when).
  - **Decided by a written default, and listed in the summary and the report:** defects of a design are fixed and not copied (`defects: fix`); a control whose accessible name differs from its visible text keeps the name through a render filter; a design document that asks for what the skill forbids is not followed, and one that disagrees with the HTML is followed for a decision and not for a value.
  - **Tried at the start:** the trial of everything the unattended run needs is now the end of Phase 1 step 1, before the analysis, since that is the last point at which the user is known to be there.
- `run.json` has no `approved` key. `phase: blueprint` is a run whose blueprint is not finished; a later phase is a run that was interrupted.
- The report has a new first-page entry, **What the run decided without asking**.
- **In a project repository the design is the repository's own** (issue #38): `design/handoff/source/`, with the documents in `design/handoff/`, where fig-to-html 0.5.0 writes its package. `detect-project-template.sh` prints it as `design=`, so the Studio site is the only input. Elsewhere the design directory is named as before, or as the package folder that holds `source/`.
- **The design's documents are read from one place:** the folder above a design directory named `source`, and otherwise the design directory. The skill used to look in the directory and in its parent.
- Uncommitted changes under `design/` do not count as someone else's work in the way of a new run.

### Added
- `detect-project-template.sh` prints `design=` and `design_deploy=withheld|served`. `served` is a repository whose `.deployignore` does not name both `/design` and `design/**`, so a deploy would publish the design files: the guide has the two lines added on the feature branch.

## [0.12.0] - 2026-11-25

From one project followed from its first run to its last change: a live page-builder site rebuilt as a block theme in a project-template repository, more views added three weeks later on another machine, the old theme replaced on production, and then a post type's custom-field template moved into block content, on WordPress 7.1.4 with the Gutenberg plugin 24.3.1, Jetpack 16.4 and The Events Calendar 6.18.3. Fourteen of the project's findings are carried over as it recorded them: each passage says what it was seen in, and passages marked **(16.4)** were not checked a second time. Checked again for this release:
- in WordPress 7.1.4's source: the navigation fallback, the save filter that strips a block's own CSS, the `edit_date` rule, the scheme `content_url()` takes, `render_block()` returning a `pre_render_block` value early, the editor's template sync and core's Stack and Row variations (the last two read the same in Gutenberg 24.3.1's build);
- in Jetpack Forms 16.4's source: a form's action, the answer a synced form gets from `pre_render_block`, and the country selector's markup. Three sentences of the findings were changed to what the source says;
- on a local Studio site, with nothing written: `is_ssl()` and the address functions under WP-CLI, with and without an https `--url`; the save filters hooked with no user, and run over slashed and unslashed content; what `wp eval-file` does with arguments and with `strict_types`; the database's WAL mode, and `.backup` on a copy;
- the scripts: the audit on planted themes and on a built theme with its exported content; the export with a custom post type, and with a type the site does not register; `--open-disclosures` in Chrome, on a static page made from core's rendered accordion markup and a group of `details` elements that share a name; the harness in Chrome, same-origin and through the relay.

Not checked:
- the switch on a live site, the image CDN, parity on a hosted site and the shared-environment rules a second time: they rest on the project's records, of one site, one page builder and one old theme;
- the editor emptying a locked block, the bindings label and the third layout fault, in a browser, a second time;
- a synced form in a part, and a host's WP-CLI for the save filters;
- any of it in Safari or Firefox. The model evals were not run, and no probe covers the new passages.

### Added
- **The switch on the live site** (`live-site-guide.md`, a new section; pointers in `project-template-guide.md` § Content and dependencies, `SKILL.md` § Report and the README). Replacing the old theme on production stays the user's step. The section holds what four rehearsals and one launch showed: rehearse the switch and the rollback on a copy of production's database as one script; never store a page's new template while the old theme is active; write block content while the page builder still renders the pages; the order that held; writers that take the home URL and refuse any other; a smoke test proved on the old site first; the saved list of active plugins.
- **When the build site is a clone of production** (`live-site-guide.md`, a new section, and a line in § Report additions; `SKILL.md` Phase 1, step 8). The run's defaults are wrong there: it creates nothing production may create too, matches an image to its attachment by its stored upload path, and lists each id made after the clone point.
  - **No database id in a theme file** is now a rule of `standards.md` § Block markup conventions, where it was a line of `change-built-theme` and a rule for product collections. The audit lists a numeric `ref`, and an id in a `core/query` or a product collection's query (`id_review`). `project-template-guide.md` § Content and dependencies adds that a migration list which covers pages and menus leaves out a post a template names by `ref`.
- **A Navigation block that names no post shows the site's newest navigation post,** and makes one where there is none (`mapping-guide.md` § core/navigation notes and the element table; `SKILL.md` § Report). The menu is content: the run makes one published navigation post with WP-CLI, the report lists it, and another environment publishes it before the theme is activated. A page's own menu, or a second menu in the chrome, is not a Navigation block: two blocks that name no post show the same one (tried on 7.1.5). The audit lists, in page content, a Navigation block that names no post or writes its links inline (`nav_review`).
- **What a page's DOM says without judgement** (`visual-refinement.md` § Checks to run before the final validation; `SKILL.md` Phase 4, step 1; `change-built-theme`, *Before calling it done*, step 5): ids that occur twice, controls, buttons and links with no accessible name, links to `#` or to nothing, read with the new `h2bt.domFacts()`. A `#` link copied from a live original goes on the "found, not changed" list, and the audit counts such links (`link_review`), other than a block whose `url` is bound. An accessibility fix is proved, with a form sent on the build site where that is the proof.
  - `live-site-guide.md` § Inventory what the old theme does besides presentation: the document head is compared between the original and the build.
  - `live-site-guide.md` § Report additions and `change-built-theme`, *Before the first edit*, step 7: the parts hold the live chrome's words and links as of the capture date.
- **Markup a script renders under WP-CLI stores that process's scheme and host** (`content-changes-guide.md` § The script; `mapping-guide.md` § Where content lives). `get_theme_file_uri()` is right for a pattern an editor inserts and wrong for one a script stores: it is `http://` on an https site unless the command is given an https `--url`, which the finding did not say. Such a pattern names a theme file by its root-relative path. The audit lists an absolute theme address and an `http://` address under `wp-content/` on a host that is not local (`url_review`). Whether an image CDN is on is part of an environment's state: one bullet, seen once.
- **The run's record does not travel** (`project-template-guide.md` § Content and dependencies; `SKILL.md` § Report): what a migration needs is packed when the run ends, and the report says where it is. And **the live site moves on after the capture** (`live-site-guide.md` § Mirror the pages): whether a page changed is read from what it is made of, not from its modified time.
- **Jetpack forms** (`jetpack-forms-guide.md`): a synced form is a database post placed by `ref` (§ Markup); two forms in one view print duplicate element ids, a field id can be another plugin's contract, the telephone field's country selector has its own faults, and `autocomplete` tokens are keyed on the field's wrapper class, not on the input's `name` (§ Accessibility); a synced form in a template posts to the wrong page (§ Behaviour, a new section). `agents/blueprint-analyzer.md` inventories ids that two forms of one page share. The passages follow Jetpack's source where the findings differed: `render_block` does fire for the form post's own block, and a form in a part gets its attribute another way, which was not tried. The guide's intro now says that **(16.4)** marks what two projects saw, where it said one run.
- **Locks in stored markup** (`mapping-guide.md`, a new subsection after § Name every group): `templateLock` `all` or `contentOnly` on a block whose type has an inner-blocks template of its own empties it when the editor loads it, and nothing before the editor shows it. `visual-refinement.md` § The editor canvas compares the editor's block count with the stored content's. The audit lists `core/accordion-panel` with either lock (`lock_review`), the one core type the source supports. `custom-blocks-guide.md` § Dynamic content from meta: a bindings source registered only in PHP shows its label in the editor.
- **A change that is meant to move pixels** (`project-template-guide.md`, a new section after § Visual parity guard; a pointer in `change-built-theme` § Page content): compared by what each page says, before and after, with the rules that made such a comparison trustworthy. The plugin has no script for it.
  - **`export-pages.sh --post-type <a,b,...>`** exports other post types for the closing audit, which read pages and user patterns only (`change-built-theme`, *Before calling it done*, step 2). The list replaces the default; the last line gains `<type>=<n>`, a type the site does not register ends `H2BT_EXPORT_FAIL reason=unknown-post-type` and leaves the earlier export in place, and a list that is not post type keys is a usage error. The README names the flag.

### Changed
- **A vertical flex group is written `nowrap`** (`mapping-guide.md`, the element table's vertical-stack row and § Layout traps). Core's flex group wraps in a column too, and three faults come from that one default; the third is new, a row inside the stack shorter than its content. Of the two earlier passages, the one in § Layout recipes that replace CSS is gone and the one in § Per-viewport values keeps the `@mobile` case only: the advice to set `nowrap` under `@mobile` for a stack with wide content gives way to `nowrap` in the base layout. A column meant to wrap writes `"flexWrap":"wrap"`. The audit counts the stacks that name no `flexWrap`, in one line for the theme and one for the page content, and does not fail on them (`stack_wrap_review`): the editor's own Stack names none.
- **The content script's protocol** has a guide of its own (`content-changes-guide.md`; one bullet in `project-template-guide.md` § Content and dependencies and one line in `change-built-theme` § Page content), so that a conversion in a project repository does not load it. It grows from five bullets to the whole of it. Every script: the save filters run in the dry run, over slashed content as `wp_insert_post()` gives it to them, and a read-back against their result, `edit_date`, what `wp_update_post()` does besides writing, and a backup of a WAL database. A change over many posts, or on an environment other people use, adds gates and undo per post, with what happens to each kind of post, a marker that holds the post's id, a snapshot as proof, and the whole life run on the local site first. `declare( strict_types=1 )` under `wp eval-file` is a fatal error on PHP 8.3 and 8.4 and accepted on 8.5, which is narrower than the finding.
- **The parity guard** (`project-template-guide.md` § Visual parity guard; `change-built-theme`, *Before calling it done*, step 5): a full-page shot shows every disclosure closed, a text comparison does not prove type size, and exactness holds on the local site only.
  - **`parity-check.sh --open-disclosures`** opens every `details` element, core accordion item and tab panel in `main`, waits for the images inside, and keeps those shots apart (`<name>-open.png`), so the baseline is taken with the flag too. `details` elements that share a `name` are taken out of their group first, where opening one closes the others. The `H2BT_PARITY_OK` line gains `opened=<n>`. The README names the flag.
- **The standards audit** (`scripts/standards-audit.sh`; `standards.md`; `SKILL.md` Phase 4, step 3; `change-built-theme`, *Before calling it done*, step 2) fails on a block's own CSS (`block_css`), in theme files and in page content, and lists seven more kinds for review without failing: `id_review`, `link_review`, `url_review`, `nav_review`, `unfiltered_html_review`, `stack_wrap_review` and `lock_review`. The new counters come last in both sentinels, and every earlier field is unchanged. Neither skill counts a `_review` counter as a violation: each line is fixed or explained, in the report or in the pull request.
- **`export-pages.sh`** reads the posts table directly. A query for one post type alone was narrowed by the plugin that owns it: an events plugin's type exported 3 of 37 posts. It also clears every file an earlier export left, not only pages and patterns, and only once every type named is known to be registered.
- **The comparison harness** (`scripts/viewport.html`, `visual-refinement.md`) gains `h2bt.domFacts( index[, root] )`.
- **The evals registry** (`evals/registry/kinds.yaml`) gives the two new sections in scope a kind: `mapping-guide.md` § Locks in stored markup is `platform`, and `jetpack-forms-guide.md` § Behaviour is `environment`.

### Fixed
- **Markup that validates and renders but does not survive a save.** `project-template-guide.md` § Content and dependencies said "Going through `wp_update_post` runs kses under WP-CLI". On a Studio site with no user the kses content filter was not hooked and other save filters were: the sentence now says to rely on neither. With it:
  - a block's own CSS is not a rung (`block-styles-guide.md` § Variation rules; `standards.md` § Block markup conventions): core strips it on save from a filter `kses_remove_filters()` leaves in place, and `write-page.sh` then fails;
  - the report names every block an editor's save can strip (`SKILL.md` § Report), which the audit lists (`unfiltered_html_review`).
- **A matching focus rule is not a ring.** `visual-refinement.md` § Checks to run before the final validation said that no matching `:focus` rule means the browser's default ring, and stopped there. A rule that matches the element without `:focus` and declares `outline` takes that ring away too, which is derived from the cascade and was not tried in a browser, and a plugin's `outline: none` that wins leaves the control with nothing. With it:
  - a theme rule for markup a plugin prints needs strictly higher specificity than the plugin's, because a plugin's stylesheet can print after the theme's, and a block stylesheet does not load when a `pre_render_block` filter returns the block's markup (`block-styles-guide.md` § Selectors that surprise);
  - every surface includes the controls a plugin prints (`standards.md` § Accessibility);
  - a rule or a script for plugin output is proved in the page's real load order (`visual-refinement.md` § Other measurements that paid off; `change-built-theme`, *What the audit does not check*).

## [0.11.1] - 2026-11-12

### Added
- **A `fig-to-html` package's `annotations.md` is read**, when the package has one (fig-to-html 0.4.0 or later): the Figma reader's log of every annotation on the frames it read, in the designer's words. Phase 1, step 5 reads it beside `decisions.md` § The designer's notes. Not tried in a build.

## [0.11.0] - 2026-11-12

From a run that built a block theme with a WooCommerce store, a Jetpack form and three blocks-collection plugins in a project-template repository, on WordPress 7.1.4 with WooCommerce 11.2.1, Jetpack 16.4, override-post-links 0.1.2, carousel 1.1.2 and marquee 0.1.9. The builders' findings are carried over as they reported them: each passage says what it was seen in, and passages marked **(7.1.4)** or **(16.4)** were not checked a second time. Checked again for this release: the per-viewport `flexWrap` behaviour, by render probe on 7.1.4; the harness changes, in Chrome against two test pages, side by side and in a strip. Not checked:
- any of the WooCommerce or Jetpack passages on another version;
- a submitted Jetpack form, a placed order, or shipping;
- any of it in Safari or Firefox.

### Added
- **`woocommerce-guide.md`,** a reference of its own for stores, which the skill, the builder and `change-built-theme` load when a view holds a WooCommerce block. It takes `mapping-guide.md` § WooCommerce as it was and adds what the run found:
  - WooCommerce's stylesheets print after the theme's on-demand block stylesheets, with selectors up to 0,4,1, so a tie loses; `woocommerce-smallscreen.css` is left off restyled pages through `woocommerce_enqueue_styles`; the classic clearfix pseudo-elements become flex items; `woocommerce-blocktheme.css` caps the post title at 1000px;
  - the product button's label is two filters, its text and its `aria-label` (WCAG 2.5.3), and its stylesheet drops the theme's button border and line height; `woocommerce/single-product` holds core blocks;
  - the cart's totals wrapper, its attributes stored only in the block comment, and its sticky Check Out button;
  - the checkout's renamed billing step, its order summary drawn twice below a 920px container, its address form that is a flex container only from 400px, and its labels printed after the inputs;
  - the account pages' hooks, the guest-order prompt on a reused orders table, the "Show password" button, a scoped `the_title` filter;
  - `page-content-wrapper` opening a template with unsaved edits, the empty store-notices wrapper, the Mini-Cart drawer's spacing, and PHPStan's missing WooCommerce stubs.
- **`jetpack-forms-guide.md`,** the same for Jetpack Forms. It takes `mapping-guide.md` § Forms (Jetpack) as it was and adds: the attributes Jetpack's editor adds when a form loads, without which the page opens with unsaved changes; the submit button sized from the first input's height through two custom properties; the confirmation printed outside the form's block; one custom property for the whole invalid state; no `autocomplete` on any field.
- **A reused block's open issues are read before relying on it** (`custom-blocks-guide.md` § Reusing a monorepo block), and a known one is worked around from the project, guarded so that the workaround goes inert once the block is fixed. The run met bugs in three blocks-collection plugins; they are reported in the monorepo, not listed in the guide.

### Changed
- **The validator's count is checked against the markup** (`agents/section-builder.md` § Validate). Studio's validator does not register WooCommerce's blocks, Jetpack's form blocks or blocks-collection blocks: it skipped them with everything inside them and reported the rest as all valid, `0/0` for a cart page. Three builders found it on their own. A short count is now checked in the site's own block editor, and so is whether the page opens with unsaved changes.
- **The comparison harness** (`scripts/viewport.html`, `visual-refinement.md`):
  - `'a'` and `'b'` name the first pane of each page wherever an index is taken. In a strip, pane 1 is the original's second screenful, and `compareText()`, which paired panes 0 and 1, compared the original with itself there; it now pairs `a` with `b` in either layout;
  - `texts()` and `compareText()` leave out screen-reader-only text, which shifted every later pair when the build carried it as an image's `alt`; `hidden: true` includes it;
  - what it cannot show: pages that refuse to be framed from another origin (WooCommerce's account and checkout), and scripts that wait for `transitionend` once transitions are off. The Chrome DevTools route keeps files only inside its workspace roots.
- **Navigation** (`mapping-guide.md` § core/navigation notes): a custom overlay part (WordPress 7.1) shows every submenu open, the Site Editor rewrites each navigation in it on the first save, and its blocks inherit the navigation's typography.
- **Per-viewport `flexWrap`** (`mapping-guide.md` § Per-viewport values): it prints only `nowrap`. A builder reported that it prints nothing; a render probe on 7.1.4 showed that turning wrapping off prints and turning it back on does not.
- **Covers** (`mapping-guide.md` § Layout traps): a full-width cover with a constrained layout loses the root gutter to core's nested-padding rule, and its `overflow: clip` cuts off a 1px seam guard.
- **Defects of a design** (`SKILL.md` Phase 1, step 5; `live-site-guide.md`): `defects` was for live sites only. A generated design had a decoration wider than the page and an empty band where its columns stacked; the blueprint now asks the same question when a design shows defects of its own. What a `fig-to-html` package records in `decisions.md` § Standards as the designer's to change (0.10.2) is outside the question: it was built as drawn on purpose, and is reported, not fixed.
- **Palette slugs** (`SKILL.md` Phase 1, step 5): the colour keys in `DESIGN.md` are the palette slugs for a package from either plugin, used as written. 0.10.2 said so for a `fig-to-html` package only. A key that is a reserved slug is renamed by its role.
- **The browser tools** (`SKILL.md` § Tooling, `visual-refinement.md`): the harness has no substitute, where the guides said the extension had none while also describing the Chrome DevTools route.
- **Briefs that change content** (`SKILL.md` Phase 3): checked against the handoff's images first. The run had a paragraph dropped as a duplicate that the design showed.
- **Project repositories** (`project-template-guide.md`): a post type key is at most 20 characters, and a long PHP prefix leaves room for four letters; a directory a plugin writes into `wp-content` at runtime (`jetpack-waf/`) gets a `.gitignore` line; example features are deleted without staging the deletions, after a builder recreated a deleted file and the index contradicted the tree.

## [0.10.2] - 2026-11-12

### Changed
- **Which package it is** (Phase 1, step 5). A `fig-to-html` package now names its palette with the team's `canvas`, `surface`, `ink` and `accent` and holds the colours as `--color-<slug>`, so the palette slugs come from `DESIGN.md`'s colour keys. Its `decisions.md` § Standards lists what the design fails and was built as drawn: reported in the summary, not corrected in the theme.

## [0.10.1] - 2026-11-12

So that a run can take a handoff package from `fig-to-html` as well as one from `sp-site-design-harness`. The two are laid out alike, so nothing in how a run works changes. `group-designs.py` was run on a `fig-to-html` package of one page. No run has built a theme from one.

### Added
- **Where the design directory comes from** (Inputs): Claude Design files, the `source/` folder of a handoff package from either plugin, or the mirror of a live site.
- **Which package it is** (Phase 1, step 5). A `fig-to-html` package can hold only some of a site's pages. A Sitemap row with no file is not a target and no page is made for it: it goes into the content status and the summary. The designer's quoted notes and the Interactions table go into the behaviour table, the listed differences from the designer's exports are settled, and the `extract/` folder beside the package is not read.

### Changed
- The descriptions no longer say the source is Claude Design files only.

## [0.10.0] - 2026-11-02

So that a run can take a full-site handoff from `sp-site-design-harness` (a8cteam51/claude-code-plugins#19, #13). The Reading-settings and archive facts were checked over HTTP on WordPress 7.1.3, with throwaway themes and pages on the eval site. No run has built a handoff with these rules yet, and no eval probe covers them.

### Added
- **Design documents.** `DESIGN.md`, `decisions.md` and `views.md`, in the design directory or its parent, are read at blueprint time. They outrank what is inferred from the HTML, but not a measurement or a rule of this skill. What applies is carried into the blueprint, because builders do not read them, and the report says what they asked for and which copy, images and links are still placeholder. A run with no such files is unchanged.
- **State files.** `<view>--<state>.html` is a second state of `<view>.html`: one more design file in its row, compared in that state on the site, whatever group `group-designs.py` gives it.
- **The posts index beside a static homepage** (`mapping-guide.md`): `page_for_posts` is what gives the blog an address, the listing stays in the template, and an index whose heading is plain text gets a `templates/archive.html`.
- **The current year in standalone themes** (`custom-blocks-guide.md`, `mapping-guide.md`): a bound paragraph with a real year as its saved text. Only template mode had this rule. Tried with `do_blocks()` on 7.1.3.
- **Queries that inherit** (`mapping-guide.md` § Query loops): only `{"inherit":true}`, with the number of posts from Settings > Reading. Read in core's source, not run.

### Changed
- **Hooks name a prefixed function** (`standards.md`; the `functions.php` example in `block-styles-guide.md`, which was a closure), and a theme's own function has no `function_exists()` guard.

## [0.9.0] - 2026-10-29

From fixes made to a theme this skill built, after its run: accessibility fixes, alignment with the design file, product menus, the standards audit's findings and starter patterns, in a project-template repository on WordPress 7.1.3 and 7.1.4 with WooCommerce 11.2.1 and WooCommerce Subscriptions 9.3.0. Each new passage in the guides says how it was checked, and the ones that are derived or a team convention say so. Not checked:
- any of it with a screen reader, or in Safari or Firefox beyond one icon at default settings;
- text-only zoom, and the theme pattern cache on a host;
- forced-colors mode beyond one control.

### Added
- **A second skill, `change-built-theme`, for changes after a run.** The standards audit ran only in a run, and the project template's CI does not run it: a fix made weeks after one run shipped three fractions of a pixel that the audit fails on at once. The skill sends each change to the guide that governs it, lists the rules the audit does not check that later changes broke, says how page content is changed, and ends with the audit. It defers to the guides wherever they say more, and the conversion skill points a finished run's changes to it.
- **`export-pages.sh`** writes the block markup of every page and user pattern (`wp_block`, synced or not), as the database holds it now, to `<site-path>/.h2bt/export/` for the audit's `--content-dir`: a run's `.h2bt/pages` holds what the run wrote, not what changed since. Tried on a site with 13 block pages and one classic page, then with the audit; on a directory that is not a Studio site; and with a file an earlier export left.

### Changed
- **Text wrapping** (`standards.md`, a new section; `SKILL.md` Phase 2, step 1): the team's rule against widows, `text-wrap-style: pretty` with `balance` for headings where `pretty` is missing, is a root rule the foundation writes. In the longhand: the `text-wrap` shorthand reset a marquee's inherited `nowrap`.
- **Accessibility** (`standards.md`):
  - focus is visible on every surface, from a custom property the background presets and dark covers set, with a halo over media and an inset ring in a bar of fixed height;
  - motion sits under `prefers-reduced-motion`;
  - a visually hidden heading where the design skips a level, and a search template with an H1 when the design has no search view (`SKILL.md` Phase 1, step 5);
  - visually hidden text for what is shown only visually.
- **Block styles** (`block-styles-guide.md`): a hover moves an icon, never the box; a control drawn only by a masked icon needs a forced-colors rule; Sass arithmetic in pixels is read in its output, since the audit does not read the root `style.css` the partials build; an icon shaped by lengths from its viewBox is drawn in `em`, off a font size of its own, so that it holds together under text-only zoom.
- **Comments in Sass and JS** (`standards.md` § Comments; `SKILL.md` Phase 4, step 3; `change-built-theme`): in a project repository nothing checks them, where the guide had said stylelint was the gate. The audit does not look for comments in the Sass, the repository's stylelint and ESLint have no rule against one, and the audit reads no JS in either layout. Later changes added eleven explanatory comments, and CI's lint and the audit both passed them.
- **Starter patterns** (`mapping-guide.md` § Where content lives): copied from a built section, without its media ids, attachment URLs or root-relative links, and with its strings translated; the theme registers the category the headers name, under its literal slug (`project-template-guide.md` § Permanent identifiers now gives the category its own row); WordPress caches a theme's pattern list for 30 minutes unless development mode is `theme` or `all`, so a new pattern needs a `Version` bump or a note in the pull request.
- **Navigation** (`mapping-guide.md` § core/navigation notes): content `core/navigation` cannot hold is a template part appended by a render filter gated on a block style; a cover in the overlay drops its content under its background while a modal is open, from a rule in core's cover stylesheet.
- **WooCommerce** (`mapping-guide.md` § WooCommerce):
  - a product collection in a template or part picks by a property such as Featured, never by id, and what it then shows with too few or too many; ties in its `menu_order` are broken by title;
  - the variation area's `role="alert"`, and reading a variation's price from `found_variation`;
  - the closed Mini-Cart drawer's Tab stops, and the Mini-Cart's missing state on the cart and checkout pages.
- **Smaller facts:** decorations anchored to the design frame, not the viewport; no `view-transition-name` on the header; `block_core_breadcrumbs_items`, picking items by `url` (`mapping-guide.md`); another block's Interactivity state seeded with `wp_interactivity_state()` (`custom-blocks-guide.md`).
- **Project repositories** (`project-template-guide.md`): CI does not run the standards audit, so a later change runs it; a later change to page content is a counted, all-or-nothing replacement with a dry run, not a rewrite of the page.

## [0.8.2] - 2026-10-20

From a run that built a WooCommerce store with WooCommerce Subscriptions as a block theme in a project-template repository, on WordPress 7.1.3 with WooCommerce 11.2.1, Subscriptions 9.3.0 and Jetpack 16.3.1. Facts the builders reported were checked again afterwards, on that site, by render probe, the block validator or in source; where a check refuted part of one, the guide says what held. Not checked:
- whether the block add-to-cart submits a chosen Subscriptions plan for a simple product;
- the mini-cart's price format;
- any of it in Safari or Firefox.

### Changed
- **A store's pages are checked before the report describes them.** WooCommerce's checkout template uses its own cut-down header and no footer, while its cart and order-confirmation templates use the theme's parts. The run left the store pages to WooCommerce, never loaded the checkout with a filled cart, and its report said every store page carried the theme's header and footer. Phase 4 now loads each page left to a plugin's template, in the state that fills it, at desktop and phone width (`SKILL.md`). A new section, `mapping-guide.md` § WooCommerce, gives the theme's `page-checkout.html` and covers:
  - Subscriptions' plan options, which `woocommerce/add-to-cart-with-options` does not print for a product with variations, and the four filters that make the classic form's options one list;
  - a product collection's own grid layout, and the one inner block without interactivity support that turns client-side navigation off for the page;
  - product images, lazy in the first row;
  - a cover with `useFeaturedImage` as a product tile;
  - `woocommerce_price_trim_zeros`, which the block cart and checkout do not apply;
  - `get_page_by_path()`, which also finds attachments.
- **WooCommerce's coming-soon mode is switched off in the foundation.** A new install (9.3 and later) turns it on for the store pages, and the harness requests pages logged out (`SKILL.md` Phase 2, step 7).
- **`core/button`'s width is not written into the markup.** The guide said the width prints on the wrapper with `has-custom-width`; it does, but from the render. The saved HTML carries neither, and a hand-written class is moved into `className` by the validator, which then fails the class audit. Also stated: a phone-only width prints without the class, and core's `max-width: none` on custom-width buttons (`mapping-guide.md` § Buttons). The `button-fixed-width` probe's pass example no longer writes them.
- **Registered icons are drawn with fills only.** `WP_Icons_Registry` drops stroke attributes, `g` and `clipPath`, so a stroked glyph rendered as blobs or nothing; outline it first (`mapping-guide.md` § Icons).
- **Images in the header count towards the lazy-loading threshold on every page.** Product tiles in a closed mega-menu panel made a post's featured image lazy. The guide gives the filter that makes them lazy outright, and why it must hang on a block inside the panel: `pre_render_block` does not fire for blocks `core/navigation` renders itself (`mapping-guide.md` § Images).
- **Template mode:** the root layout rules go in a partial the editor stylesheet loads too, because `style-editor.scss` loads only `base`; the block stylesheets are enqueued by their full built path, which is what the audit looks for; and a script module outside a block is hand-written, because `wp-scripts` builds modules only from `block.json` (`project-template-guide.md`).
- **The harness:** change pages by loading a new harness URL, since setting a pane's `src` from a script stops the relay; load it from the WordPress origin to compare a filled cart; and a builder cannot answer the extension's permission prompt, so the user grants it while the blueprint is open (`SKILL.md` Phase 1, step 7; `visual-refinement.md`).
- **Leaving a Site Editor tab that a plugin block made dirty** without the "Leave site?" dialog, which stops the extension (`visual-refinement.md` § The editor canvas).
- Smaller facts: `core/tabs` prints every panel `hidden` until its script runs; `core/breadcrumbs`' separator is overridden with a `nav.` prefix; a Jetpack form in a part needs `formTitle`; a PHP file just saved can still run as it was (opcache); the staged-file cleanup is a `find`, because in zsh a glob that matches nothing stops the command.

### Added
- **`group-designs.py --exclude <folder>`** skips a design's build sources. A handoff whose pages a build script assembles from `src/` and `parts/` fragments was grouped as 20 views, 11 of them fragments. A folder that does not exist fails the script.
- **`write-page.sh --excerpt <file>`** stores the page's excerpt, for a template that prints it as a subtitle, and reads it back before the sentinel. Without it the stored excerpt is left as it is.

### Fixed
- **`write-page.sh` wrote pages with no author:** WP-CLI runs with no user. A page it creates, or one stored with no author, now gets the site's first administrator. Tried on the eval site with a new page, a rewrite, a page whose author was cleared, and an empty excerpt.

## [0.8.1] - 2026-10-14

From a run that rebuilt a site made with a page builder (Elementor) as a block theme, on WordPress 7.1.3 with Gutenberg 24.1. Each script defect below was reproduced on 0.8.0 and tried again after its fix:
- the mirror's on a fixture site served on a loopback port;
- the harness's in Chrome, with fixture pages;
- `write-page.sh`'s on a throwaway Studio site, deleted afterwards.

The WordPress facts were checked on 7.1.3 during that run, by render probe or in core's source, and not on an older core. Not checked:
- the harness's waits in a tab hidden for more than five minutes (the run's observation of the stall is the evidence for the change);
- the form guard against a real page builder's form script;
- any of it in Safari or Firefox.

### Changed
- **An icon is a `core/icon` block on WordPress 7.1 and later.** The element table said "Do not invent an icon block" and sent icons to images and masks. A new section, `mapping-guide.md` § Icons, covers:
  - core's 88 icons;
  - a theme's own glyphs, registered as a collection with `wp_register_icon_collection()` and `wp_register_icon()`;
  - why a registered SVG needs a square viewBox;
  - glyphs copied out of an icon font, and their licence.

  An icon inside a button is still painted by the button's style (`block-styles-guide.md` § Icons in buttons, which now points to the new section).
- **The per-viewport instructions say what prints and what does not** (`mapping-guide.md` § Per-viewport values):
  - **Prints:**
    - a per-viewport orientation prints without `!important`, so a registered style's media query still applies;
    - a grid takes its column and row counts, and with manual placement each child's start and span, per viewport;
    - a constrained group's content size takes a state;
    - `dimensions.minWidth` takes a state;
    - a gallery's gap takes a state.
  - **Prints nothing:**
    - `position`;
    - a Buttons row's `flexWrap`;
    - a Buttons row's per-viewport justification, which loses to core's class.
  - **Vertical stacks:** a vertical stack that wraps grows to its widest item on a phone unless its `@mobile` layout says `nowrap`.
  - **Hidden blocks:** a block hidden everywhere prints nothing at all, and one hidden per viewport is hidden by a media query (read in core).
- **Per-viewport states apply to any block,** a monorepo block included, for every support its `block.json` declares: core's states are a render filter keyed off the `style` attribute (`mapping-guide.md`, `custom-blocks-guide.md` § Reusing a monorepo block).
- **The foundation writes the rule for bands in post content.** Post content puts the root block gap between its top-level blocks, which showed as strips of the page colour between full-width bands. One rule closes them, the editor's root included:

  ```css
  :is(.wp-block-post-content, .is-root-container) > .alignfull + .alignfull { margin-block-start: 0 }
  ```

  It keeps a plain block's gap and a band's own margin. Zeroing `blockGap` on post content was rejected, because typed paragraphs would lose their spacing (`mapping-guide.md` § Layout traps; `SKILL.md` Phase 2, step 1).
- **A phone menu is checked with real clicks in a page of its own, and the check is that a link inside it navigates.** A menu whose sub-menus were shown by `:has(:focus)` passed the harness and lost every click for a visitor: the press moved the focus off the toggle, the sub-menu hid, and the click landed on nothing. The harness cannot show it, because a scripted click moves no focus (`visual-refinement.md` § JS-driven sections, the section builder).

### Added
- **`serve-html.sh --missing`** lists the paths the design server answered 404 for, read from its log, and writes them to `<site>/.h2bt/missing.txt`. **`mirror-site.py --asset <path>` and `--assets-from <file>`** fetch those paths into the mirror. A path under `/_hosts/<host>/` is fetched from that host; a run with only assets leaves the pages' records in the manifest as they were.
  - **Why:** what a page's scripts load at run time (a page builder's chunks, an injected library, a module's own imports) is not in a mirror. Without it carousels, accordions and tabs stayed uninitialised, and sections measured hundreds of pixels off.
  - **The loop:** load every mirrored page once, list, fetch, and repeat. `live-site-guide.md` makes this a step after mirroring.
- **`h2bt.prepare()` reports what would make a measurement wrong.** It now waits for core accordions and tabs to hydrate: core prints a closed accordion panel without `hidden`, and every tab panel hidden with no tab selected, until their scripts run, so a page measured early was the wrong height. Afterwards it reports, only when there are any:
  - `stylesheets_failed`: a refused stylesheet keeps a sheet with no rules although its file had a body;
  - `families_without_face`;
  - `unsized` images;
  - `unhydrated` blocks.

  The section builder reports such a finding in the original's pane under `open`.
- **`mirror-site.py` prints each page as it is captured,** to standard error. A long capture looked stalled.

### Fixed
- **`mirror-site.py` saved a stylesheet whose address has no `.css` under a name with no extension:** a font service's `/css?family=…` became `css__<hash>`.
  - **Effect:** the design server answers by extension, so the browser got `application/octet-stream` and refused the stylesheet. The reference had no web fonts and lost that stylesheet's rules, and nothing reported it, since the computed font families were right.
  - **Fix:** a stylesheet's name now always ends in `.css`.
- **A form in a mirror could send to the live site.** A form's action, or a button's `formaction`, that sends to another host is now pointed at `/_h2bt/form-blocked`: a `BLOCKED` line each, and `forms=<n>` in the sentinel. Every page with scripts gets a guard as its first script, because a form plugin's script posts to the address in its configuration, not to the form's action. The guard blocks:
  - any request to the live site's host;
  - any request other than GET or HEAD to another host;
  - every beacon;
  - every form sent to another host.

  Tried with real clicks on two submit buttons, `requestSubmit()`, `submit()`, a POST `fetch`, a POST `XMLHttpRequest`, a GET `fetch` to the live host and a beacon. The fixture's live server logged none of them.
- **A module script whose address holds `..` was skipped,** and it kept the live site's origin, which a module load refuses across origins. Its path is now resolved before the safety check.
- **An import map's targets stayed on the live site,** unfetched, so every module that imports through it failed. They are now fetched and pointed at the mirror; a target that names a prefix (`…/`) is left as it is.
- **Lazy-load attributes that name an image on any element kept the live site's address:** `data-background`, `data-bg`, `data-background-image`, `data-lazy-background` and `data-thumbnail`, with or without `url()`. They are now fetched when their path is an image file.
- **`write-page.sh` failed on a page that stores a page builder's template:** it printed `H2BT_FAIL: Invalid page template.` after the content was written. `wp_update_post()` carries the stored template into the update, and `wp_insert_post()` rejects a template the active theme does not offer. The script now clears such a template first, using the check `wp_insert_post()` makes, then stores the requested one, and its sentinel ends `replaced_template=<old>`. Tried with the default template, a named one, a second write, and a new page.
- **The harness's `resize()` sent no `resize` event,** and a hidden tab sends none either. A script that measures on resize kept the old width's values: a header measured 148px at 1024px until the event came, then 119px. `resize()` now sends one to each pane.
- **The harness could stall in a tab hidden for more than five minutes,** where Chrome runs chained timers once a minute. `ready()` and `prepare()` waited on `setTimeout`; their waits now run on a message channel, which is not throttled.

## [0.8.0] - 2026-10-14

### Changed
- **Block stylesheets in a project repository live in `assets/sass/blocks/` and build to `assets/css/blocks/`.** The template builds `assets/css/src/` into `assets/css/build/`. The foundation now points the template's `build:theme:css` and `start:theme:css` scripts at the new layout and drops the old glob from `lint:styles`, so every Sass source sits under `assets/sass/` and every built stylesheet under `assets/css/`. This was a user's decision after a run. `standards-audit.sh` reads the new layout and still accepts a theme in the old one: it reports which layout it found, and checks that each block's built path is enqueued. Written into `project-template-guide.md` (where each piece goes, build pipeline, the cart recipe's note), `block-styles-guide.md`, `standards.md`, `custom-blocks-guide.md`, `SKILL.md`, the section builder's brief, the README and the routing eval. The audit was tried on a theme in the old layout and on the same theme moved to the new one.
- **Sass is written nested in a project repository.** Each block style, or a block's own rules, gets one parent rule. Its states, children, descendants, wrapping context and breakpoints are nested inside it, instead of the full selector being repeated rule after rule. It was asked for by a user reviewing a theme the skill had built flat. Nesting follows the order the flat rules would cascade in. A refactor of flat Sass is checked by comparing the compiled CSS before and after: it must be the same, rule for rule and in the same order. Written into `block-styles-guide.md` (template mode), `standards.md`, `SKILL.md` and the section builder's brief. The standards audit does not check it.

## [0.7.2] - 2026-10-12

### Fixed
- **`standards-audit.sh` took a class named in a Sass `//` comment for one the stylesheet selects.** In a project repository, a block `className` that only such a comment mentions failed the class check (`class_hooks`), and with it the audit. Line comments in `.scss` sources are now left out before the selectors are read, as they already were for the whole-pixel check. Reproduced on 0.7.1 and tried again after the fix.

## [0.7.1] - 2026-10-12

From the feedback on issue #11 (a review of a built site, and a run of 0.4.0 on a one-page design) and a code review of 0.7.0. Each fact about WordPress below was checked on WordPress 7.1.3, by rendering or in its source, and the one about Jetpack in the source of Jetpack Forms 16.1.2. Each script defect was reproduced on 0.7.0 and tried again after its fix. Two things were not checked. That a preset class with no attribute validates was; that the editor then lists it under Additional CSS class(es) is how the block parser treats such a class, and what the site review reported. And no build has followed the new section on the editor canvas yet. No run has been made end to end with these changes.

### Changed
- **Builders look at their view in the editor.** 0.7.0 kept builders to the front end, because loading an editor stores an empty `wp_global_styles` post. The skill builds on new sites, where that post overrides nothing, so it is now left alone: nobody records it or removes it. Each builder opens its view in the block editor or the Site Editor once, after its final validation, reads and does not edit, fixes what the theme causes and records the rest as drift. Its result says what it found (`checks.editor_canvas`), the report's table has the column, and `visual-refinement.md` has a section on the canvas: what to check, and where to look when a section is right on the front end and broken there.
- **A new block has to be usable in the editor.** The monorepo rules for a new block say what its `edit` shows, and the Twenty-* check opens the block in the editor as well as on the front end.
- **`group-designs.py` compares the CSS in `<style>` blocks.** A page whose `<style>` block differed from its representative's was `same`, and got no analysis of its own. It is now `differs`, with `inline_styles` in `differs_by`. What it costs: WordPress prints per-page block CSS, so on a mirror of a WordPress site pages of one template that use different blocks are each analysed. In a sample of four pages, one of the two `same` pages changed.

### Added
- **Three checks in the standards audit:**
  - `class_hooks`: a setting written as a class. It fails on a `has-*` class in a block's `className`, on a font family or font size class with no `fontFamily` or `fontSize` attribute behind it, and on a `className` the theme's own stylesheets select that is not a registered style. A preset class without its attribute validates, and the editor then shows it as an additional CSS class and in no control. Two themes built by earlier versions had this.
  - `template_parts`: a file under `parts/` that `theme.json` does not declare in `templateParts`. Without its area a header or footer part prints as a `<div>`: the page loses both landmarks, and the guides' own `header.wp-block-template-part` selectors match nothing.
  - `css_comments`, in a standalone theme: a comment in `style.css` or a block stylesheet after the file's header. A scaffold's explanatory comments were kept with its rules.
- **In the guides:**
  - `theme-json-guide.md`: a section on `templateParts`; the root padding properties are declared on `body`, so `:root:root` does not reach them and `:root body` does.
  - `mapping-guide.md`: the template's `main` group, and no rebuilt skip link, since core prints one; the navigation overlay switches at 600px whatever the theme's viewport breakpoints are, with the two rules that move it; `hasIcon: false` prints the words "Menu" and "Close"; a Jetpack form's submit button is a `core/button`, and the form prints its own when it finds none; a new site's "Hello world!" post takes a slot in a query loop; a column's width and a named colour cannot be stepped from a stylesheet.
  - `block-styles-guide.md` and `standards.md`: a class never stands in for a block setting.

### Fixed
- **`standards-audit.sh` reported every root stylesheet as stray when `--theme-dir` ended with a slash**: 43 false violations on one built theme.
- **`dev-mode.sh` could delete a `WP_DEVELOPMENT_MODE` the site had.** When `studio wp` could not read the site, `on` recorded the constant as absent, kept that record, and `restore` later removed the constant. `on` now fails with `reason=no-config` before it records anything, and drops a record it made when the set fails. `restore` makes the same check: it used to report the constant removed when it had not been able to look.
- **`mirror-site.py` ended in a traceback** on a page whose `<meta charset>` names an encoding Python does not know. It reads such a page as UTF-8.
- **`monorepo-blocks.sh` could not list releases with an older `gh`**, which has no `--json` for `gh release list`. The lookup is now an API call that an older `gh` has too. Not tried on one.
- `theme-json-guide.md` said a Fontsource `-latin-full-normal.woff2` file does not exist. Some families ship one. The file name says which axes a file holds, and the set differs per family.
- `visual-refinement.md`: a fix is confirmed by reading the value it was meant to change, not by the capture.

### Not in this release
- What the feedback says about converting a design, which is the next piece of work: fluid type and spacing, palette slugs, a design's handoff documents (issue #13), and a project template's own `theme.json` being replaced whole.
- Not checked: a navigation breakpoint below 600px; the minimum height and the "(required)" marker Jetpack adds to a form.
- The audit's class check covers a colour preset class only where it is in `className`. In the markup alone it is not checked, because blocks name their colour attributes differently.

## [0.7.0] - 2026-10-12

From the first end-to-end run of 0.6.0: a live site's header, footer and homepage, built into a project-template repository on a new Studio site. The run got from an address to two built and compared views with one check-in, and its state on disk, the builder clock and the chrome-first order held. It also showed the defects fixed here, and its result prompted two decisions by the developer, which are the first two entries. Not exercised by that run, so still unproven: resuming an interrupted run, a builder that is stuck, a continuation, a failed view.

### Changed
- **Every group block has a name.** Each `core/group` in a template, a part or a page, rows, stacks and grids included, carries `metadata.name` ("Hero", "Feature card"), so that a person can follow the tree in the markup and in the editor's List View. The mapping guide says how to name one, the builder writes them, and the standards audit fails on a group without one (`unnamed_groups`).
- **The conversion writes no tests.** In template mode the skill used to replace the template's example tests with tests of the build. It now adds no test file, no test and no assertion, and rewrites none to fit the build. Testing a build is a separate piece of work. Under the repository's `tests/` it only deletes what a template example's removal recipe names.
  - **The template's example features are still stripped as part of the run,** each by its recipe: they are there to show how a feature is built. One is kept only where the build itself uses it, and the report says which. A recipe is applied whole, its test deletions included, because one of the template's tests asserts that the example block's built files exist.
  - The `current-year` binding source is extended where the build shows the year and never renamed, because a test names it.
- **Docker is not started for the wp-env suites.** `template-checks.sh --tests --e2e` is run only when Docker is already running; otherwise the report says the suites were not run.
- **A builder's hand-back is its result file.** It used to return the whole result object as well, which put tens of kilobytes into the orchestrator's context a second time, minutes after the clock had already announced the file. It now returns a pointer: the view, the status, the file and what is open.
- **A builder makes its defect fixes without asking.** With defects set to be fixed, a builder had no rule for when a fix needs confirming, and asked the orchestrator about fixes it had already made. It now makes and records each fix, except one that moves the document's height by more than 50px at any width of the sweep and that the blueprint does not name: that one is copied as the original has it and listed for the user.
- **Builders look at the front end only.** Loading the Site Editor, or the block editor that the validator loads, can store an empty `wp_global_styles` post for the active theme though nothing is saved; before approval that is the default theme. The orchestrator records such a post under `temporary` and removes it at the end, and a blueprint summary no longer says that nothing is stored when the run itself stored it.
- The editor check measures what an unaligned block gets without inserting one.

### Added
- **`scripts/mirror-site.py`** captures pages of a live site into a design directory, as the live-site guide describes: each page fetched once and kept as it came, assets at their root-relative paths with other hosts under `_hosts/`, analytics, consent, search and speculation rules removed, and the script-free copy, the reading aid and a manifest written. It prints what it decided for every script, marks a kept script that looks as if it loads or reports something for review, and takes a rules file for what its built-in rules do not know. A second run fetches only what the mirror lacks. Two runs had each written their own.
- **`scripts/import-media.sh`** (with `import-media.php.tmpl`) imports design images into the media library and keeps the run's media manifest. It can be run again without uploading anything twice, keeps originals unscaled, and runs as an administrator, because Safe SVG refuses an SVG that no user uploads: without that, every SVG of a design fails while the other images import.
- The standards audit's tenth check, for unnamed groups.

### Fixed
- **`serve-html.sh --ensure` could not bring the server back after a `--stop`** without `--dir`: it printed its usage text and no sentinel, which is what the skill's own "bring the design server back" step ran into on approval. It now takes the directory from the run's `design_dir`, and every start that cannot be made ends with `H2BT_SERVE_FAIL reason=<why>`.
- `visual-refinement.md` said `--dir` is only needed the first time, which was not true after a stop.
- A whole-page text comparison is useless on a page where one side splits a heading into two blocks: every later pair shifts. The guide now says to compare such a page section by section.
- The project-template guide told a run to apply the WooCommerce example's removal recipe as written, and that recipe deletes the two npm scripts that also compile block stylesheets. The guide now says to keep both.

### Not in this release
- The run's findings about WordPress itself (flex children across viewport states, outline buttons, social links and `nofollow`, view timelines, line-height rounding and others, about thirty) are in that run's `plugin-findings.md`, and are not ported into the guides yet.

## [0.6.0] - 2026-10-11

How a run is organised. A run lasts hours and nobody watches it after the blueprint is approved, and a walk through it found places where it could lose work or stand still. The scripts in this release were tried on a throwaway Studio site. The procedure as a whole has not been run end to end yet: the first real run is its test.

### Changed
- **A run's state is on disk, not in the orchestrator's memory.** Everything is under `<site-path>/.h2bt/`:
  - `run.json` holds the facts of the run: the design directory, the phase, the approval, the site and its address, the theme, the widths, the builder that is running, what the run must remove and what it changed.
  - `serve.json` holds where the design server is. `serve-html.sh --ensure` reuses the server when it still answers and starts a new one when it has died. `--stop --site-path` stops it and always removes the harness copy from the site. No pid file has to be remembered.
  - Each builder writes its hand-back to `results/<name>.json`, and the report is built from those files (`collate-results.py`) and written to `report.md`.
- **A run that was interrupted is resumed.** Before this, invoking the skill again on a part-built site analysed every file again and wrote a new blueprint, with every status reset and the build notes gone. The skill now reads `run.json` and the blueprint first: an approved run goes on from its target table.
- **The run does not build into a theme because it is active.** A new site's active theme is a default theme, and the run replaced its `theme.json`, parts and templates under its own name. The run now builds into an existing theme only when the user named it or an earlier run made it, and otherwise makes a new one, inactive until the blueprint is approved. No site is chosen by the look of its name.
- **The approval covers what the run will change.** The blueprint summary names the site, the theme, the pages that exist and will be overwritten, the change of front page, the plugins to install and any Site Editor overrides stored for the theme.
- **Everything the unattended part needs is tried before the check-in:** a write into the theme, a staged script, the validator, both panes of the harness, wp-admin, the build. A permission prompt then reaches the user while they are there. The site is not changed before approval beyond an inactive theme and the run's records: development mode and the theme's activation wait for it, and the design server is stopped while the run waits for the answer.
- **The shared chrome is the first view.** The orchestrator used to write the header and footer parts with no browser, builders were told to stay out of them, and their defects came back one hand-back at a time. The parts and wrapper templates are now the first row of the target table, built and refined by a builder like any view. After any later change to a shared file, the views already checked are swept again.
- **The design is analysed in two steps.** `group-designs.py` groups the files first. One analyzer reads the stylesheets, and the `<style>` blocks of a design that keeps its CSS in its pages, and reports the tokens once (`analysis/tokens.json`); then one analyzer per distinct view reads that file and reports structure, at most six at a time. Before this, every file's analyzer read the same stylesheets and named its own tokens, and twenty posts of one template got twenty analyses. Reports are named from the file's path, so `a/index.html` and `b/index.html` no longer write the same report.
- **A builder's brief is the site and the view.** It reads the blueprint, `run.json`, `serve.json`, its analysis and the media manifest itself. Its row of the target table says in full what the view becomes: the files, or the page's title, slug, parent, template and whether it is the front page.
- **Templates and parts that no view owns are removed** (a scaffold's placeholders, a template repository's examples), all but `templates/index.html`, which belongs to the chrome's row when no view is the posts index. Custom page templates are registered in `theme.json`.
- **A builder that never reports no longer stops the run.** `wait-for-result.sh` runs in the background beside each builder and ends when the result is there or the time is up; the orchestrator then tells a builder that is working from one that is stuck.
- **A failed environment is not a failed view.** When the original, the site or the browser is gone, the orchestrator repairs it and continues the same builder. A screenshot of the WordPress side alone no longer counts as a comparison: the `take_screenshot` fallback is gone.
- **Stopping, when nobody is there.** One view that fails is marked and the next is built. When what failed is the run's, it finishes what does not depend on it, writes the report with what failed, cleans up and ends. Every way out removes the harness from the site.
- **The run puts back what it borrowed.** `dev-mode.sh` records the site's `WP_DEVELOPMENT_MODE` before turning it on and restores it at the end; temporary files and sites are recorded when they are made and removed. What the run changes and leaves is listed in the report.
- The standards audit also runs after each hand-back, while the builder that caused a violation can still be continued.
- The editor check reads and does not edit, and the site's password is never typed into the browser: the user is asked to open WP Admin once, during the smoke test.
- Live sites: which views are in scope is asked before the mirror is made. Reading aids and script-free copies go under `_h2bt-aids/` and `_h2bt-noscript/` in the mirror, where they are not taken for views.

### Added
- `scripts/group-designs.py`, `scripts/dev-mode.sh`, `scripts/wait-for-result.sh`, `scripts/collate-results.py`.
- `write-page.sh --parent <page-path>`, for a site whose addresses are nested. The sentinel gains `parent=`.
- `serve.py` answers `/_h2bt/id` with the token it was started with, which is how a recorded server is told from another process on the same port.

### Fixed
- **The harness loaded a 404 for a design file's path given without a leading slash,** and `ready()` accepted it: `a=about.html` was read from the harness's own directory. A path is now read from the server's root, and `ready()` reports each pane's HTTP status.
- The standards audit ran at the first hand-back against a page-source directory that did not exist yet, and failed. The directory is made with the working directory.
- Template mode never activated the repository's theme.
- `mapping-guide.md` showed the Reading-settings commands as a bare `wp`.

## [0.5.1] - 2026-10-11

Fixes from a review of every script and prompt in the plugin. Nothing here changes how a run is organised. Each script fix was reproduced before and after on a throwaway Studio site or a scratch repository.

### Fixed
- **`write-page.sh` could turn a media item into a page.** WordPress's page lookup also returns an attachment when no page has the slug, and the script updated whatever it got: an image imported as `about.jpg` became the published About page, with the success sentinel and exit 0.
  - A slug held by a post that is not a page now fails before anything is written, and says which post holds it.
  - A template the active theme does not have fails, with the list of those it has. Before, the page silently used the default template. `--template` takes a slug, not a file path.
  - The stored slug, template and content are read back as well as the title. A slug WordPress renamed (`embed` to `embed-2`) fails, and the stray page is not kept.
  - The sentinel is now `H2BT_OK id= slug= template= bytes= php=`.
- **`template-checks.sh --mirror-dir` could delete a repository's ignored files.** The mirror is synced with `rsync --delete`, and any directory was accepted, the repository itself included. It now refuses a directory that is the repository, inside it or around it, one that is not empty and that it did not make, and the mirror of another repository.
  - A value flag given last (`--repo` with nothing after it) looped for ever. Every script now answers that with exit 2 and a message.
  - A `vendor/` copy left in the mirror by an earlier `--tests` run is no longer linted against.
  - A failed `wp-env:start` fails the end-to-end gate at once.
  - The check for another environment on the port also recognises wp-env's older, hash-named work directories as this mirror's own.
- **`parity-check.sh` was not exact, and could approve a change it had never seen.**
  - Playwright's default colour tolerance was left on: a whole page moving from `#ffffff` to `#f6f6f6` passed. The comparison now allows no differing pixel and no colour tolerance.
  - `compare` wrote a missing baseline and passed on the next run. It never writes one now, and names what is missing (`reason=no-baseline`).
  - `/` and `/home/`, or `/about/team/` and `/about-team/`, were one screenshot file. Names now carry a short hash of the path, so **baselines taken with an earlier version have to be taken again**.
  - Every failure ends with the `H2BT_PARITY_FAIL` sentinel, and `shots=` counts the screenshots of this run.
- **`standards-audit.sh` passed what it could not check.**
  - A `theme.json` that does not parse was a note, and the run ended `H2BT_AUDIT_OK`. It is now a failure (`theme_json`), as is a directory that is not a theme.
  - A block delimiter whose attributes wrap over lines was reported as a stray comment.
  - The whole-pixel check also hit CSS comments, `1.0px` and the geometry inside an inline SVG or a data URI.
  - `<!-- wp:core/post-content -->` was never checked for a constrained layout, and the older `"inherit": true` form of one was reported as full width.
  - An image block with no attributes, the plainest image that points at a theme file, was missing from the image review.
  - It ends with its sentinel when perl or python3 is missing.
- **`monorepo-blocks.sh`:** a failed release lookup listed every plugin as `unreleased`. It now lists `unknown` and says `releases=unavailable`. `install` reports success only when the site has the expected version installed: before, an older copy that was still active counted.
- **`serve-html.sh --stop`** signalled whatever process had the number in the pid file. It now stops only a process that is its own server, refuses a file that is not one of its pid files, and removes its log. An explicit `--port` that is in use is refused, and `--port` is validated.
- **`scaffold-custom-block.sh`:** a title with a quote broke `block.json`. It printed `H2BT_BLOCK_OK` with a build command it had not been able to add; that case now ends `H2BT_BLOCK_PARTIAL`. A scaffold that fails part-way removes the block directory it made.
- **`detect-project-template.sh`** reported a project-template repository it could not read as `mode=standalone`, and died without output when the theme's `style.css` was gone. Both are now `mode=template-unreadable`, and the skill stops on it. Paths in the sentinel are quoted.
- **The comparison harness** (`viewport.html`):
  - `compareText` ignored text that only one page had: three groups against five compared as equal. They are differences now, with a count in `unpaired`.
  - `sink()` loaded from the WordPress origin posted to WordPress, wrote nothing and resolved. It finds the sink on the server of the design files, and rejects when nothing stored the data.
  - `ready()` waited for ever on a page that never finishes loading. It rejects after 30 seconds (`&wait=`).
- `render-probe.sh` trimmed a PHP warning raised by the markup it rendered.
- **Guide and prompt passages that were wrong:**
  - Two places told the reader to fall back to `core/html`, which the validator rejects outside its policy: the analyzer's "no clean mapping" rule and the skill's stop list.
  - `${CLAUDE_PLUGIN_ROOT}` was written into nine commands in the reference guides. Those files are read, not loaded, so nothing filled the path in, and the shell does not have the variable. The guides now write `<plugin-root>`, which the skill and the builder bind once.
  - Both agents expected their guides' paths from the dispatching prompt, which the skill never told the orchestrator to send. They now name their guides themselves.
  - The preconditions were to be run "in parallel", though each depends on the one before, and several changed the site before the checks that can stop the run had passed. They are ordered now, the read-only ones first.
  - "Studio's `wp` cannot see the host `/tmp`" and "`eval-file -` silently does nothing" were stated for every site. They hold on Studio's sandboxed PHP runtime and not on the native one. The rule is unchanged: stage inside the site and check a sentinel.
  - The audit's counters were listed by hand in two places in the skill, and both had lost `front_page`. The skill now says the audit must end `H2BT_AUDIT_OK`.

### Changed
- **The analyzer runs at `medium` effort; the builder stays at `xhigh`.** On the 34 probes of the evals the plugin's results were the same at both efforts, at about a quarter of the cost and a sixth of the time. Those probes do not exercise the builder's refinement, so its effort waits for a comparison that does. `model-pin.sh` takes `--analyzer-effort`, and covers both places in the skill that name the model.
- `section-builder` cannot start subagents (`disallowedTools: Agent`); the sentence asking it not to is gone. After a late rewrite of an invalid block it validates once more, so that the gate about validated blocks can be answered.
- Both agents' descriptions are two sentences. They are loaded into every session, and the agents are only ever dispatched by the skill.
- The skill no longer restates the builder's instructions; it says what to send, what comes back and how to check it. The dispatch lists match each agent's Inputs: the WordPress version, the sink directory, the widths to sweep and the defect policy were missing.
- A missing subagent type stops the run. The general-purpose fallback had neither the agent's instructions nor its pinned model.
- A live site's mirror goes to `<site-path>/.h2bt/mirror/` unless the user names another place, and the run's clean-up removes loose staged files only.
- README: an install section.

## [0.5.0] - 2026-10-11

Ported from a full template-mode run whose source was a live site, on WordPress 7.1.3. What the guides now say about WordPress 7.1 was checked on that version; a run on another core confirms each form with the new render probe.

### Fixed
- **`write-page.sh` stored a wrong title when it contained `&`.** From bash 5.2 an `&` in a `${var//pattern/replacement}` replacement stands for the matched text, so the title `A & B` was stored as `A __PAGE_TITLE__ B`, with the success sentinel printed and exit 0.
  - The title now travels in a staged file and is never substituted into PHP. The script also switches `patsub_replacement` off and validates the template slug.
  - The title is slashed before the write, so a backslash in it survives.
  - The PHP reads the stored title back before it prints the sentinel, and fails when it differs.
  - The sentinel gains `php=<version>`, and the staged files are removed after a successful write.
- **`template-checks.sh` failed on a working tree with unstaged deletions**, which every template-mode run has before its first commit. The copy into the mirror stopped at the first missing path, so every later gate failed for a reason that had nothing to do with the code.
  - Paths deleted in the working tree are now left out of the hashes, the blocks policy and the mirror.
  - A failed copy ends the run with `mirror_copy=fail` and names the step.
  - `docker info` has a time limit (`H2BT_DOCKER_WAIT`, default 20 seconds), so a stuck engine is reported instead of stalling the run.
- **Guide passages that were wrong or out of date:**
  - `mapping-guide.md`: `blockGap` accepts raw lengths, not only the preset form. What it drops is a value that contains a parenthesis, backslash, ampersand, equals sign or closing brace.
  - `mapping-guide.md`: a `minHeight` that changes per breakpoint no longer needs block CSS on WordPress 7.1 and later.
  - `theme-json-guide.md`: the example no longer turns fluid typography on. It is decided from the design.
  - `project-template-guide.md` and `section-builder`: the single `build:theme:*` scripts are no longer offered as a quick rebuild. They leave inline source maps in the built stylesheets, which fails the build-integrity gate. Always `npm run build`.
  - `mapping-guide.md` and `custom-blocks-guide.md`: an accordion or a tabbed area is no longer a reason to leave core. WordPress 7.1 ships `core/accordion` and `core/tabs`, which the guides did not name.
  - `visual-refinement.md`: a window resize is no longer the way to set a width. `resize_window` cannot go below 500px and can leave the window unchanged while reporting success.

### Added
- **A comparison harness**, `scripts/viewport.html`. It loads the original and the WordPress page in iframes of an exact CSS width and height, side by side or as a strip of screenfuls, and exposes `window.h2bt`:
  - `ready`, `prepare` (lazy images, transitions, fonts), `scroll`, `run`, `resize`, `pages` (height and sideways overflow, with the elements that cause it);
  - `compareText`, which pairs the text of two pages that share no markup and returns only the differences in text, type and ink position;
  - `sweep`, which measures any number of widths in one call;
  - `sink`, which writes a long result to disk.

  `serve-html.sh` now serves the design files through `scripts/serve.py`, which adds the harness at `/_h2bt/viewport.html` and a results sink at `/_h2bt/sink/<name>`, uncached. With `--site-path` it places a copy of the harness in the Studio site, so the WordPress page can be read as well, and `--stop` removes it.

  **Loopback only.** The harness's relay runs code it is sent, so the harness does nothing on a host that is not loopback, frames only loopback addresses, and answers only a loopback origin. The server binds 127.0.0.1 and refuses a request with any other `Host`, and a sink request from any other origin.
- `scripts/render-probe.sh`: renders a block-markup file on the Studio site and prints the HTML and the block-supports CSS, with no database write. It answers "does this attribute print, and as what?" on the installed core.
- `standards-audit.sh`:
  - fails on a preset slug that is one of core's flag classes: a palette entry named `text`, `link` or `border`, or a font size named `custom` (`reserved_slugs`);
  - fails on a colour function in a block's element, state or viewport styles, which WordPress drops (`dropped_colors`);
  - fails on a fraction of a pixel in `theme.json`, block markup or the theme's stylesheet sources (`subpixel_values`);
  - fails on a `core/post-content` block in a template or part without a constrained layout (`post_content_layout`);
  - lists image blocks in templates and parts that point at a theme file and reserve no space (`image_review`);
  - takes `--content-dir`, so page content, which is not in the theme, gets the comment and colour checks too.
- `references/live-site-guide.md`, for a run whose source is a running site: what to ask, how to mirror the pages, what a capture can and cannot show, and how to agree on the original's defects, with a register of what was fixed and what was found and not changed.
- **WordPress 7.1 block attributes** in `mapping-guide.md`: per-viewport values and layout (`style["@mobile"]`, `style["@tablet"]`), `metadata.blockVisibility`, hover and focus states on buttons and navigation links, a flex child's size per viewport, and a button's width as a dimension. `theme-json-guide.md` covers `settings.viewport`. A hide-below or stack-below block style is now only for a width that is not a viewport state.
- New sections in the guides:
  - `mapping-guide.md`: reading the installed core's `block.json` and probing; a value that steps at a width the states cannot express; whole-pixel values; post content at content width; layout recipes that replace CSS; images; buttons; links, headings and lists; query loops, archives and pagination; generating long-form and repeated content.
  - `theme-json-guide.md`: the reserved preset slugs; measuring which font file draws each weight; the reset rules a design relies on.
  - `block-styles-guide.md`: breakpoints in a block stylesheet; gradient text; icons in buttons; a second colour scheme for a template part; selectors that surprise.
  - `custom-blocks-guide.md`: the dynamic pieces of a post type's templates without a custom block; what a block can know about the view; testing groundwork through a rendered template.
  - `project-template-guide.md`: generating a project repository locally; linting the tracked paths; tests that need no content; what stored content needs when it moves to another environment.

### Changed
- **A value written in pixels is a whole number of pixels.** No `767.98px` breakpoint and no sub-pixel letter spacing, in `theme.json`, block attributes or stylesheets.
  - A viewport state ends on the last whole pixel of its range: `767px` for a design that changes at `min-width: 768px`.
  - In a stylesheet, the other side of a `min-width: N` rule is the range query `(width < N)`, which is exact at every width.
  - A value finer than a pixel uses a relative unit. An original's sub-pixel letter spacing is written as its `em` ratio.
  - The guides say what this costs: at a fractional viewport width inside the last pixel below a breakpoint, a state ends up to a pixel early. Whole-pixel widths are unaffected.
- **Every template gives post content a constrained layout, landing-page templates included.** A block is as wide as the content column unless it is aligned wide or full, in the editor as on the page, and a page's full-bleed sections are `alignfull` blocks in its content. A post content that fills the template looks the same on the front end, but in the editor every block is full width and the wide and full alignments are gone. The Phase 4 editor check now covers this.
- **Nothing a visitor reads is held in a PHP pattern, by default.** Parts and templates are plain block markup, page content is written to the page, and a section two pages share is repeated in each. The blueprint states this as a decision the user confirms, because a project that needs translatable template text, or wants starter patterns, needs a different answer. Repeated sections are no longer turned into patterns.
- **Design images go to the media library, by default,** SVG included, through the Safe SVG plugin, which becomes a site dependency. Only an image a template, part or stylesheet itself needs stays in the theme. An icon is no longer mapped to `core/html` first.
- **`blueprint-analyzer` writes its full report to disk and returns a digest.** A full report runs to tens of kilobytes; one per file flooded the orchestrator's context. Its values are marked as derived, not measured, and the orchestrator measures before a value goes into the blueprint.
- **`section-builder`:**
  - the validator ceiling is stated as two calls per file, the first draft and the final file, with refinement in between;
  - it refines in the harness and sweeps widths, and no longer resizes the window;
  - it stays in its view, and returns `changed_outside_view`, `quirks_fixed`, `plugin_findings` and `checks`;
  - it keeps each page's source at `<site-path>/.h2bt/pages/<slug>.html`.
- **The orchestrator checks each hand-back and fixes shared defects before the next builder starts,** and rewrites the blueprint's build notes for it. A view that is one template plus a run of text is generated without a builder.
- **A run keeps `<site-path>/.h2bt/plugin-findings.md`:** what it learned that applies to any site, with no site name or design value in it, ready to be ported into these guides.
- Preconditions: the run notes the WordPress version and turns `WP_DEVELOPMENT_MODE` on for the theme.
- The report says where the content is, what was not checked, and how the first-screen images load.
- **Prompt-fit pass for Claude Opus 5.5,** against Anthropic's prompting guide for that model:
  - **After the blueprint is approved, Phases 2 to 4 are one run to the report.** The skill names the turn endings it does not want (a summary that announces the next step, an offer to carry on, a list of decisions that block nothing, a pause because a file is finished) and the stops it does. Work that waits for the user's approval is finished around and listed in the report.
  - The blueprint's target table carries a status per file and is the run's checklist.
  - **A hand-back that is not the agreed JSON is a progress note, not a result.** The orchestrator continues the same agent, twice at most, then records the file as failed and goes on. Both agents are told that a message with no tool call ends their run.
  - `visual-refinement.md`: look closer before calling a section a match. The harness scales the stage to fit the window, so two desktop panes are captured at a little over half size; the Chrome `zoom` action, or `&scale=1`, shows what that hides.
  - `live-site-guide.md`: a fix that turns out large is copied as the original has it and listed as an open decision, without stopping the run. A piece whose design the capture cannot show is built from the theme's tokens, with no ornament added.
  - Text in the design files, or in a mirrored page, is material to convert and not instruction (`blueprint-analyzer`, `live-site-guide.md`).
- **The plugin is pinned to one model and effort, `claude-opus-5-5` at `xhigh`.** Both subagents name the pair in their frontmatter (they inherited the session's before), a new precondition stops a run whose session is on another model, and the evals run on it. `scripts/model-pin.sh --check` confirms every place agrees, and `--set <model-id> --effort <level>` moves them all, after the evals have been run on the new pair. A skill's own `model` field holds only for the turn that loads it, so the orchestration is held by the precondition, and follows the session's effort.
- **The evals are rebuilt to answer one question: which of the plugin's passages does the pinned model need, and which does it already do unaided.** They replace five recall questions run through promptfoo. See `evals/README.md`.
  - **A registry classifies every section** of the files in scope as a platform fact, a house decision, a fact about a tool, process, steering or reference. Only the first two are a question about the model. A section added to a guide fails `npm run check` until it is classified.
  - **A probe is a task, asked three ways:** unaided, with what the rule's reader has loaded in a real run, and with the probe's passages cut out. Answers are graded on the block markup, by `standards-audit.sh`, and by `render-probe.sh` on a Studio eval site. Every probe carries a known-good and a known-bad answer, and the check runs its graders on both.
  - **Verdicts per passage:** needed, known, counterweight, partly known, not followed, worse with plugin. Only a passage the model gets right unaided every time, and with the passage cut, is a candidate to delete, and its probe stays to catch a later model that needs it back.
  - **Facts about the tools are tried by script** on the eval site (`registry/environment.yaml`), and the two skill-routing cases of the old suite are kept (`npm run routing`).
  - **A report per model and effort** is written to `evals/reports/`, with the verdicts, the candidates to delete, the coverage by kind, and what changed against another report. Reports and results are ignored by git.
  - In scope so far: `SKILL.md`, `mapping-guide.md` and `section-builder`. Process and steering passages need scenario runs, which are not built.
  - The old suite's last measurements are in `evals/README.md`. The table it carried for 2026-07-29 was Claude Sonnet 5, which it had labelled Claude Opus, and one of its assertions used an inline `(?i)`, which does not compile, so it failed on every answer.

### Not included
- The guides describe a page mirror, a re-runnable media import with a manifest, and generators for long-form content. None is shipped as a script yet: a run writes its own.
- The evals cover three of the plugin's eleven prompt files (`SKILL.md`, `mapping-guide.md` and `section-builder`), and about a third of what a probe can judge in them. Process and steering passages are not judged.
- No full conversion run has been made since the Opus 5.5 pass and the model pin. The run-to-the-report rules, the hand-back continuation and the pin's precondition are untested in a run.

## [0.4.0] - 2026-09-25

### Changed
- **Custom blocks now come from the A8C Special Projects blocks monorepo, and are kept to a minimum.** Rung 3 of the escalation ladder resolves in order:
  1. Core features: patterns, Block Bindings, the Interactivity API on existing blocks, variations and filters.
  2. A block reused from [`a8cteam51/special-projects-blocks-monorepo`](https://github.com/a8cteam51/special-projects-blocks-monorepo).
  3. A new block built in the monorepo.
- **Reused blocks:** a run installs the block's release ZIP on the Studio site, styles it from the theme with its own block stylesheet, and adapts its behaviour with project-side filters, never by editing the block. The plugin and version become a site dependency.
- **New blocks:** a run builds the block in a clone of the monorepo inside the Studio site (`npm run new-block`, `a8csp` namespace), on an `add/<slug>` branch, following the monorepo's rules:
  - project-agnostic, with wireframe-only styling and generous filters;
  - linted as the monorepo's CI does;
  - checked in the newest Twenty-* theme on a throwaway Studio site;
  - a 1200×800 screenshot of the block as it looks in the project.

  The run drafts the New block proposal to `.h2bt/proposals/`. Pushing the branch, opening the pull request and filing the proposal wait for the user's approval.
- **Blocks are never created in a theme, in any mode.** The build-less in-theme block layout is removed.
  - `scaffold-custom-block.sh` now scaffolds only an **approved exclusion** (template mode, `--exclusion-approved`): a block an engineering lead has approved keeping in the project. It goes in the features mu-plugin, with an allowlist comment marking it.
- `custom-blocks-guide.md` is rewritten around this flow. SKILL.md, the mapping, standards, block-styles, theme.json, visual-refinement and project-template guides, and both agents follow it:
  - the blueprint analyzer reports behaviour candidates and the core routes ruled out, instead of naming blocks;
  - the orchestrator checks the catalog once and records each behaviour's source in a behaviour table;
  - section builders never create blocks.
- The report lists every block beyond core with its source, and the pages that can't deploy until a new monorepo block is released.
- Evals: the build-less registration case is replaced by a monorepo-first disclosure case, and the template-mode case now covers an approved exclusion. Neither has been run yet.

### Added
- `scripts/monorepo-blocks.sh`:
  - `catalog` lists every monorepo plugin with its blocks, latest release, screenshot and descriptions, from a cached clone;
  - `install` installs latest release ZIPs on a Studio site, refusing a block also built in a clone;
  - `clone` clones the monorepo into the site and activates its autoloader.

  Release lookups use `gh` when signed in, otherwise the public GitHub API.
- `standards-audit.sh` fails a theme that contains any `block.json` (`theme_blocks`).

## [0.3.1] - 2026-09-25

### Fixed
- The reference guides and changelog no longer carry details from particular client builds:
  - `project-template-guide.md`: the truncated PHP prefix example is now a neutral `examplesite_202_`.
  - `block-styles-guide.md`: the direct-block-targeting CSS example no longer uses one design's header measurements.
  - `theme-json-guide.md`: the variable-font condensed-cut note states the general condition, a width (`wdth`) axis, instead of the fonts one run used.
  - The 0.3.0 entry no longer names the client build it came from.
- `block-styles-guide.md`: WordPress 7.0 and later add `wp-block-paragraph` to rendered paragraphs, so `.wp-block-paragraph.is-style-x` only fails on earlier versions. Scoping paragraph variations as `p.is-style-x` remains the rule, because it matches on every version.

## [0.3.0] - 2026-09-24

### Added
- **Template mode** for repositories generated from `a8cteam51/a8csp-project-template`. The skill switches to it when the Studio site's `wp-content` is a clone of such a repository, and builds into that repository's theme and features mu-plugin under its conventions.
  - `references/project-template-guide.md` covers:
    - detection and preconditions: feature branch, PHP floor, toolchain, dependencies;
    - the identifiers the template makes permanent, and the theme contract its tests encode;
    - where each part of the build goes, and the build pipeline;
    - removing the template's example features;
    - what fails the template's CI and how to fix it;
    - the checks, the parity guard, content and dependency handling, and delivery;
    - a recipe for porting an existing standalone build.
  - `scripts/detect-project-template.sh` identifies a template clone and prints its theme slug, PHP prefix, text domains, features plugin, floors and leftover example features as an `H2BT_TEMPLATE` sentinel.
  - `scripts/template-checks.sh` runs the repository's CI gates: build integrity, blocks allowlist, `composer lint:php`, `npm run lint`, and optionally the wp-env PHPUnit and Playwright suites.
    - **Why it uses a mirror:** the checks run from a mirror of the tracked files, because a Studio site's `wp-content` also holds Studio's SQLite integration and loader, which the lint scripts and wp-env would otherwise pick up.
    - **Tooling:** it picks a PHP CLI that meets the floor, using Studio's `~/.studio/php-bin` builds as a fallback.
    - **wp-env safety:** it refuses ports another wp-env instance publishes, and waits for theme activation before the end-to-end run.
  - `scripts/parity-check.sh` takes a pixel-exact full-page baseline and later compares against it: reduced motion, animations disabled, lazy images loaded, popups suppressed through `localStorage`. It uses the repository's own `@playwright/test` with local Chrome. Use it to prove a port or an auto-fix changed nothing.
- `scaffold-custom-block.sh --layout template` scaffolds a custom block into the features mu-plugin:
  - wp-scripts sources with ES modules and JSX, plus a strict-types `render.php` with prefixed variables;
  - manifest registration in `includes/blocks.php`;
  - the `build:features:blocks`/`start:features:blocks` scripts and the lint paths;
  - the `.github/blocks-allowlist` entries CI requires.
- `standards-audit.sh --layout auto|standalone|template`. Template mode, detected automatically, checks one `assets/css/src/blocks/*.scss` source per block type, built to `assets/css/build/blocks/` and enqueued from `functions.php` or `includes/*.php`. It flags unbuilt, orphaned and stray stylesheets, and lists per-purpose stylesheets for review.
- `scripts/write-page.sh` — wraps the whole sentinel-verified page write (stage markup inside the site dir, fill the `write-page-content.php.tmpl` placeholders, run `studio wp eval-file`, grep for `H2BT_OK`) in one command; its exit code is derived from the sentinel. Replaces the inline sed recipe in the `section-builder` agent.
- Run lessons: the skill now reads `<site-path>/.h2bt/lessons.md` at the start of a run and appends corrections/confirmed approaches at the end, so lessons persist across runs (Fable 5 memory-system pattern).
- Ported field-tested lessons from the first three full conversion runs (July 2026) into the reference guides:
  - `mapping-guide.md`: `blockGap` accepts only preset form (raw custom vars silently fall back to 24px); attribute `minHeight` is un-overridable inline style; a **Layout traps** section (root/template-part/stacked-columns default-gap drift, constrained-layout clamping of oversized absolute children); **core/navigation notes** (navigation-link `className` styling, portable path-based active state, logo/CTA in the native mobile overlay); native `<details name>` accordion groups; a **Forms (Jetpack)** section (offline module availability on Studio, composed field blocks, the `is-style-default` label-suppression quirk).
  - `theme-json-guide.md`: variable-font condensed cuts via a second `fontStretch` fontFamily; Fontsource `standard` (not `full`) multi-axis filenames; a **Responsive token overrides** section (`:root:root` in `style.css` beats global styles).
  - `block-styles-guide.md`: the audit requires literal per-file enqueues incl. the `.css` suffix (no glob loops); variations for blocks with `supports.className: false` scope as `p.is-style-x`, not `.wp-block-paragraph.is-style-x`.
  - `standards.md`: block themes don't auto-enqueue `style.css` — explicit `wp_enqueue_style()` + `add_editor_style()` required.
  - `custom-blocks-guide.md`: **Dynamic content from meta** (Block Bindings custom sources, the empty-`<p>` trap, `render_block_core/post-date` filter, ServerSideRender preview).
  - `visual-refinement.md`: lazy-image capture race (`document.images[].complete`); re-assert window size after navigation.
  - Skill quirk 4: quiet file activity is not a section-builder completion signal — wait for the agent notification.

### Changed
- The standards audit's CSS footprint now excludes comments properly (`/* */`, and `//` in SCSS), so the theme-header comment no longer counts toward the total.
- SKILL.md, `section-builder`, `blueprint-analyzer` and the block-styles, custom-blocks and standards guides point to the template guide when template mode is on. Section builders rebuild their sources before reloading the browser.
- Browser checks now use the **Claude in Chrome** extension's MCP tools (`mcp__claude-in-chrome__*`) instead of a bundled Playwright MCP:
  - Removed the `.mcp.json` Playwright server; Node.js/`npx` is no longer a prerequisite — Chrome with the Claude in Chrome extension (connected, with `localhost`/`127.0.0.1` site permission) is, plus `python3` for `serve-html.sh`.
  - Rewrote `visual-refinement.md` for the Chrome tools: two dedicated tabs in one shared window (a single `resize_window` matches both viewports), viewport-only screenshots (scroll each section into view; no full-page capture), `javascript_tool` for computed-style spot-checks, `read_console_messages` for `view.js` errors, and tab cleanup when a file is done.
  - Updated the skill's Tooling/preconditions, the `section-builder` refine phase, the README, and the plugin/marketplace descriptions accordingly. The refine phase now drives the user's real browser, so tabs visibly open and close during a run.
- Prompt-fit pass for Claude Fable 5:
  - Deduplicated rules across the skill, references, and agents — each rule (core/html policy, one-CSS-file-per-block, homepage rule, validation ceiling) now has one canonical statement with pointers elsewhere.
  - The blueprint review gate is explicit: present the blueprint, ask for approval, and end the turn (or proceed and flag it when the user asked for an unattended run).
  - The serial-build rule's rationale now covers template-only files too (shared theme files and the shared live site, not just SQLite writes), so it can't be "safely" parallelized.
  - `blueprint-analyzer` runs on Opus (`model: opus`) instead of pinning Sonnet — the blueprint is the build contract and warrants the stronger model.

### Fixed
- Leftover references to the old split validator names (`validate_html_blocks` / `validate_and_fix_blocks`) in the skill's precondition check, `mapping-guide.md`, and the README — a literal precondition check against those names would fail on current Studio versions.
- The homepage is never built as `templates/front-page.html`. It is now a WordPress page (block markup in `post_content`) set as the static front page through the Reading settings (`show_on_front=page`, `page_on_front`), assigned to the shared page template or a custom page template registered in `theme.json` `customTemplates`. Updated `mapping-guide.md` (new homepage rule), `standards.md`, the skill, and both subagents.
- `standards-audit.sh` fails (`front_page=1`) when the theme ships `templates/front-page.html`.
- Documented the **core/html policy** the Studio validator enforces (`mapping-guide.md`, `standards.md`, skill, `section-builder`): `core/html` is allowed only for bare inline SVG, third-party embed markup with no block equivalent, or a single script block; icon links are `core/social-links` with a block style variation for bespoke glyphs.
- `block-styles-guide.md` gains a **CSS-hook decision rule**: structural rung-4 CSS targets block selectors directly (wrapper classes, contextual combinators); any custom class used as a CSS hook must be a registered block style (`register_block_style()` + `is-style-*`) — including responsive utilities like pull-ups and breakpoint hides. Unregistered bespoke classNames as CSS hooks are a violation (also enforced as a standards rule).
- `theme-json-guide.md` documents **slug kebab-expansion**: WordPress kebab-cases preset slugs when generating CSS custom properties and classes (`type-h1` → `--wp--preset--font-size--type-h-1`), so slugs should be written in fully-expanded kebab form up front.
- Updated the Studio validator tool references to the current combined `mcp__wordpress-studio__validate_blocks` (replacing the split `validate_html_blocks` / `validate_and_fix_blocks` names).

## [0.2.0] - 2026-06-10

### Changed
- Block style variations are now registered in `functions.php` with `register_block_style()` instead of `/styles/*.json` files.
- Block CSS is split into **one file per block type** under `assets/css/blocks/<block-name>.css` (e.g. `core-button.css`) and loaded on demand with [`wp_enqueue_block_style()`](https://developer.wordpress.org/reference/functions/wp_enqueue_block_style/) — replacing the previous single-stylesheet approach. CSS now loads only when its block renders.
- `standards-audit.sh` enforces the new layout: it fails (`css_org` > 0) when a block CSS file is not enqueued via `wp_enqueue_block_style()` or when block CSS lives outside `assets/css/blocks/`.
- Updated `block-styles-guide.md`, `mapping-guide.md`, `standards.md`, the `html-to-block-theme` skill, and the `section-builder` agent to document the PHP-registration + per-block-CSS workflow.

## [0.1.0] - 2026-06-09

### Added
- Initial release.
- `html-to-block-theme` skill: end-to-end orchestrator that converts a set of static HTML/CSS/JS design files into a WordPress block theme on a local Studio site. Plans a blueprint first, then builds section by section and refines against the originals with Playwright.
- Reference guides: HTML→block mapping and the fidelity escalation ladder, `theme.json` token extraction, block style variations as `/styles/*.json`, build-less custom blocks, WordPress standards, and the Playwright visual-refinement loop.
- Subagents: `blueprint-analyzer` (read-only, parallel per file) and `section-builder` (serial, builds one file's templates/page content and refines it).
- Scripts: `serve-html.sh` (static server for the design set), `scaffold-custom-block.sh` (build-less block skeleton), `write-page-content.php.tmpl` (sentinel-verified page write), and `standards-audit.sh` (inline-comment and custom-CSS audit).
- Bundled Playwright MCP via `.mcp.json` for browser-driven visual comparison.
