# Index page templates

Shared house templates for the design-options index/nav page, also used as
the overview page of a site preview. Both
`create-design` (`directions/index.html`, written after every design run) and
`/publish-design-options` (the packaged `index.html` sent to partners) fill
one of these — never improvise a nav page ad hoc. Using the same template in
both places is the point: a partner clicking the shared link and a teammate
opening the project folder locally see the same page.

| id | file | description |
|---|---|---|
| `deck` | `design-options-index.html` | Full-bleed blue cover with the Automattic logo (inline SVG) and an oversized tight-tracked headline, then a numbered table of contents in black on white, then, when options are being compared, their full pages side by side in scroll windows, then a provenance footer. Matches the team's Figma presentation-deck cover. **Default — use this unless asked for another.** |

## Choosing a template

This is a PM-facing choice, not a silent default — present it every time,
at both call sites (`create-design` writing `directions/index.html`, and
`/publish-design-options` packaging the partner-facing page):

List every row in the table above (name + one-line description), mark the
row flagged **Default** as the pre-selected option, and ask which to use.
Accept a bare confirmation (enter, "yes", "the default") as picking the
default — this must never turn into a multi-question gate when there's only
one template. As more templates are added, the same prompt naturally becomes
a real choice among several without any code change here.

Once chosen for a project, record the template id as plain text in
`.design-template` at the project's **scope root**: the project folder
`references/project-folder.md` settles (in a project repository,
`<repository>/design/`), sibling to `.spacefast/`. In
site-preview mode the path given is `handoff/source/`, but the scope root is
the project folder above `handoff/`: never write `.design-template` into the
source folder html-to-block-theme builds from. Reuse the
recorded choice for later runs against that same root without re-asking,
unless the user brings it up — consistency across runs in one project still
matters more than re-litigating the pick every time.

## Adding a template

Drop a new `*.html` file in this directory and add a row above. It must
implement the same token contract as every other template here, so either
call site can fill any of them without special-casing:

| Token | Value |
|---|---|
| `{{PROJECT}}` | Project or client name |
| `{{TITLE}}` | `Design options`, or `Site preview` for a site preview |
| `{{TITLE_LOWER}}` | `{{TITLE}}` in lowercase, for the `<title>` |
| `{{HEADLINE}}` | `{{TITLE}}` with `&nbsp;` between the words, inserted unescaped (`Design&nbsp;options`, `Site&nbsp;preview`) |
| `{{NOUN}}` | `options`, or `views` for a site preview |
| `{{VERSION}}` | `Version 1.0`, or the round of review this is |
| `{{DATE}}` | Long-form date, e.g. `January 1, 2026` |
| `{{COUNT}}` | Number of options/directions, or of views in a site preview |
| `{{OPTIONS}}` | One `<li>` per option (see `design-options-index.html` for the expected markup shape) |
| `{{COMPARE}}` | The "Side by side" section, inserted unescaped, or nothing (see below) |
| `{{PROVENANCE}}` | `<dt>`/`<dd>` pairs: a timestamp, then one per option naming its source, then `Screenshots` with the time they were taken when the page has the section |

HTML-escape every substituted value except `{{HEADLINE}}` and `{{COMPARE}}`, and
assert no `{{` remains in the output before writing it.

## The "Side by side" section (`{{COMPARE}}`)

Each option's full page in a fixed-height window that scrolls, one column per
option, so a reviewer reads the options against each other without opening
them. It is part of the page by default, with no question to the user,
whenever the page presents 2 to 6 options to compare: first-round directions
and later rounds that compare variants alike.

`{{COMPARE}}` is empty, and the page has no section, when:

- there is one option, or the page is a site preview: nothing is being compared;
- there are more than 6 options;
- the screenshots could not be taken. The page still goes out, and the report
  says the section is missing and why.

**Neither call site writes the section or takes the screenshots by hand.**
`scripts/capture-compare.mjs` does both, from the options as they are served
beside the index, and never writes to an option's own files:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/capture-compare.mjs" \
  --root <the folder the index is written to> \
  --section <a file outside that folder> \
  "<option name>=<entry file, relative to the root>" ...
```

- It writes, per option, `assets/compare/<slug>-desktop.jpg` (the page drawn
  1440 wide, saved 960 wide) and `assets/compare/<slug>-mobile.jpg` (drawn
  and saved 375 wide), each the full page, under the root, so they sit next
  to the index and are published with it. Web fonts and lazy images have
  loaded before each is taken. About 400 to 600 KB each.
- It writes the section's HTML to `--section`. Read that file and substitute
  it for `{{COMPARE}}` as it is. The option names and entry paths passed in
  are the ones in `{{OPTIONS}}`, in the same order, so each column's link is
  the link in the table of contents.
- Its last line is `COMPARE_OK`, `COMPARE_SKIP` or `COMPARE_FAIL`. On anything
  but `COMPARE_OK` it leaves no screenshots and no section file:
  `{{COMPARE}}` is empty. It is all or nothing, because a comparison with a
  column missing misleads.
- It needs Chrome, Chromium, Edge or Brave on the machine (`CHROME_PATH`
  names another). Without one it ends `COMPARE_FAIL`.

What the script writes, which a template must style:

```html
<section id="compare" class="compare" aria-labelledby="compare-title">
  <div class="compare__top">
    <div>
      <h2 id="compare-title">Side by side</h2>
      <p class="compare__lede">…</p>
    </div>
  </div>
  <div class="cols">            <!-- cols--two for 2 options, cols--four for 4 -->
    <section class="col" aria-labelledby="compare-1">
      <div class="col__head">
        <span class="col__num" aria-hidden="true">1</span>
        <h3 id="compare-1">Option name</h3>
      </div>
      <div class="win" tabindex="0" role="region" aria-label="Option name, full homepage (scrolls)">  <!-- win--tall for 2 options -->
        <picture>
          <source media="(max-width: 48rem)" srcset="assets/compare/01-slug-mobile.jpg" width="375" height="…">
          <img src="assets/compare/01-slug-desktop.jpg" width="960" height="…" alt="…" loading="lazy" decoding="async">
        </picture>
      </div>
      <a class="col__open" href="01-slug.html">Open Option name</a>
    </section>
    …
  </div>
</section>
```

A template implements the section by placing `{{COMPARE}}` after the table of
contents and before provenance, and by styling those classes so that:

- `.cols` is three columns, and wraps to a second row for 5 and 6 options;
  `.cols--two` is two columns; `.cols--four` is four columns, and two by two
  where four would be too narrow to read;
- at `48rem` and below every variant is one column. That is the width at
  which `<picture>` swaps in the phone screenshot, so the two must agree;
- `.win` has a fixed height (taller for `.win--tall`), `overflow-y: auto`, and
  `overscroll-behavior: contain`, so scrolling inside a window does not drag
  the page. The image fills the window's width at its own height;
- `.win` shows the template's focus ring. It is a keyboard stop
  (`tabindex="0"`, `role="region"`, an `aria-label`), which is how someone
  without a pointer scrolls it;
- `.col__open` is at least 44px tall.

Copy the block under "Side by side" in `design-options-index.html` and
restyle it, without renaming a class.
