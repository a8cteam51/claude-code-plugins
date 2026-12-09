# The handoff package

The package is how a design reaches the build. Two plugins write one: fig-to-html, from a designer's Figma file, and sp-site-design-harness, with `/prep-handoff`, from a design it made. html-to-block-theme builds a block theme from either.

This document says what every package holds, then what each producer adds or does differently. It is one file, and fig-to-html, sp-site-design-harness and html-to-block-theme each ship a copy of it as `handoff-package.md`. How a producer writes a package, and how html-to-block-theme builds from one, is in that plugin's own guides.

The package checker (§ The package checker) is shared the same way, and each of its checks names the section here that sets its rule. A heading here is named in the checker's comments: change one in both places.

## Where it is

The package is a folder named `handoff/`. In a project repository (one generated from `a8cteam51/a8csp-project-template`) it is `design/handoff/`, where html-to-block-theme finds it by itself. `design/` is tracked by git and never deployed: the repository's `.deployignore` holds `/design` and `design/**`. Anywhere else it is `handoff/` in the folder the producer settles: fig-to-html's output directory, or the harness's project folder.

Every path below is inside `handoff/`.

## What every package holds

```text
handoff/
  DESIGN.md      rules, tokens, reasoning
  decisions.md   what the build must do that the HTML does not show
  views.md       sitemap, each view, what it builds as, content status
  source/        the pages as HTML, one stylesheet, local fonts, assets
```

html-to-block-theme reads the three documents from the folder above `source/`. It and the checker find a section of a document by its heading, at level 2 to 4, which may be numbered (`## 6. Content status`). A section this document names is headed with that name.

### `source/`

Plain HTML, one file per view, with its assets.

#### File names

A view is named for what it builds as, which follows the WordPress template hierarchy except for the homepage: `home.html` is the blog index in the hierarchy, and here it is the front page's content, built as a page.

| The view is | File | Builds as |
|---|---|---|
| The homepage | `home.html` | A page set as the front page |
| A named page (About, FAQ, Contact) | `<slug>.html` | A WordPress page with that slug |
| A generic page layout with sample prose | `page.html` | `templates/page.html` |
| A blog post | `single.html` | `templates/single.html` |
| The blog index, or an archive of the same layout | `index.html` | `templates/index.html` |
| Search results | `search.html` | `templates/search.html` |
| Not found | `404.html` | `templates/404.html` |
| A second state of a view (no results, comments closed, an open cart, an error) | `<view>--<state>.html` | Folded into its parent, never a template of its own |

Slugs are lower case with hyphens. A state file differs from its parent only in the region that changes. "Builds as" is a hint for the build, not markup: the HTML stays plain, semantic HTML.

#### One stylesheet, one script

- `assets/site.css` is the only stylesheet, linked from every page. It has one `:root` block, which holds the tokens. Rules for a view added after the first go at the end, under a comment naming the view (`/* view: single */`).
- `assets/site.js` is the only script, when there is one.
- No `<style>` block or inline script in a page, and no script or stylesheet from another host.

#### Local fonts

The build needs the font files in the theme and has no step to fetch them, so no page loads a font from another host.

- Each font file the pages use is in `assets/fonts/`, every weight and style they load, with its family's licence beside it (§ Font licence files).
- One `@font-face` rule per file, at the top of `site.css`, with the `font-family`, `font-style`, `font-weight`, `font-display` and `unicode-range` the font host's stylesheet declared (fig-to-html also copies `font-stretch`). A variable file that serves several weights is one file, with one rule giving the weight range (`font-weight: 340 480`).
- A family that is not freely licensed does not go into `source/` until the user has confirmed its licence.

#### Shared chrome

The header markup is identical, byte for byte, in every page, and so is the footer, so the build makes one template part of each. The one exception is a design that draws two headers (one over a hero, a solid one for inner pages): each is identical wherever it is used, and `views.md` names both and says which view uses which.

#### Links and content

- A link to a page that has a file points at that file (`about.html`).
- A link whose page has no file yet, or whose address is not known, is `href="#"`, and is listed in the content status with what it should point to.
- An external link whose address is known is the real address.
- Every file a page or `site.css` refers to exists in `source/`.
- No path reaches outside `source/`: no `../` leaving the folder, no `file://`, no absolute path from the machine it was made on.
- **Nothing on a page is labelled as placeholder.** No "placeholder" text, badge or outline, and no lorem ipsum. The record is the content status.
- No fact a visitor would act on is invented (§ What each producer adds says what each does with one it lacks).

#### Structure and accessibility

Each producer holds the pages to the team's standards in its own guides. These are the ones the checker reads from the source, and every package meets them:

- One `h1` per page, and no skipped heading level.
- A `<header>`, a `<main>` and a `<footer>`, and an `aria-label` on each `<nav>` when there is more than one.
- A skip link, `lang` on `<html>`, and a viewport meta tag that does not block zoom.
- `alt` on every image, a label on every field, and a link that opens a new tab says so.
- `site.css` styles `:focus-visible`, stops what moves in a `prefers-reduced-motion: reduce` rule, and writes `text-wrap-style`, never the `text-wrap` shorthand.

### `DESIGN.md`

YAML frontmatter holding the tokens, then prose sections in this order: Overview; Colors; Typography; Layout; Elevation & Depth; Shapes; Components; Do's and Don'ts.

- A section is left out only when it has nothing to say, and is then listed under `omitted` in the frontmatter, not dropped. A token that was hard to derive is a gap to fill, not a reason to omit its section.
- The prose says what each token is for, not only its value ("the sole interaction driver, used at full saturation only on primary calls to action", not a hex code alone): the build agent was not there when the design was made.
- A value filled from a team default says so in the prose, so that a reader can tell a design decision from a fallback.
- `colors` has one entry per palette colour, keyed by its slug, with its value in double quotes: `canvas: "#faf8f2"`, or `canvas: { value: "#faf8f2", … }`. The keys are the theme's palette slugs: the team's `canvas`, `surface`, `ink` and `accent` for the colours that play those roles, then the design's own names. The Colors section says which colour plays which role.
- No palette slug is `border`, `text` or `link`. WordPress prints `.has-<slug>-color` for every palette entry, and `has-border-color`, `has-text-color` and `has-link-color` are classes core already puts on blocks.
- The colour values equal the ones in `site.css`'s `:root` (§ Colours in `site.css` says how each producer names them there). Where they differ, `site.css` is right, and `DESIGN.md` is corrected to it.
- It always carries two rules: placeholder content is recorded in the content status and never labelled on the page (in Do's and Don'ts); and hover, focus and error states never change a control's size.

### `views.md`

The map of the set. Sections, in this order:

1. **Concept**: two sentences on what the design is.
2. **Sitemap**: one row per destination a visitor can reach, from the menu, the footer and every call to action. Columns: label; kind (page, template view, external); file; slug; where it comes from.
3. **Views**: one row per file in `source/`: file, purpose, what it builds as, a note.
4. **Shared chrome**: the header or headers and the footer, and which views use which.
5. The producer's own section or sections (§ What each producer adds).
6. **Content status**: the record of what is not final.
   - One entry per file in `source/`, state files included, listing the exact placeholder strings on it, each placeholder image by file name, and every `#` link with what it should point to. An entry with nothing to list says so. A state file lists its own, not "as `single.html`": each entry is read on its own.
   - What the header and footer repeat on every page may be listed once, under "On every page", with each file's entry listing only what differs on it. Every `href="#"` in a file is in that file's entry or in "On every page".
   - Then what the client needs to supply.
   - html-to-block-theme copies this list into its report, so a string missing here looks finished on the built site.
7. **Assumptions**: defaults taken without asking.
8. The producer's own section (§ What each producer adds).
9. **Open items**: what needs a decision.

### `decisions.md`

What the build must do that the HTML does not show. Two sections are found by name in every package, so they are headed exactly:

- **Content status**: the content status from `views.md`, copied in full, per page, with its exact strings, images and `#` links. A summary ("sample posts are placeholder") loses what the build's report needs.
- **Interactions**: each behaviour the HTML cannot fully show, and what the build should make of it.

Every package's `decisions.md` also summarises the views and how each state file folds into its parent, names what the design implies that no file in `source/` shows, lists what is explicitly deferred, named plainly, and ends with the feedback applied after review, so the build does not "correct" it back. The sections each producer gives it, and their headings, are in § What each producer adds.

## What each producer adds

### fig-to-html

fig-to-html converts frames of a designer's Figma file.

- **Its package can be partial.** It holds the frames converted so far. `views.md` says which destinations have no file yet, and a later run adds to the same package.
- **Its authority is the designer's file.** A gap is recorded as inferred or as an open item, never filled by taste.
- **It has a fourth document, `annotations.md`** (below). The Figma reader's output, `extract/`, sits beside `handoff/` and is not part of the package. In a project repository it is ignored by git.
- **Its colours and tokens keep the designer's Figma names.** A colour beyond the team's four takes a slug from its Figma variable. Every other token keeps its Figma name, lower case with hyphens, as `--<name>` in `site.css`. How the palette is named in `site.css` is in § Colours in `site.css`.
- **Its pages are vanilla:** no framework, no build step, and no inline `style` attribute carrying layout.
- **A slug is taken from the page's name in the menu, not from the frame's name:** a frame called "Bio" behind a menu link "about" is `about.html`.
- **Nothing in `assets/` is unused,** licence files aside.
- **A fact the file does not hold** (a phone number, price, date or name) is left out, not made up.

Its `DESIGN.md`:

- Frontmatter keys: `name`; `source` (the file, its export date, the hand-off page, the frames read); `modes` (the width of each frame, e.g. `desktop: 1440`, `mobile: 390`); `colors`; `pairs`; `typography` (`families`, `styles`); `spacing`; `layout`; `elevation`; `rounded`; `omitted`.
- `colors`: `canvas: { value: "#58d0fc", figma: ["Background Colors/blue"] }`. `figma` lists every Figma variable that holds the value. A colour with no variable has an empty list and a `from` saying where it was read.
- `pairs`: every pairing of a text or icon colour with the background it sits on, as the pages use them, one per line: `- [ink, canvas]`. `large` or `ui` as a third item marks a pairing the 3:1 threshold applies to. A pairing used for decoration only is left out and named in the Colors prose. The checker computes each ratio, and fails a fig-to-html package with no `pairs`.
- Every other key is the Figma variable or style name, lower case with hyphens (`font-sizes-3xl`), and is the name `site.css` gives the custom property.
- A value that differs between frames or variable modes is written per mode: `{ desktop: 46, mobile: 32 }`. A value the page uses that has no variable or style in the file still goes in, under a plain name, with `style: none`.
- Anything the file does not say and no team default covers is marked *inferred*, and anything filled from a team default *team default*. Colors says which colour took each of the four slots, and why, where two could have. Components lists each component the pages use, with its variants and states as the file draws them. Do's and Don'ts carries both rules every `DESIGN.md` carries, and a third: reduced motion stops what moves.

Its `views.md`:

- **Concept**: for a partial set, a line saying so.
- **Sitemap**: a kind may also be "store page", and the file may be "not converted" or "address not in the file". It has one more column: the frame that designs the destination, with its node id in backticks (`` `7311:4776` ``), when the file has one. The checker knows a fig-to-html package without `annotations.md` by that id, and a bare `12:34` reads as a time (§ Which producer wrote it).
- **Views**: then what the set lacks.
- Section 5 is **Components**: the file's components the pages use.
- **Content status** starts with "On every page".
- Section 8 is **Differences from the exports**: where a page knowingly differs from its PNG, with the size of the difference and the reason. html-to-block-theme reads it by name, and does not correct what it lists.
- **Open items** also holds behaviour with no frame; theme assets on the hand-off page (site icon, share image, thumbnail) with their node ids; and that Figma comment threads are not in a `.fig` export, with whether the user supplied any.

Its `decisions.md`, sections in this order:

1. **Designed views**: a short summary of `views.md`'s Views and Shared chrome, how each state file folds into its parent, and then the **Content status** in full.
2. **The designer's notes**: every annotation, component description and note from the file, in the designer's words, grouped by view and section, with duplicates merged. Anything the user supplied from outside the file (comments, a brief) goes here too, marked with where it came from.
3. **Interactions**: a table of each behaviour: what it is, the note or variant it comes from, how `source/` shows it, and what the build should make of it. It includes what was added without a note (reduced motion) and what was not exercised.
4. **Implied pages and templates not designed here**: first what the file designs that has no file yet, with node ids; then what a site of this kind needs that the file does not show (a blog index, a single post, search, 404).
5. **Explicit deferrals**: each thing left for the designer, the client or the build to decide.
6. **Standards**: the result of the check against fig-to-html's standards, under five headings.
   - *Met in the HTML*: the Development criteria, in a few lines, saying how each was checked and what was not.
   - *Fixed without changing the look*: a table of what the file draws and what was done.
   - *For the designer*: a table of each Design criterion the design fails and `source/` reproduces: what, the measured value, the standard.
   - *Is the design complete?*: the hand-off checklist as a table, with what this file holds for each row, by node id where it has one.
   - *Team defaults used*: what was filled from a named default.
7. **Feedback applied**: changes made after a review. "None" on a first conversion.

The checker and html-to-block-theme find The designer's notes and Standards by name, as well as Content status and Interactions.

#### `annotations.md`

The log of what the designer wrote on the frames. fig-to-html's reader writes it (`fig.mjs annotations`) from each extract's `notes.json`. It is never written or edited by hand, and it is written again whenever a frame is extracted. Sections, in this order:

1. **Annotations**: each annotation once, numbered, with its text in a fenced block exactly as written, its category and pinned properties when it has them, and under "On" every frame it is on (name, node id, size) with the layers. The same note on several frames or layers is one entry.
2. **Note layers inside the design**: layers the designer used as notes, which are not built. Left out when there are none.
3. **Component and style descriptions**: what is written in a component's or a style's description field. Left out when there are none.
4. **Frames read**: one row per folder in `extract/`, with the frame's node id, page, size and how many annotations are on it. A frame with none is still listed, so a reader can tell "no notes" from "not read".

It holds only what is in the file. Notes from outside it (Figma comments, a brief) go in `decisions.md` § The designer's notes, marked with where they came from. Text the designer placed on the page around a frame stays in that frame's `notes.md` in `extract/`.

`decisions.md` § The designer's notes groups the same notes by view, and § Interactions says what was done with each. `annotations.md` is the complete record. A note in it for a frame that has no file in `source/` belongs to a page still to come.

### sp-site-design-harness

The harness designs a whole site from a chosen homepage.

- **Its package is the whole site.** `source/` holds every view in the set its view specs list (home, page, single, index, search and 404), their three state files (`single--no-comments.html`, `single--comments-closed.html`, `search--no-results.html`), and a file of its own for every Page row in the Sitemap. A named page (About, FAQ, Contact) has its own file even when it uses the generic page layout: a link to `page.html` from any other view means a page is missing.
- **It fills a gap from the team's design standards,** and names each fallback in the prose.
- **It has no `annotations.md`:** there is no designer's file to read notes from.
- **A file in `assets/` that nothing uses is allowed.** The checker lists it.
- **A fact a visitor would act on** (hours, a phone number, an address, a price, a staff name or credential, an FAQ answer that makes a claim) comes from the brief. One the brief does not give is left out where the layout survives without it, and otherwise is a value that is obviously not real (a 555 phone number, "Name Surname"), so that it cannot ship by mistake.
- **`handoff/` can also hold `changes.md`,** the change log its `/iterate` skill keeps once a direction is chosen. `decisions.md` summarises it.

Its `DESIGN.md` follows the design.md schema its dev-handoff skill drafts in. It lists no `pairs`: the harness checks contrast in its design steps. When a harness package does list them, the checker checks them as it does fig-to-html's. Its `DESIGN.md` names the local font files, not a font host, and asks for no state the built site cannot show, such as an error state for WordPress core's comment form.

Its `views.md`:

- **Concept**: two sentences, on the concept and on how it behaves on reading-focused views. Then a line giving the two widths the views were designed and checked at (1440 and 375). html-to-block-theme takes them as the two ends of a fluid token, and assumes a 390px phone width when a design's documents give none.
- **Sitemap**: the file is the file or, for an external destination, its URL. Where it comes from may also be the brief: every page in the brief's IA or content inventory has a row, and every external destination (a booking system, a portal) is a row marked External.
- **Views**: the note is one line on how the concept shows up in that view. Every sitemap page is listed.
- Section 5 is **Inventory** and **New components**: what the homepage already gives, and each component derived for another view, with what it was derived from.
- **Content status**: "On every page" may hold what the chrome repeats (the Book button's `#`, social `#` links, the newsletter form's `action`). What the client needs to supply includes post content, author names, images, external URLs and the facts left out.
- Section 8 is **Fixes to the homepage**: anything changed in `home.html` beyond the stylesheet move, asset paths and local fonts (real nav, a skip link), and why.
- **Open items**: critic findings not resolved, anything that needs a decision, and each page of repeating content (events, team members, a shop) with how its listing should be produced, if known.

Its `decisions.md`, as its dev-handoff skill writes it. Only Content status and Interactions have fixed headings (`## Content status`, `## Interactions`); the rest take the headings that suit them:

- **Designed views**: a summary of `views.md`'s Views and Shared chrome, pointing at it for the rest; its Content status, in full, and its Assumptions, Fixes to the homepage and Open items, carried in; and how the state files fold into their parent templates.
- **Implied pages, templates and patterns not designed**: what the brief or the chosen direction implies that no file in `source/` shows.
- **Interactions**: interactions described in the brief that the static design could not show.
- **Explicit deferrals**: what is left for the build to decide, named plainly.
- **Partner feedback applied**: a summary of the change logs, so the build knows which choices came from partner review.

## Where the two producers differ

Four things each producer does its own way. Each is stated as the checker treats it, which is what a package is held to.

### Colours in `site.css`

- **fig-to-html:** each palette colour is `--color-<slug>` in `:root`, with its Figma variable in a comment beside it. The checker fails a colour whose `--color-<slug>` is missing or holds another value.
- **sp-site-design-harness:** `:root` holds the design's palette under its own names (`--sage`), then role aliases that point at it (`--color-text`, `--color-border`), which the component CSS uses. `DESIGN.md`'s values are there under the palette's names. The checker passes a colour when `--color-<slug>` holds its value or, when there is no `--color-<slug>`, when any property in `:root` does.

For both, the checker follows a `var()` to the value it names, and compares the values as written, ignoring case: `#fff` is not `#ffffff`.

### The type-rendering baseline

- **fig-to-html:** it is in `site.css`, as fig-to-html's standards give it. The checker fails a fig-to-html package whose `site.css` lacks any of `font-synthesis: none`, `text-rendering: geometricPrecision`, `-webkit-font-smoothing: antialiased`, `-moz-osx-font-smoothing: grayscale`, `text-wrap-style: pretty` and `scroll-behavior: smooth`.
- **sp-site-design-harness:** `site.css` need not have it. The harness's design standards have it applied to the built theme. The checker notes what of it a harness package's `site.css` lacks, and passes it when all six are there.

### Font licence files

- **fig-to-html:** `OFL-<family>.txt`, in `assets/fonts/` beside the font files.
- **sp-site-design-harness:** `OFL.txt`, beside the font.

The checker holds both to one rule: a licence file in the font file's own folder or in `assets/fonts/`. A file is a licence when its name is `OFL`, `LICENSE`, `LICENCE` or `COPYING`, or has one of them as a word in it (`OFL.txt`, `OFL-<family>.txt`, `<Family>-OFL.txt`, `LICENSE.md`), and it is not a font or an image. It does not match a licence to its family.

### Files `views.md` names

- **fig-to-html:** every page file `views.md` names, anywhere in it, is in `source/`.
- **sp-site-design-harness:** every page file its Sitemap, Views, Shared chrome and Content status name is in `source/`. Its other sections may name a file that is gone: Fixes to the homepage names what the homepage linked to before.

The checker reads a page file as a lower-case name ending `.html`, in backticks (`` `about.html` ``). For both, every file in `source/` is named somewhere in `views.md`.

## Which producer wrote it

A package is fig-to-html's when `annotations.md` is beside the three documents: fig-to-html 0.4.0 and later writes one, and the harness never does. Without one, it is still fig-to-html's when its `views.md` Sitemap marks a destination "not converted" or names the frame that designs one by its Figma node id: in backticks, or with three digits or more on one side of the colon. A time (7:30) or a ratio (16:9) in a harness Sitemap is neither. Every other package is the harness's.

The checker's first line names the producer and why, and html-to-block-theme tells them apart the same way. A rule that only one producer's packages meet is checked on that producer's alone, and the checker lists what it left unchecked for that reason.

## The package checker

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/check-package.mjs" <handoff folder>
```

All three plugins ship the same script. Each producer runs it before it hands a package over, and html-to-block-theme before it builds from one. It changes nothing and needs no browser. It prints one line per check, and under each failure what is wrong, each line starting with the file, and what to change. Its last line is `HANDOFF_PACKAGE_CHECK result=pass|fail|error`, followed by the producer and the counts when it ran. It exits 0 when every check passes, 1 when one fails, and 2 when the folder holds no `source/`. Read each result; assume none.

### What it checks

Each item names the section that sets the rule.

- The three documents are beside `source/`, and `source/` holds at least one page (§ What every package holds).
- fig-to-html's: `annotations.md` exists, names every frame in the `extract/` folder beside the package, and holds the text of every annotation found in them (§ `annotations.md`).
- `assets/site.css` exists. Each page links only `assets/site.css` as a stylesheet and runs only `assets/site.js` as a script, and has no `<style>` block and no inline script (§ One stylesheet, one script).
- Nothing is loaded from another host, in any `href`, `src`, `srcset`, `poster`, `@import` or `url()` (§ One stylesheet, one script; § Local fonts).
- No path reaches outside `source/`, and every file a page or `site.css` refers to exists (§ Links and content).
- fig-to-html's: nothing in `assets/` is unused, licence files aside. A harness package's unused files are listed, not failed (§ What each producer adds).
- Every `@font-face` file is in `assets/fonts/`, with a licence beside it (§ Local fonts; § Font licence files).
- The header is identical in every page that has one, and so is the footer (§ Shared chrome). The header is the first `<header>` before `<main>`, and the footer the first `<footer>` after it: a post's or a comment's inside `<main>` is not the chrome. Two headers are noted, to be named in `views.md`, and three fail.
- Every internal link goes to a file in `source/`, or is `#`. The checker prints the number of `#` links per page, to match against the content status (§ Links and content; § `views.md`).
- `views.md` names every page in `source/` (§ `views.md`), and every page file it names exists (§ Files `views.md` names).
- `views.md` has a Content status with an entry per page, and a Sitemap (§ `views.md`). fig-to-html's also has Differences from the exports (§ fig-to-html).
- `decisions.md` has Content status and Interactions (§ `decisions.md`). fig-to-html's also has The designer's notes and Standards (§ fig-to-html).
- Nothing visible on a page says "placeholder" or "lorem ipsum" (§ Links and content).
- `DESIGN.md`'s colours are in `site.css`'s `:root` (§ Colours in `site.css`), and no palette slug is `border`, `text` or `link` (§ `DESIGN.md`).
- fig-to-html's `DESIGN.md` lists its pairs. Every pair listed reaches its contrast: 4.5:1, or 3:1 when marked `large` or `ui` (§ fig-to-html).
- The type-rendering baseline is in `site.css` (§ The type-rendering baseline).
- `site.css` writes `text-wrap-style`, stops motion for reduced motion, and styles a focus indicator, and each page has its structure, landmarks, alt text and labels (§ Structure and accessibility).

### What it cannot check

These need a browser or a reading. fig-to-html makes all of them before it hands a package over; the harness makes the ones its prep-handoff skill lists, with its own.

- Every page in `source/` loads over loopback HTTP with no request failing and no console error.
- No sideways scroll at any width, target sizes, and keyboard order. fig-to-html's `page-audit.js` measures sideways scroll, targets, small text and tight lines: every one it lists is fixed, or recorded for the designer.
- The comparison with the design.
- Everything that moves can be paused, by keyboard and by touch.
- The `#` links in each page match its content status entry and "On every page".
- `decisions.md` carries the content status in full, not summarised.

## After the package is written

The producer ends its report with the next step, in these words, so that the user can act on it:

- **In a project repository:** commit `design/handoff/`, which nothing has committed, and with it `.deployignore` and `.gitignore` when either has uncommitted changes: html-to-block-theme asks about anything uncommitted outside `design/` before it builds. Then, in a new session with the Studio site running whose `wp-content` is this repository: "Build the block theme from this repository's design on my Studio site `<site>`." html-to-block-theme (0.13.0 or later) finds `design/handoff/` by itself.
- **Anywhere else:** "Build the block theme from `<absolute path of handoff/source/>` on my Studio site `<site>`." It reads `DESIGN.md`, `decisions.md` and `views.md` from `handoff/`, the folder above `source/`.

Either way, html-to-block-theme carries the content status into its report.
