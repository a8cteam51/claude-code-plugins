# Visual refinement: compare original vs WordPress in the browser

After a section's block markup is written and validated, refine it against the original design in a real browser. Use the **Claude in Chrome** browser tools (`mcp__claude-in-chrome__*`, provided by the Claude in Chrome extension). If the tools are deferred in-session, load everything needed in **one** ToolSearch call — e.g. `select:mcp__claude-in-chrome__tabs_context_mcp,mcp__claude-in-chrome__tabs_create_mcp,mcp__claude-in-chrome__navigate,mcp__claude-in-chrome__browser_batch,mcp__claude-in-chrome__computer,mcp__claude-in-chrome__javascript_tool,mcp__claude-in-chrome__read_page,mcp__claude-in-chrome__tabs_close_mcp` — never one call per tool. There is no substitute for the comparison harness: a screenshot of the WordPress side alone is not a comparison, and a view that was not compared in the harness is not finished. When the extension cannot run scripts, the Chrome DevTools MCP drives the same harness (§ Session setup).

## The comparison harness

Do not set a width by resizing the browser window. `resize_window` cannot go below 500px, cannot exceed the display, and can leave the window unchanged while reporting success. The plugin ships a harness page that loads the original and the WordPress page in iframes of an exact CSS width and height, and scales the stage to fit the window.

`serve-html.sh` serves it with the design files:

```bash
bash "<plugin-root>/scripts/serve-html.sh" --ensure --site-path "<site-path>" --dir "<design-dir>"
# H2BT_SERVE url=<base-url> pid=<pid> state=<site-path>/.h2bt/serve.json … reused=<yes|no>
# H2BT_HARNESS url=<base-url>_h2bt/viewport.html site_copy=<site-path>/_h2bt/viewport.html sink=<dir>
```

- **The server's address is in `<site-path>/.h2bt/serve.json`** (`url`, `harness`, `sink`), not in anyone's memory. `--ensure` reuses the server when it still answers and starts a new one, on a new port, when it has died: run it whenever the original stops loading, and read the file again. `--dir` is only needed before the run has a `run.json`: after a `--stop`, which removes `serve.json`, `--ensure` takes the directory from the run's `design_dir`. A start that cannot be made ends with `H2BT_SERVE_FAIL reason=<why>`.
- `--site-path` places a copy of the harness in the site, at `<site-path>/_h2bt/viewport.html`, which the site serves at `<site-url>/_h2bt/viewport.html`. A page on the other origin is reached through that copy, which relays requests to the page it frames. `--stop --site-path <site-path>` stops the server and removes the copy; it is outside `wp-content`, so never inside a project repository.
- **Everything is loopback-only.** The harness does nothing unless it is served from `localhost`, `127.0.0.1`, `[::1]` or a `*.localhost` name, frames only such addresses, and its relay answers only a loopback origin. Address the Studio site by its `localhost:<port>` URL.

Open one tab on the harness:

```
<base-url>_h2bt/viewport.html?a=<original-path>&b=<wordpress-url>&w=<width>&h=<height>
```

- `a` is the design file's path on the design server, as it is in the design directory (`about.html`, `about/index.html`), and `b` is the WordPress page's full address on the site's `localhost` URL. A path is read from the server's root, with or without a leading slash. With no original, `a` is the WordPress page's full address and `b` is left out.
- **To change pages, load a new harness URL.** Setting a pane's `src` from a script stops the relay answering.

- `a` and `b` sit side by side as panes 0 and 1, at the same width. `&strip=<n>` shows each page as n consecutive screenfuls, so one capture covers a whole page: `a`'s panes are then 0 to n-1 and `b`'s n to 2n-1, so pane 1 is the original's second screenful, not the build. Name a pane `'a'` or `'b'` wherever an index is taken, and it is the first pane of that page in either layout. `&scale=<n>` sets the stage scale; `&y=<px>` the starting scroll.
- Drive it with `javascript_tool` through `window.h2bt`:

| Call | What it does |
|---|---|
| `await h2bt.ready()` | Resolves when every pane has loaded, with each document's size and the HTTP `status` of its address. A pane that says `404` has a wrong address, unless the view is the not-found page: it loads like any page, and comparing against it compares nothing. Rejects after 30 seconds (`&wait=<seconds>`) when a pane never finishes loading: reload, and if it repeats load each page on its own. |
| `await h2bt.prepare()` | Loads lazy images, switches transitions off, waits for fonts and images, and for core accordions and tabs to hydrate, in every pane. Reports each pane's pending images and whether the browser prefers a dark scheme, and only when there are any: `stylesheets_failed` (a stylesheet refused or missing), `families_without_face` (a font family no loaded face draws: a web font that did not load, or one only this machine has), `unsized` images (complete with no size: broken, or not painted yet) and `unhydrated` (accordions and tabs still in their server state). Call it before measuring, and fix what it reports before trusting a number. |
| `await h2bt.scroll( y )` | Scrolls every pane together. |
| `await h2bt.run( index, source )` | Evaluates a function body with `( doc, win )` in one pane and resolves with its JSON-safe result. `index` is a number, or `'a'` or `'b'`. |
| `await h2bt.resize( width[, height] )` | Sets every pane to a new CSS width (and height) without a reload, and sends each pane a `resize` event, which a hidden tab does not: a script that measures on resize (a sticky header's height) would otherwise keep the old width's values. A state a script sets only on load still needs the page loaded fresh at that width. |
| `await h2bt.pages()` | Each pane's width, document height and sideways overflow, with the elements that reach past the edge, and `cut`: the text and controls that an ancestor hiding its sideways overflow cuts off, as a count and the first eight (§ Checks to run before the final validation). |
| `await h2bt.compareText( options )` | Pairs the text of `a` and `b` (the first pane of each, in a strip too) and returns only the differences, text that only one pane has included (§ Compare text, not elements). |
| `await h2bt.domFacts( index[, root] )` | Lists what one pane's DOM says without judgement, as `duplicate_ids` (the ids that occur more than once), `unnamed` (the form controls with no label, and the buttons and links with no accessible name), `empty_links` (the links whose `href` is `#` or empty), `headings` (`skipped`, the headings more than one level below the one before them, and `empty`), `small_targets` (the links and controls under 24px in either direction) and `low_contrast` (the text under 4.5:1 against its background, 3:1 when large, and the fields whose border and fill are both under 3:1), each holding its first fifty items, with the full numbers in `counts` (the headings' as `skipped_headings` and `empty_headings`), which also gives `h1` and `over_media` (§ Checks to run before the final validation). `index` is a number, or `'a'` or `'b'`; `root` is a selector that narrows it, such as `'main'`. |
| `await h2bt.sweep( widths, task[, height] )` | Resizes to each width in turn and runs a task (§ Sweep widths in one call). |
| `await h2bt.sink( name, data )` | Writes `data` to `<sink-dir>/<name>.json` on disk. The sink is on the design server: the harness tries its own origin, then each pane's. When every pane is on the WordPress origin (a plugin's page with no original), add `&sink=<base-url>_h2bt/sink/` to the harness URL. Rejects when nothing stored it. |

**Keep results small, and send large ones to the sink.** `javascript_tool` cuts a result at about 1,000 characters, and withholds one that looks like `key=value` pairs or holds markup or addresses. Return short JSON: counts, keys that differ, a summed difference. Send anything longer with `h2bt.sink()` and read the file with a script that prints only the differences.

What the harness cannot show:

- An iframe does not emulate touch or `hover: none`.
- The extension's hover does not reach a cross-origin pane. To test `:hover` on the WordPress page, load the harness from the WordPress origin (`<site-url>/_h2bt/viewport.html?a=<wordpress-path>&b=<original-url>`), so that page is the same-origin pane.
- A state kept in a cookie, such as a filled WooCommerce cart, when the harness comes from the design server: the WordPress pane is then a cross-site frame, and its session cookie is not stored. Load the harness from the WordPress origin, as for hover.
- **A page that refuses to be framed from another origin,** when the harness comes from the design server. WooCommerce's account and checkout pages send `X-Frame-Options: SAMEORIGIN` and `frame-ancestors 'self'`, and `h2bt.ready()` rejects with a cross-origin `SecurityError`. Load the harness from the WordPress origin, as for hover (`woocommerce-guide.md` § Before building).
- **A script that waits for `transitionend`** (a carousel finishing a move) waits for ever once `prepare()` or `resize()` has switched transitions off: `a8csp/carousel` never finished its first move in the harness. Check such a behaviour in a page of its own.
- A tab that reports `visibilityState: hidden` stalls scroll timelines, smooth scrolling and transitions, loads no lazy image, sends no resize event, and moves no focus on a key press. After five minutes hidden it also runs timers once a minute. `prepare()` and `resize()` work around the first four, and the harness's own waits run on a message channel, which is not throttled; a wait you write in a pane does the same, or it stalls. A screenshot forces a frame.
- **A `click()` or `focus()` run in a pane does not make `:focus` match,** and a real click sent to a pane of an unfocused tab can close a dialog that watches `focusout`. A state that depends on focus or on a pointer sequence is checked in a page of its own (§ JS-driven sections).

## Session setup

1. Call `tabs_context_mcp` once before any other browser tool — it returns the tab group and valid tab ids. Never reuse tab ids from an earlier session.
2. Create **one tab** for the harness with `tabs_create_mcp` and `navigate` it to the harness URL. Open a second tab on a page directly only when something needs real interaction with it.
3. Run `await h2bt.ready()` and `await h2bt.prepare()` before the first measurement, and `prepare()` again after any reload.
4. **A builder cannot answer a permission prompt.** When the extension asks before running a script and nobody answers, `javascript_tool` times out while `navigate` and screenshots still work. The extension can start asking in the middle of a session, after earlier scripts ran. Where the Chrome DevTools MCP is installed, it can load the same harness (`new_page`, then `evaluate_script` for `h2bt.*`), sink included. Its browser is not logged in to WordPress, so the editor canvas still needs the extension. It writes screenshot and script files only inside its own workspace roots: take screenshots inline, and keep long results with `h2bt.sink()`.
5. This drives the user's **real Chrome** — tabs are visible on their screen, and the extension needs site permission for `127.0.0.1`/`localhost`. Close the tabs with `tabs_close_mcp` when the view's refinement is done; don't leave strays behind.

## The two URLs

- **Original** — the design file served locally by `serve-html.sh`: `<base-url>` followed by the file's path in the design directory (`about.html`, `about/index.html`). (Serving, not `file://`, so relative CSS/JS/assets resolve.)
- **WordPress output** — the site's `localhost` address (`site.url` in `run.json`) plus the path for this view's target: the front page, a template's representative URL, or the page slug for shared-wrapper content.

## Widths and heights to check

The run's widths are in `<site-path>/.h2bt/run.json` (`widths`, `narrowest`): the orchestrator settles them once, from the design's media queries, so that every view is swept at the same ones. They follow these rules. A sensible default set if the design gives no signal: desktop `1440×900`, tablet `768×1024`, mobile `390×844`.

- **One pixel either side of every breakpoint.** Where a `max-width` rule and a `min-width` rule overlap at exactly one width, a measurement taken at that width describes that width only.
- **The narrowest width the design must hold** (320px unless the design says otherwise), for sideways overflow. A closed hover card or menu that is still laid out widens a narrow page.
- **`1900px`, on every view, whatever breakpoints the design declares.** Designs are usually authored narrower, so this is where unconstrained containers, stretched images, and full-bleed backgrounds that should stop at a max-width break. It is a sanity pass, not a pixel-match target: fix anything that visibly breaks; don't chase 1:1 fidelity at a width the design never specified.
- **More than one height** for a view whose first block is at least a screen tall, including one shorter than its content.

### Sweep widths in one call

```js
// The same function body in every pane: only the widths where the panes disagree come back.
await h2bt.sweep( [ 1440, 1024, 1023, 768, 767, 390, 320 ], 'return doc.documentElement.scrollHeight;' );

// Or any task per width.
await h2bt.sweep( [ 1440, 390 ], async () => ( { pages: await h2bt.pages(), text: ( await h2bt.compareText() ).diffs.length } ) );
```

Thirty widths fit in a call or two. `resize()` uses no timer and no animation frame, which a hidden tab throttles: it reads a box to force layout.

## The loop (per section, converge fast)

1. **Capture both.** A screenshot of the harness tab (`computer` with `action: "screenshot"`) shows both panes at the same width and scroll. Captures are viewport-sized: use `h2bt.scroll( y )` to bring the section into both panes, or `&strip=<n>` to see a whole page at once.
2. **Compare.** Look at the rendered pair side by side. For the section under work, check: overall layout and order, spacing rhythm, type scale, colour, alignment, and image sizing/cropping.
   - **Look closer before calling it a match.** The stage is scaled to fit the window, and the bar above it shows the scale: two desktop panes come out at a little over half size, a strip at less. A capture at that size hides a font weight, a letter spacing, a corner radius, and an icon a pixel or two off its line. Capture the same region of each pane with `computer` `action: "zoom"`; its `region` is in the screenshot's coordinates.
   - Where the zoomed capture is no sharper (a display with one device pixel per CSS pixel), set `&scale=1` and scroll the harness page sideways to the second pane.
3. **Measure where the eye is unsure,** and at every width the eye will not see: `h2bt.pages()` for document height and overflow, `h2bt.compareText()` for text position and type, `h2bt.run()` for a computed style or a box.
4. **Fix at the right ladder rung.** Adjust block supports/`theme.json` first; reach for a block style variation next; custom behaviour (`custom-blocks-guide.md`) only for behaviour; documented custom CSS last.
5. **Reload and reassess.** Reload the harness tab after a change so you're not comparing against a stale render. Confirm a fix by reading the value it was meant to change (`h2bt.run()` for the computed style or the box), not by the capture: a rule that lost on specificity changes nothing, and at the stage's scale that can pass for fixed. Stop when the section is within tolerance (no perceptible difference at normal zoom) **or** after ~3 rounds with diminishing returns. Do not loop indefinitely — record the residual difference and its reason in the drift list, then move on.

## Measuring

### Compare text, not elements

Two pages that share no markup still share their text. `h2bt.compareText()` walks the text nodes of each pane in order, groups them by their nearest ancestor that is not inline, and pairs the groups one to one whatever the wrappers are. For each pair it compares the text, the type (size, weight, colour, line height, underline), a list item's marker, and where the ink starts and ends (`y`, the top of the first line; `x`, the right edge of the last, which moves when a line breaks differently).

```js
const result = await h2bt.compareText( { a: 'main', b: 'main', tolerance: 0.5 } );
await h2bt.sink( 'about-1440-text', result );
( { groups: result.groups, differing: result.diffs.length } );
```

- `a` and `b` (or `root` for both) are selectors of the region to compare. `boxes: true` also compares each group's block box; `types: false` skips the type.
- **Text that only one page has is a difference.** When the panes have different numbers of groups, `unpaired` gives the side and the count, and the first five such groups are in `diffs` with `only: "a"` or `"b"`. A page that ends early, or carries an extra block, therefore never compares as equal. Pairing is by order, so one missing group early on also shifts every pair after it: fix the first difference and compare again.
- **Screen-reader-only text is left out,** in both panes: text inside a box clipped to 1px (`clip: rect(…)` with `position: absolute`, `clip-path: inset(50%)`, or a 1px box with its overflow hidden). A design's "Play video" span inside a button, which the build carries as an image's `alt`, would otherwise shift every later pair by one. `hidden: true` includes it, to check that such text is there.
- **Text that one page splits into two blocks shifts every later pair as well.** A heading that the original breaks with a `display: block` span is two groups there and one group, with a line break, in the build. Compare such a page section by section, with `a` and `b` set to each section's selector, and compare the split element by the box of its text.
- Typographic quotes and dashes are treated as their plain forms, because WordPress texturises content.
- An emoji is compared by the `alt` of WordPress's replacement image. A mirror with its scripts removed shows the character where the live page and the build show the image, so the live page is the reference for that character.
- The ink matters for small labels. A block with a small font on a taller line centres its text; the same text as an inline element in a parent with a larger font hangs from the parent's baseline. The offset is under a pixel, which a box comparison never sees.

### Other measurements that paid off

- **Undo the intended differences for the test.** Inject the original's rules into the build's pane as a style sheet and expect the build to equal the original everywhere. What is left is real drift, and switching one injected rule at a time gives the size of each intended difference.
- **Reduce inside the page.** Collect every block's tag, top, height, left and width in both panes, then return a count and a summed height difference per tag.
- **Pair elements by order when both pages render the same stored HTML,** and count positions from an anchor (inside the content from its first element, below it from its end). One height difference is then reported once, not in every row after it.
- **A single template that repeats an archive's row** is diffed against it: cut the shared stretch out of both files and expect the known lines only.
- **A long pagination can be checked without the data.** Put the original's run of page links into the build's numbers container, in the markup core prints, and sweep.
- **Prove a rule or a script for plugin output in the page's real load order.** CSS injected into a loaded page comes last and wins a tie that the built file, printed before the plugin's stylesheet, loses (`block-styles-guide.md` § Selectors that surprise): inject it ahead of the plugin's stylesheet, or load the built file. A script pasted in after load finds markup that does not exist when the theme's footer script runs, where the plugin builds it on DOM ready: swap the script into a copy of the page's HTML and load that, and start it from a container the plugin prints in PHP. One focus ring and one theme script each passed the injected check and did nothing on the deployed page.
- **A state the sample data lacks** is rendered with a temporary filter (`custom-blocks-guide.md` § Test groundwork).
- **Which font file draws which weight** is measured here too (`theme-json-guide.md` § Font faces).

## Traps that are not drift

- **A page too short to scroll has no scrollbar,** so centred content sits half a scrollbar width away from the same content on a page that scrolls.
- **Scroll-driven animations** make a first-screen capture depend on scroll state. Compare with reduced motion first, then check the motion on its own.
- **Transitions do not advance in a hidden tab.** After a resize across a media-query boundary, any property under a transition (`transition: all` is enough) still reads its old value. `resize()` and `prepare()` switch transitions off. An original whose transition is declared `!important` beats that: add a rule with the original's own selector plus one class, then read.
- **Lazy loading is decided per page.** The same part's image can be lazy on one view and eager on another. In a hidden tab the lazy copy never loads and takes its box from rounded attributes, which reads as a 1px drift of a shared part on one view only. `prepare()` sets lazy images to eager in both panes.
- **An image inside a closed card** (`visibility: hidden`) reports a `naturalWidth` of 0 in a hidden tab until it is painted, although it has loaded: wait on `complete`. `img.decode()` on such an image may never settle; do not await it without a time limit. `prepare()` tries it briefly and lists what is left as `unsized`; a screenshot paints them.
- **The measuring browser's colour scheme changes what an original shows** when its CSS has `prefers-color-scheme` rules, even a force-light guard with slightly different colours. `prepare()` reports the scheme. To read the other one, delete the matching media rules through CSSOM in the same-origin pane.
- **A container that is a flow root** (`core/post-content`) holds its last child's margin where a plain block lets it collapse out, so container heights differ while nothing visible does. Compare what follows a box before trusting its height.
- **Equal bounding boxes do not prove a rotation:** plus and minus the same angle give the same box. Compare the computed `rotate` too.
- **In-page links.** A scripted check selects links whose `href` starts with `#`. Selecting on "contains #" also clicks external links that carry fragments, and the pane navigates away.
- **Every value an analyzer reports is derived from stylesheets, not measured.** Measure on the rendered page before a value goes into the blueprint or the theme.
- **Loading an editor stores a post.** Opening the Site Editor, or the block editor that the validator loads, can leave an empty `wp_global_styles` post for the active theme though nothing was saved. It overrides nothing: leave it.

## Checks to run before the final validation

Each of these can require a markup change, so they belong before the last validator call, not after it:

- **Sideways overflow at the narrowest width:** `h2bt.pages()` lists the elements whose right edge passes the viewport, not just a number. Fixing overflow has two follow-ons to report: with site-wide scrollbar styling every scrolling block grows by the scrollbar's height, and once a wide block is contained an unbreakable word may still widen a phone page. Read it a second time with collapsed content open: `h2bt.pages()` measures the page as it loaded, and an address, a long word or a table inside a closed accordion panel, `details` element or tab panel widens a phone page only while it is open. Open them all in the build's pane, then call `h2bt.pages()` again: `await h2bt.run( 'b', 'doc.querySelectorAll( "details" ).forEach( ( el ) => { el.removeAttribute( "name" ); el.open = true; } ); doc.querySelectorAll( ".wp-block-accordion-panel, .wp-block-tab-panel" ).forEach( ( el ) => { el.hidden = false; } ); return 0;' )`. Core closes an accordion panel and a tab panel with the `hidden` attribute (7.1.4); a plugin's own disclosure takes a `click()` on its toggle. The state lasts through `h2bt.resize()` and ends with a reload. One build's FAQ answer held an email address that did this, and the check as loaded read 0.
- **Text and controls cut off where nothing scrolls:** an ancestor that hides its sideways overflow (`overflow-x: hidden` or `clip`) cuts off what runs past its edge and widens nothing, so the overflow reads 0. `h2bt.pages()` lists these as `cut`, each with the pixels it loses and the ancestor, at every swept width. Each is fixed, or goes in the drift list with its width; one that both panes show is the design's. The list also holds what is cut on purpose: a marquee's items crossing its edge, a carousel built to show part of the next slide, a heading meant to bleed. What lies wholly outside the ancestor is left out (a carousel's other slides, a closed drawer), and so are a line its own block truncates with `text-overflow` and anything cut from above or below.
- **Seams:** look at every join between two dark full-width blocks over a light page at a fractional stage scale (`&scale=0.83`). A light hairline means the 1px overlap is missing (`mapping-guide.md` § Layout traps).
- **Loading state:** an image that points at a theme file reserves no space. To measure what moves while one loads, point a clone of the image at a loopback port that accepts connections and never answers.
- **The first screen's largest image:** read its `loading` attribute (`standards.md`).
- **Focus:** key presses do not move focus in a hidden tab, so `:focus-visible` cannot be observed there. What can be checked statically: list every rule whose selector contains `:focus`, strip the pseudo-class and test the element with `matches()`. No match means the browser's default ring, which follows the element's corner radius, provided no rule that matches the element without `:focus` declares `outline`: any author declaration beats the browser's own rule, so list those too. A match is not a ring: read the `outline` and `box-shadow` of the rule that wins. A plugin's `outline: none` that wins, by `!important` or by printing later, leaves the control with nothing (`standards.md` § Accessibility).
- **What the page's DOM says without judgement.** In the build's pane, on every view, list: ids that occur more than once; form controls with no `label`, `aria-label` or `aria-labelledby`, and buttons and links with no accessible name; links whose `href` is `#` or empty. `h2bt.domFacts( 'b' )` returns the three lists, and three more (the next item). An unnamed control that has a placeholder or a title says so (`only`), the name it computes is near the browser's and not the browser's own, and it reads elements that are not rendered too: a closed menu's button needs its name once the menu opens. Each item is fixed, or named in the report with its page. A plugin prints some of them (two forms with the same field ids, a button drawn only by an icon, an input named only by its placeholder), and they are still the page's. One build's pull request said every accessibility defect found was fixed; a QA pass then listed five such items, each readable from one page load.
- **Headings, target sizes and contrast come from the same call,** read on what is rendered. Each item is fixed, or named in the report with its page.
  - `headings.skipped` holds each heading more than one level below the one before it, with both levels, `headings.empty` each heading with no text, and `counts.h1` the number of first-level headings. A screen-reader-only heading counts, which is how a level the design skips is closed (`standards.md` § Accessibility).
  - `small_targets` holds each link and control under 24 by 24 CSS px, with its size: read it at the narrowest width. A link in a sentence is left out, and what a control holds and a pseudo-element laid over it as a hit area count towards its size. It is a list of sizes, not of failures: a 20px checkbox whose label is clickable is in it, and so is a short link with space around it.
  - `low_contrast` holds each text under 4.5:1 against its background (3:1 from 24px, or from 18.66px in bold), with both colours and the ratio, and each field whose border is under 3:1 against what is around it, unless its fill reaches 3:1 there. A translucent colour and an opacity, the element's own or an ancestor's, are mixed over the background colours behind them the way the browser paints them. Text over an image, a gradient, a cover or a layer laid over its container has no one colour behind it and is not scored: `counts.over_media` is how many, and those are judged by eye at every swept width. A background drawn by a positioned sibling that does not fill its container, or by a blend mode, gives a wrong ratio. Text at no opacity, the start state of a reveal, is left out, and an error or a success message is read only once its state is driven. A field's own text and placeholder, and anything in a shadow root or a frame, are not read.
- **A `#` link copied from a live original is a question, not content.** It goes on the "found, not changed" list (`live-site-guide.md` § Defects of the original) with its page, for the site's owner. The audit counts such links in the markup (`link_review`), and leaves out a block whose `url` is bound: its stored `#` is replaced when the block renders. One that a handoff's documents declare a placeholder is in the content status already (`SKILL.md` § Report).
- **An accessibility fix is proved, not left as "cannot be proved here".** Where the proof is a form that is sent, send it on the build site with mail and outbound requests blocked, read what was stored, and delete the test entries. Never in the original's pane (§ JS-driven sections). One fix first reported as unprovable was proved that way.

## The editor canvas

A person edits the build in the block editor, so each view is looked at there once, after its final validation. The canvas need not match the front end. It must not look broken.

- **Open it and read, do not edit.** A page opens at `<site-url>/wp-admin/post.php?post=<id>&action=edit`; a template or a part opens in the Site Editor. Type nothing and insert nothing, so that the editor has nothing to save or to warn about when the tab closes. The canvas is a frame on the same origin, so its document can be measured from the editor's tab.
- **A part that holds a plugin block can open with unsaved changes** (a Jetpack form adds its default attributes when it loads). Leaving the tab then raises the browser's "Leave site?" dialog, which stops the extension. Discard the edit first, `wp.data.dispatch( 'core' ).clearEntityRecordEdits( 'postType', 'wp_template_part', '<theme>//<slug>' )`, or run `window.addEventListener( 'beforeunload', ( e ) => e.stopImmediatePropagation(), true )` in the tab before navigating away. Neither saves anything.
- **What to check:** the editor reports no invalid block, every section of the view is there and visible, and nothing is collapsed to no height, laid over its neighbour or unstyled.
- **The editor holds the blocks the content stores.** For markup that carries locks (`templateLock`, `lock`), or that a script wrote, compare the number of blocks in the editor's store, inner blocks included (`wp.data.select( 'core/block-editor' ).getGlobalBlockCount()`), with the number of named blocks `parse_blocks()` finds in the stored content, inner blocks included: it returns the whitespace between blocks as blocks with no name. Then read `wp.data.select( 'core/editor' ).isEditedPostDirty()`. The counts are equal and the post is not dirty. A lock can empty a block on load while every block still reports valid (`mapping-guide.md` § Locks in stored markup). Seen on WordPress 7.1.4 with a scripted probe of the editor; the selector was read in that version's block editor. The store also holds what the stored content does not, a synced pattern's own blocks and the template's when the editor shows it: count only the post's blocks then. That is derived from how the editor loads them, not tried.
- **Where to look when a section is right on the front end and broken here:**
  - a rule that hangs on something only the front end has: `.wp-site-blocks`, the template around a page's content, a class a view script adds;
  - content a script reveals. A view script does not run in the canvas, so a start state of `opacity: 0` or a transform stays there. Scope the hidden state to where the script runs;
  - the root stylesheet missing from `add_editor_style()` (`standards.md`).
- Fix what the theme causes, and record the rest in the drift list with the editor as its viewport.

## Convergence policy

- **Tolerance:** minor sub-pixel/anti-aliasing differences are acceptable and expected — they are not drift. Drift is a visible difference in layout, spacing, colour, or type.
- **Ceiling:** ~3 refine rounds per section. If still off after that, the detail is probably blocked at a higher ladder rung than is worth paying for — record it (what differs, which rung would fix it, why it was not taken) rather than escalating endlessly.
- **Whole-file pass:** after all sections, sweep the view's widths for document height, overflow and text, then walk each page top to bottom at desktop and phone width (`&strip=<n>`, or `h2bt.scroll()` a screenful at a time) to catch what numbers do not show.

## What to record

For each file, the drift list captures: the section, the unresolved difference, the viewport(s) it appears at, the ladder rung that would close it, and why it was left (cost, JS dropped, unsupported layout). This feeds the final report so the user sees exactly where and why the output is not 1:1.

## JS-driven sections

For interactivity (menus, accordions, carousels), drive the state before comparing, so you are comparing equivalent states, not the original's open menu against WordPress's closed one.

**Check a phone menu with real clicks, in a page of its own, at phone width.** The same goes for any state that depends on focus or on a pointer sequence: a sub-menu, a hover card, a toggle that closes when focus leaves. A menu that passed the harness did not work for a visitor: its sub-menus were shown by `:has(:focus)`, a press on a link inside one moved the focus off the toggle first, the sub-menu hid, and the click landed on nothing. The harness cannot show it (a scripted click moves no focus), and a desktop window may refuse to be made narrow.

1. Open the WordPress page in a separate browser page that emulates a phone: Chrome DevTools `new_page` with an isolated context, then `emulate` with `390x844x2,mobile,touch`.
2. Click by element (a snapshot's `uid`), not by script: the toggle, then a sub-menu's toggle, then a link inside it.
3. **Read the page's address back.** The check is that the link navigated, not that the panel is visible. Then go back and try the item above the current page's item, and a link in the last sub-menu.

Never press a form's submit button in the original's pane: the mirror's guard blocks it (`live-site-guide.md`), and a page saved some other way has no guard and sends to the live site. In the harness, drive it in each pane with `h2bt.run( index, … )` (a `click()` on the toggle). For real pointer interaction, open the page in its own tab and use `computer` `left_click` (screenshot first to find the coordinates, or click by `ref` from `read_page`). Avoid clicking anything that opens a JS `alert`/`confirm` dialog — it blocks the extension. If a block's view script doesn't behave, check `read_console_messages` for script errors before guessing. Reproduce the behaviour per `custom-blocks-guide.md`.
