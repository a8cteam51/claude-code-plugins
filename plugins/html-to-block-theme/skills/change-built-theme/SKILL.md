---
name: change-built-theme
description: This skill should be used when the user asks to change, fix or extend a WordPress block theme that the html-to-block-theme skill built, after its conversion run — "fix the header of the theme we built", "add a block style to the converted theme", "change the content of a page it built", "make the focus ring visible on the dark band" — or any theme in a repository generated from a8cteam51/a8csp-project-template. It covers theme.json, templates, parts, patterns, block styles and their Sass or CSS, theme PHP under includes/, theme JS, and the block markup of pages. It sends each change to the plugin guide that governs it and ends with the plugin's standards audit, which the project template's CI does not run. A new conversion is the html-to-block-theme skill's.
---

# Change a theme the plugin built

A conversion run ends with a theme that passes the standards audit. What follows it, a fix, a design change, a new block style or new page content, is held to the same standards, and nothing checks it: the audit runs only in a run, and the project template's CI does not run it. One fix made weeks after a run shipped three fractions of a pixel. This skill holds a later change to the plugin's guides and ends it with the audit.

The guides are in `${CLAUDE_PLUGIN_ROOT}/skills/html-to-block-theme/references/`, and they are the source of truth: where this skill and a guide differ, the guide holds. They write `<plugin-root>` for `${CLAUDE_PLUGIN_ROOT}`. The plugin's scripts are in `${CLAUDE_PLUGIN_ROOT}/scripts/`.

## Before the first edit

1. **Find the theme and its layout.** For a Studio site, `bash "${CLAUDE_PLUGIN_ROOT}/scripts/detect-project-template.sh" --site-path <site-path>` says whether the theme is in a project repository and, if so, where the repository, the theme and the features plugin are (`project-template-guide.md` § Detect and bind). In template mode, read `project-template-guide.md` first: it says where each piece goes. `mode=standalone` with a `reason` other than `not-a-git-clone` is a repository that is not from the template (`${CLAUDE_PLUGIN_ROOT}/skills/html-to-block-theme/SKILL.md`, Preconditions step 9).
2. **Read what the run left, if it is on this machine.** The machine that ran the conversion keeps its records in `<site-path>/.h2bt/`: `run.json` (the theme, the template's prefix and text domains, the widths each view was swept at), `blueprint.md` (the decisions and build notes) and `lessons.md` (what this site taught). Elsewhere there are none. When the run's pack reached this machine (`project-template-guide.md` § Content and dependencies), restore it to `<site-path>/.h2bt/`, and before reading a `run.json` in it rewrite the keys that name the first machine: `design_dir`, `site.path`, `site.url`, `theme.dir`, `template.repo` and `template.features_dir`. With no pack, take the same facts from the theme and the repository.
3. **Never run the conversion again over the theme.** A run replaces `theme.json`, the parts and the templates, and every later change with them. Adding views from designs of their own replaces none of them, and is the html-to-block-theme skill's (§ Page content).
4. **Branch.** In a project repository, start a new branch off the branch that holds the built theme, with the repository's prefixes, and never commit to `trunk` or `develop` (`project-template-guide.md` § Preconditions (template mode)).
5. **Check the database before blaming a file.** A `wp_template`, `wp_template_part` or `wp_global_styles` post saved in the Site Editor wins over the theme's file (`${CLAUDE_PLUGIN_ROOT}/skills/html-to-block-theme/SKILL.md`, Preconditions step 10). Check on the environment where the change has to show: each has its own copies, and the local site holds none of a hosted one's. Read them from a fresh copy of that database, or have the user run the read-only `wp post list --post_type=wp_template,wp_template_part,wp_global_styles --fields=ID,post_name,post_modified` there (WP-CLI 2.12.0 takes the comma list). Only the active theme's copies win (7.1.5), and the list does not say whose a template or part row is: `wp post term list <ID> wp_theme --field=name`, also read-only and run once for each row, prints the theme the copy was saved under, and the copy wins when that is the active theme's directory name. A `wp_global_styles` row has the theme in its `post_name`. Locally, `export-pages.sh --post-type page,wp_block,wp_template,wp_template_part` writes each template and part copy to `<site-path>/.h2bt/export/` as `<post-type>-<id>.html`, whatever theme it was saved under, to read and to diff against its file. The audit does not check a copy as a theme file: it reads that directory as page content, and the export of step 6, which does not name the two types, removes the copies. Where a file the change touches has a copy, carry only the intended difference into the file, because the copy is the whole file as the editor saved it, and move custom CSS saved in Global Styles into the theme at its rung. The pull request names each post id and environment whose copy must be removed before the file shows, and removing it is the user's step.
6. **Audit once before the change,** as in step 2 of *Before calling it done*. What fails then is not this change's: say so in the pull request rather than fixing it in passing.
7. **The parts of a rebuilt live site hold its chrome's words and links as they were on the capture date** (`live-site-guide.md` § Report additions). While the old site is still the live one, fetch its chrome's text and links again before changing a part, and before the theme is switched on. Three weeks after one capture, a part promoted an event that had ended and the header's links differed from the footer's.
8. **A list of review items is sorted before any of it is fixed.** Look at each item at the width it was reported at, beside the design the reviewer compares with. Then:
   - An item the build shows as the design draws it, or that the design does not draw, is a change to the design. Fix it when whoever decides the design asked for it. Otherwise put those items to the user as one question and leave them.
   - An item whose cause is store data, a plugin's setting or copy the site's owner has not written is not the theme's. Name it in the pull request and do not style round it.
   - The rest are this skill's, on one branch and grouped by view: the audit of step 6 once before the first, and *Before calling it done* once after the last, with its look in a browser on every view touched.

   The pull request says of each fix what now looks different from the design on purpose, in pixels where it has a size, so that a later change does not correct it back.

## Read the guide the change needs

| Changing | Read |
|---|---|
| block markup, or any styling | `mapping-guide.md`: the escalation ladder, attribute forms, per-viewport values, layout traps, navigation, starter patterns |
| a WooCommerce block, template, page or filter | `woocommerce-guide.md` |
| a Jetpack form | `jetpack-forms-guide.md` |
| a registered style or a block stylesheet | `block-styles-guide.md` |
| `theme.json` | `theme-json-guide.md` |
| behaviour: a script, a filter, a block | `custom-blocks-guide.md` |
| a project repository | `project-template-guide.md` |
| what the audit enforces and why, comments, text wrapping, accessibility | `standards.md` |

Before writing a block you have not written on this core, read its `block.json` in the site's core, and probe a form you are unsure of with `render-probe.sh` (`mapping-guide.md` § Read the installed core, then probe).

## Make the change

- **At the lowest rung that does it** (`mapping-guide.md` § The escalation ladder), and at the most global level that is still correct. The pull request names every custom CSS rule the change adds, and why a lower rung could not do it.
- **In its home:** `standards.md` § Theme structure, and in template mode `project-template-guide.md` § Where each piece goes.
- **In every copy of it:** before changing a section or a literal value (a colour, a label, a link), search `templates/`, `parts/`, `patterns/` and the export taken for the audit before the change (`<site-path>/.h2bt/export/`) for its group name and for one distinctive string. Change every copy, or say in the pull request which stays and why. A starter pattern is a copy of a page's section (`mapping-guide.md` § Where content lives), and a copy in page content is changed by the content script (§ Page content).
- **Under the theme's comment rule** (`standards.md` § Comments): block markup holds no comment but the block delimiters, and CSS and JS get no explanatory comments. The reason for a change goes in its commit and its pull request, not beside the code.
- **What the audit does not check, and later changes have broken:**
  - a hover or focus state changes no box (`block-styles-guide.md` § Icons in buttons);
  - motion has an off switch, focus is visible on every surface, and headings keep their order (`standards.md` § Accessibility);
  - text wrapping is written in the longhand (`standards.md` § Text wrapping);
  - no explanatory comment in the theme's JS, or in the Sass of a project repository, which its linters do not check and the audit only lists there (`comment_review`; `standards.md` § Comments);
  - Sass arithmetic in pixels is read in its output (`block-styles-guide.md`, template mode);
  - no database id in a theme file, which the audit lists and does not fail on (`standards.md` § Block markup conventions): a product collection picks its products by a property (`woocommerce-guide.md` § Products), and the pull request says what each environment must hold;
  - a rule for markup a plugin prints outranks the plugin's own, and a rule or a script for such markup is proved in the page's real load order, not injected into a loaded page (`block-styles-guide.md` § Selectors that surprise, `visual-refinement.md` § Other measurements that paid off);
  - classes, custom properties and handles carry the theme slug (`project-template-guide.md` § Permanent identifiers).

## Page content

Page content, media and menus live in the database and reach other environments apart from the code.

- **Change existing content with a script** that replaces exact strings by count, refuses a page whose counts differ, gates and undoes per post, keeps a revision, reads back what it stored, and runs dry on the dev site first, never on production (`project-template-guide.md` § Content and dependencies, which has the whole protocol). Not with `write-page.sh`, which writes the whole page over what an editor changed since.
- **A new page** is written with `write-page.sh`, as in a run. One with a design to match is a view: the html-to-block-theme skill adds it to the built theme without replacing `theme.json`, the parts or the templates (`${CLAUDE_PLUGIN_ROOT}/skills/html-to-block-theme/SKILL.md` § Start or resume).
- **A change meant to alter how many posts look** has no parity check to hold it: compare what each page says, before and after (`project-template-guide.md` § A change that is meant to move pixels).
- **The pull request lists** each content change, the environments it still has to reach, and the data each environment must hold. Where the content names what the change adds to the theme (a block style, a bindings source, a preset, a template), it gives the order too, the code deployed and then the content written, and what the page shows the other way round.

## Before calling it done

1. **Build.** In template mode, run `npm run build`, the whole build (`project-template-guide.md` § Build pipeline), and commit the built files with their sources.
2. **Audit, with the page content as the site holds it now:**

   ```bash
   bash "${CLAUDE_PLUGIN_ROOT}/scripts/export-pages.sh" --site-path "<site-path>"
   bash "${CLAUDE_PLUGIN_ROOT}/scripts/standards-audit.sh" --theme-dir "<theme-dir>" --content-dir "<site-path>/.h2bt/export"
   ```

   The export writes the block markup of every page and user pattern (`wp_block`, synced or not) to `<site-path>/.h2bt/export/`, and must end `H2BT_EXPORT_OK`. A run's `.h2bt/pages` holds what the run wrote, not what changed since. The audit must end `H2BT_AUDIT_OK`, or fail only on what it failed on before the change. Its `REVIEW` lines do not fail it: fix or explain in the pull request each one the change added (`standards.md` names each kind). `standards.md` says what each rule is for. With no Studio site, audit the theme alone and say that the page content was not audited.

   The export reads pages and user patterns unless told otherwise. When the change writes or generates the block content of another post type (posts, a custom type whose template prints `core/post-content`), pass it: `--post-type page,wp_block,<type>`. The list replaces the default, the last line then carries `<type>=<n>` as well, and a type the site does not register ends `H2BT_EXPORT_FAIL reason=unknown-post-type` and leaves the earlier export as it was. Content an editor wrote there fails the audit on its own account: audit before the change too, and answer only for what the change added. A scripted content change audits its dry-run output the same way before it is applied. One migration's output was audited by hand for want of this, and one checkpoint skipped it.
3. **The repository's gates,** in template mode: `bash "${CLAUDE_PLUGIN_ROOT}/scripts/template-checks.sh" --repo <repo>` must end `H2BT_TEMPLATE_CHECKS_OK` (`project-template-guide.md` § Checks).
4. **Validate** each changed template, part and page with the Studio validator, and open each once in the editor: nothing missing, collapsed or unstyled (`visual-refinement.md` § The editor canvas).
5. **Look at it in a browser** at desktop width, one pixel either side of each breakpoint, the narrowest width and 1900px (`run.json` `widths`, where there is one):
   - no sideways overflow;
   - the largest image of the first screen is not `loading="lazy"`;
   - every hover and focus state the change touched, with no box changing size;
   - keyboard focus through the page, open menus and drawers included;
   - what the DOM of each changed view says without judgement: no id twice, no control, button or link without an accessible name, no link to `#` or to nothing, and from the same `h2bt.domFacts` call the heading levels skipped and the headings left empty (`headings`), the targets under 24px at the narrowest width (`small_targets`) and the text under its contrast ratio (`low_contrast`), each fixed or named in the pull request (`visual-refinement.md` § Checks to run before the final validation);
   - text over an image or a video, at every width (`standards.md` § Accessibility): `h2bt.domFacts` counts it in `counts.over_media` and does not score it, and the audit only lists a cover with a thin overlay (`cover_review`);
   - each accordion item, `details` and tab panel the change touched, open: a closed one hides what changed inside it from a screenshot, from a text comparison and from the overflow check (`project-template-guide.md` § Visual parity guard, where `parity-check.sh --open-disclosures` captures them open);
   - the theme's `screenshot.png`, when the change alters the first screen of the home page or the theme has none: make it again with `bash "${CLAUDE_PLUGIN_ROOT}/scripts/theme-screenshot.sh" --url "<site-url>/" --theme-dir "<theme-dir>"`, which must end `H2BT_SCREENSHOT_OK`, and look at the file (`${CLAUDE_PLUGIN_ROOT}/skills/html-to-block-theme/SKILL.md`, Phase 4, step 1).

   The widths and the DOM facts are read in the comparison harness (`visual-refinement.md` § The comparison harness). Serve it with `bash "${CLAUDE_PLUGIN_ROOT}/scripts/serve-html.sh" --ensure --site-path "<site-path>"`, and add `--dir` with the design directory, or with any empty directory, when the site has no `run.json` or the directory it names is not on this machine. With no design to compare with, the changed view's full address is `a`, the only pane, and `b` is left out. The harness frames only loopback addresses, so a site whose custom domain redirects its `localhost` address has the domain switched off in Studio first, by the user (`${CLAUDE_PLUGIN_ROOT}/skills/html-to-block-theme/SKILL.md`, Preconditions step 5). Before the change is called done, `serve-html.sh --stop --site-path "<site-path>"` stops it and removes the harness from the site. A change that adds a pattern file or changes a pattern's header runs `dev-mode.sh on --site-path "<site-path>"` first and `dev-mode.sh restore --site-path "<site-path>"` at the end (`mapping-guide.md` § Where content lives).
6. **Record what it taught.** What applies to this site goes in `<site-path>/.h2bt/lessons.md`. What applies to any site built with the plugin goes in `<site-path>/.h2bt/plugin-findings.md`, in the form the html-to-block-theme skill's Phase 4, step 5 gives: what was observed, how it was checked, and which plugin file it changes, naming neither the site nor a design value.

Pushing and opening a pull request wait for the user's approval. In a project repository, `project-template-guide.md` § Delivery names the branch the pull request is against and what to read after each push.
