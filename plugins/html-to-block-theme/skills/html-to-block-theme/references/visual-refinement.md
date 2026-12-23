# Visual refinement: compare original vs WordPress in the browser

After a section's block markup is written and validated, refine it against the original design in a real browser. Use the **Claude in Chrome** browser tools (`mcp__claude-in-chrome__*`, provided by the Claude in Chrome extension), unless the plugin's `browser` setting names a skill (`SKILL.md` § The browser; a builder finds it in its own instructions, § Refine). Every tool this guide names, and every step about tabs, permissions or a hidden tab, is for Claude in Chrome: that skill says what takes its place. If the tools are deferred in-session, load everything needed in **one** ToolSearch call — e.g. `select:mcp__claude-in-chrome__tabs_context_mcp,mcp__claude-in-chrome__tabs_create_mcp,mcp__claude-in-chrome__navigate,mcp__claude-in-chrome__browser_batch,mcp__claude-in-chrome__computer,mcp__claude-in-chrome__javascript_tool,mcp__claude-in-chrome__read_page,mcp__claude-in-chrome__tabs_close_mcp` — never one call per tool. There is no substitute for the comparison harness: a screenshot of the WordPress side alone is not a comparison, and a view that was not compared in the harness is not finished. When the extension cannot run scripts, the Chrome DevTools MCP drives the same harness (§ Session setup).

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

- `a` is the design file's path on the design server, as it is in the design directory (`about.html`, `about/index.html`), and `b` is the WordPress page's full address on the site's `localhost` URL. A path is read from the server's root, with or without a leading slash.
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
| `await h2bt.pages()` | Each pane's width, document height and sideways overflow, with the elements that reach past the edge. |
| `await h2bt.compareText( options )` | Pairs the text of `a` and `b` (the first pane of each, in a strip too) and returns only the differences, text that only one pane has included (§ Compare text, not elements). |
| `await h2bt.compareLayout( options )` | Says where the same words and pictures stand in `a` and `b`: what `moved` sideways, the `gaps` between neighbours that differ, the `types` that differ, and what only one page has (`only_a`, `only_b`). It pairs by content and not by order, and one cause is one entry with a `count`. For the block editor (§ The editor canvas). Options: `a`, `b` or `root` (selectors), `tolerance` (pixels, 8 by default), `types: false` to leave the type out. |
| `await h2bt.domFacts( index[, root] )` | Lists what one pane's DOM says without judgement, as `duplicate_ids`, `unnamed`, `empty_links` and `empty_text`, each holding its first fifty items, with the full numbers in `counts`. § Checks to run before the final validation says what each holds. `index` is a number, or `'a'` or `'b'`; `root` is a selector that narrows it, such as `'main'`. |
| `await h2bt.faults( index[, root] )` | Lists what is broken in one pane's page, with no original to compare it to: sideways `overflow`, `overlaps`, `cut` text, `broken_words` and `empty` blocks, each list holding its first twenty items, with the full numbers in `counts`. § Content the design does not show says how to read it. |
| `await h2bt.weight( index[, options] )` | Says what one pane's page sends on a first load: `kb` by type, the five `largest` files, the `fonts`, the `failed` requests, and `oversized`, the images sent larger than they are drawn. It gives no loading time. Call it after `ready()` on a page loaded at the width in question, before `prepare()`, `resize()` or `sweep()`. § What a page sends says how to read it. |
| `await h2bt.sweep( widths, task[, height] )` | Resizes to each width in turn and runs a task (§ Sweep widths in one call). |
| `await h2bt.saveRendered( index, name )` | Stores one pane's page as the browser drew it, through the sink, for a mirrored page that its scripts draw (`live-site-guide.md`). After `ready()` and before `prepare()`. |
| `await h2bt.sink( name, data )` | Writes `data` to `<sink-dir>/<name>.json` on disk, also when the harness was loaded from the WordPress origin. Rejects when nothing stored it. |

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
4. **A builder cannot answer a permission prompt.** When the extension asks before running a script and nobody answers, `javascript_tool` times out while `navigate` and screenshots still work. The extension can start asking in the middle of a session, after earlier scripts ran. Where the Chrome DevTools MCP is installed, it can load the same harness (`new_page`, then `evaluate_script` for `h2bt.*`), sink included. Its browser is not logged in to WordPress: log it in for the editor canvas as that section says. It writes screenshot and script files only inside its own workspace roots: take screenshots inline, and keep long results with `h2bt.sink()`.
5. This drives the user's **real Chrome** — tabs are visible on their screen, and the extension needs site permission for `127.0.0.1`/`localhost`. Close the tabs with `tabs_close_mcp` when the view's refinement is done; don't leave strays behind.

## The two URLs

- **Original** — the design file served locally by `serve-html.sh`: `<base-url>` followed by the file's path in the design directory (`about.html`, `about/index.html`). (Serving, not `file://`, so relative CSS/JS/assets resolve.)
- **WordPress output** — the site's `localhost` address (`site.url` in `run.json`) plus the path for this view's target: the front page, a template's representative URL, or the page slug for shared-wrapper content.

## Widths and heights to check

The run's widths are in `<site-path>/.h2bt/run.json` (`widths`, `narrowest`): the orchestrator settles them once, from the design's media queries, so that every view is swept at the same ones. They follow these rules. A sensible default set if the design gives no signal: desktop `1440×900`, tablet `768×1024`, mobile `390×844`.

- **One pixel either side of every breakpoint.** Where a `max-width` rule and a `min-width` rule overlap at exactly one width, a measurement taken at that width describes that width only.
- **The narrowest width the design must hold** (320px unless the design says otherwise), for sideways overflow. A closed hover card or menu that is still laid out widens a narrow page.
- **`1900px`, on every view, whatever breakpoints the design declares.** Designs are usually authored narrower, so this is where unconstrained containers, stretched images, and full-bleed backgrounds that should stop at a max-width break. It is a sanity pass, not a pixel-match target: fix anything that visibly breaks; don't chase 1:1 fidelity at a width the design never specified.
- **A token the run made fluid is matched at its two ends only.** Between them a stepped original and the build differ by decision (`theme-json-guide.md` § Fluid tokens). Before treating a difference in height or in line breaks at a width in between as a defect, read the token's computed value in both panes at that width. Where the token accounts for the difference, it goes into the drift list as decided, and is not fixed.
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

- **Sideways overflow at the narrowest width:** `h2bt.pages()` lists the elements whose right edge passes the viewport, not just a number. A word that cannot break is not an element, so the list is then empty. Fixing overflow has two follow-ons to report: with site-wide scrollbar styling every scrolling block grows by the scrollbar's height, and once a wide block is contained an unbreakable word may still widen a phone page.
- **Seams:** look at every join between two dark full-width blocks over a light page at a fractional stage scale (`&scale=0.83`). A light hairline means the 1px overlap is missing (`mapping-guide.md` § Layout traps).
- **Loading state:** an image that points at a theme file reserves no space. To measure what moves while one loads, point a clone of the image at a loopback port that accepts connections and never answers.
- **The first screen's largest image:** read its `loading` attribute (`standards.md`).
- **What the page sends:** `h2bt.weight( 'b' )` at desktop and at phone width (§ What a page sends). The fix for an oversized image is an attribute of its block, so it comes before the last validator call.
- **Focus:** key presses do not move focus in a hidden tab, so `:focus-visible` cannot be observed there. What can be checked statically: list every rule whose selector contains `:focus`, strip the pseudo-class and test the element with `matches()`. No match means the browser's default ring, which follows the element's corner radius, provided no rule that matches the element without `:focus` declares `outline`: any author declaration beats the browser's own rule, so list those too. A match is not a ring: read the `outline` and `box-shadow` of the rule that wins. A plugin's `outline: none` that wins, by `!important` or by printing later, leaves the control with nothing (`standards.md` § Accessibility).
- **What the page's DOM says without judgement.** In the build's pane, on every view, list: ids that occur more than once; form controls with no `label`, `aria-label` or `aria-labelledby`, and buttons and links with no accessible name; links whose `href` is `#` or empty. `h2bt.domFacts( 'b' )` returns the three lists, and a fourth, `empty_text`: paragraphs, headings, list items, captions and quotations that are rendered and hold nothing, such as a bound paragraph whose value came back empty (`custom-blocks-guide.md` § Dynamic content from meta). Such an element can take no space and still be read out. Run it on each state of the view too: a search that finds nothing, a post with comments closed. An unnamed control that has a placeholder or a title says so (`only`), the name it computes is near the browser's and not the browser's own, and the first three lists read elements that are not rendered too: a closed menu's button needs its name once the menu opens. Each item is fixed, or named in the report with its page. A plugin prints some of them (two forms with the same field ids, a button drawn only by an icon, an input named only by its placeholder), and they are still the page's. One build's pull request said every accessibility defect found was fixed; a QA pass then listed five such items, each readable from one page load.
- **A `#` link copied from a live original is a question, not content.** It goes on the "found, not changed" list (`live-site-guide.md` § Defects of the original) with its page, for the site's owner. The audit counts such links in the markup (`link_review`), and leaves out a block whose `url` is bound: its stored `#` is replaced when the block renders. One that a handoff's documents declare a placeholder is in the content status already (`SKILL.md` § Report).
- **An accessibility fix is proved, not left as "cannot be proved here".** Where the proof is a form that is sent, send it on the build site with mail and outbound requests refused (`jetpack-forms-guide.md` § Accessibility), read what was stored, and delete the test entries. Never in the original's pane (§ JS-driven sections). One fix first reported as unprovable was proved that way.

## What a page sends

`h2bt.weight( 'b' )` reads what does not depend on the host: how much the page sends, and whether it has to. Load the harness fresh for each of two widths, desktop and phone (`&w=`), and call it straight after `ready()`. `not_first_load` in the answer means that `prepare()` or a resize came first and lazy images were counted: load the page again. `logged_in` means the toolbar's own files were counted: use a window that is not logged in. A hidden tab loads no lazy image, so a lazy image on the first screen is then missing from `kb`. `entries_capped` means the page made 250 requests or more and the browser stopped recording: the numbers are the least it sends, and the report says so.

| In the answer | What to do |
|---|---|
| `oversized` | Fix each on the block: `mapping-guide.md` § Images, *The size a block names*. `drawn` is the width the image has on the page, `told` the width its `sizes` attribute claims, `gets` and `enough` the files a browser takes and would need, in pixels, and `saves_kb` the difference. `one_size` marks an image with no `srcset`, such as a theme file: make the file itself smaller. At phone width an image in a narrow column can stay listed, because WordPress writes `100vw` there: report that one, and add no filter for it. |
| `failed` | Fix each: a wrong address, or a file that was not imported. `status` is 0 when nothing answered. |
| `fonts` | Compare with `h2bt.weight( 'a' )`. A font file the design's page does not load is a face the build asks for by mistake. A file that is not WOFF2 is converted. |
| `kb` | Goes in the report beside the design's, unjudged. Text is counted as gzip would send it. A build that sends more scripts or styles than its design says which block or plugin they come from. The design's images are the originals, so its `image` is no target, and its `oversized` is not read. |

**Take no loading time from a local site, and fix nothing because of one.** Studio sends text uncompressed and has no page cache. On one build, over a throttled connection, the first screen's text was painted before the HTML of the picture above it had arrived, and then moved: a layout shift of 0.44, where 0.25 is already poor. With the same page sent through gzip it was 0.004. The loading times are measured on the host, after the site is delivered.

## Content the design does not show

A design shows its content at its best: short titles, a picture for each entry, a full list. The site's owner will add the rest. A comparison with the design cannot find what breaks then, because the design has nothing to compare with.

1. **Add the samples,** once every view is built. Record them under `temporary` in `run.json` first.

   ```bash
   bash "<plugin-root>/scripts/sample-content.sh" add --site-path "<site-path>"
   # VIEW post-long-title http://localhost:8881/…
   # H2BT_SAMPLES_OK posts=3 products=7 orders=1 views=23
   ```

   It makes posts with a long title, no featured image and no excerpt, and a category with one entry and one with none. With WooCommerce active it also makes a product with a long name, six images and a long description, one on sale, out of stock, with no image, sold elsewhere, grouped, and with three attributes; a product category with one product and one with none; and a guest's order. It sends no mail, webhook or outside request, and schedules nothing that would.
2. **Check each address it prints, and every other view that lists posts or products:** the homepage, the posts index, a related-entries row. The sample posts are the newest, and the sample products are featured and first in the default order, so such lists show them. Load the harness with the address as `a` and sweep the run's widths:

   ```js
   await h2bt.ready(); await h2bt.prepare();
   await h2bt.sweep( [ 1440, 768, 390, 320 ], () => h2bt.faults( 'a' ) );
   ```

   In a store, load the harness from the WordPress origin in a context that is not logged in. Check `cart` first, while it is empty. Then open the two `cart-add-…` addresses in that same context, which fill it, and check `cart` again and `checkout`.
3. **Look at each once,** at desktop and phone width. The harness does not judge a crop, a stretched picture or an awkward gap. The sample images have a frame and a cross, in six shapes, so that what a crop takes away shows.
4. **Fix the theme, not the sample,** and check again.
5. **Remove the samples.** It must end `left=0`. It finds them by a mark, so it also works after a run that was interrupted. In a store, WooCommerce has to be active.

   ```bash
   bash "<plugin-root>/scripts/sample-content.sh" remove --site-path "<site-path>"
   ```

| In the answer | What it is |
|---|---|
| `overflow`, `past` | The page is wider than the window, and the elements that reach past it. Always a fault. |
| `overlaps` | Two texts, or a text and a control, drawn over each other: `a`, `b`, the size of the shared area in `px`, and how far down the page (`at`). A fault unless the design draws it so. What is fixed or sticky is left out, so look at a sticky bar yourself. |
| `cut` | Text that ends at the edge of a box, or of the page, that hides the rest. `how` is `clipped`, `page edge`, `ellipsis` or `clamped`. The last two are often meant: a card that shows two lines of an excerpt. A title or a price that is cut is a fault. |
| `broken_words` | A word split over two lines with no hyphen. In a narrow card or a large heading, reduce the size or widen the column before changing how words break. |
| `empty` | A block that takes up room and shows nothing: the frame of a missing picture, a group kept open by its padding. `background_image` marks one that may be a picture. |

A post type of the site's own gets no samples from the script. Make the same cases by hand for each one that a template lists or shows, record them under `temporary`, and delete them afterwards.

Checked on WordPress 7.2 with WooCommerce 11.4.1 and Ipsum, a theme WordPress ships: a long category name, the gallery of a product with six images, the grouped product's table, the three-attribute form and the filled cart each ran off the page at 320px. No whole build has run with this step.

## The editor canvas

A person edits the build in the block editor, so each view is compared with its design there too, at desktop and at phone width, after its final validation. **What stands in the wrong place, at the wrong distance or in the wrong type is fixed, as it is on the front end.** What the editor puts there itself is not drift: its title field, its placeholders, a sample value for a bound field, a script's effect that does not run.

The harness shows the canvas beside the design, at the width asked for and without the editor's own bars:

```
<site-url>/_h2bt/viewport.html?a=<full address of the design file>&b=<editor address>&w=<width>&h=<height>
```

- **Load it from the site's origin,** where the login is, with the design as a full address (`http://127.0.0.1:<port>/about.html`). Encode both addresses: an editor address has an `&` of its own.
- **The editor address is the Site Editor's,** also for a page or a post. WordPress isolates `post.php`, and no other page can read it.

  | View | `b`, after `<site-url>/wp-admin/site-editor.php` |
  |---|---|
  | A page | `?p=/page/<id>&canvas=edit` |
  | A post, shown in its template | `?postType=post&postId=<id>&canvas=edit` |
  | A template, with its header and footer | `?p=/wp_template/<theme>//<slug>&canvas=edit` |

- **Not logged in?** `ready()` says so. On a Studio site open `<site-url>/studio-auto-login?redirect_to=/wp-admin/` in the same tab, which asks for no password. Never type one.
- **Then** `await h2bt.ready()`, `await h2bt.prepare()` and `await h2bt.compareLayout()`, on a fresh load at each of the two widths, and a screenshot of each. `ready()` scrolls the canvas through until the editor has finished with every block; a block it names under `still_loading` had not, and is not judged. The harness also chooses the editor's own Tablet or Mobile preview for the width, because the editor prints a block's styles for a state by that choice.

| In the answer | What it means |
|---|---|
| `moved` | `left`: how far the line or picture starts from its place in the design. Many items moved by the same distance are one cause, most often a wrapper (below). `right: "differs"`: it starts in place and ends elsewhere, so its column has another width or its text wraps differently. |
| `gaps` | The space between two neighbours, in the design (`a`) and in the editor (`b`). A large negative one is two things laid over each other: look at the screenshot. |
| `types` | Size, weight, colour, line height and underline. |
| `only_a`, `only_b` | A page opens without its template, so the header, the footer and what else the template prints are only in the design. Anything of the page's own content there is missing from the canvas. |

A page whose template prints no title still shows the editor's title field, which can pair with a menu item of the same name: pass `{ b: '.is-root-container' }`. A template shows sample values, and its query loop the site's latest posts: judge its header, footer, headings and spacing, and not the words it fills in.

- **Read, do not edit.** Type nothing and insert nothing, so that the editor has nothing to save. The harness keeps the "Leave site?" dialog from opening.
- **In an editor tab of its own, a part that holds a plugin block can open with unsaved changes** (a Jetpack form adds its default attributes when it loads). Leaving the tab then raises the browser's "Leave site?" dialog, which stops the extension. Discard the edit first, `wp.data.dispatch( 'core' ).clearEntityRecordEdits( 'postType', 'wp_template_part', '<theme>//<slug>' )`, or run `window.addEventListener( 'beforeunload', ( e ) => e.stopImmediatePropagation(), true )` in the tab before navigating away. Neither saves anything.
- **What to check besides:** the editor reports no invalid block, every section of the view is there and visible, and nothing is collapsed to no height, laid over its neighbour or unstyled.
- **The editor holds the blocks the content stores.** For markup that carries locks (`templateLock`, `lock`), compare the number of blocks in the editor's store, inner blocks included (`wp.data.select( 'core/block-editor' ).getGlobalBlockCount()`), with the number of named blocks `parse_blocks()` finds in the stored content, inner blocks included: it returns the whitespace between blocks as blocks with no name. Then read `wp.data.select( 'core/editor' ).isEditedPostDirty()`. The counts are equal and the post is not dirty. A lock can empty a block on load while every block still reports valid (`mapping-guide.md` § Locks in stored markup). Seen on WordPress 7.1.4 with a scripted probe of the editor; the selector was read in that version's block editor. Compare on a post with no synced pattern and with the template hidden: the store also holds a synced pattern's own blocks and the template's, which the stored content does not (derived from how the editor loads them, not tried).
- **Where to look when a section is right on the front end and wrong here:**
  - the template's `main` is not around a page's content here, so the width, the padding and the column it sets are missing, and everything stands in the middle of the canvas. One editor rule mends every page (`block-styles-guide.md` § Post content, and the plain blocks inside it);
  - two items of a grid on one row at phone width: the grid's children name no row (`mapping-guide.md` § Per-viewport values, states and visibility). Mend this one always: saving the page breaks the front end too;
  - a wrapper of the editor's own between two elements a rule joins with `>`: it puts the text of a list item in a `div`, and the fields of a plugin's form in another. Write the rule as a descendant where nothing else matches it;
  - a rule that hangs on something only the front end has: `.wp-site-blocks`, the template around a page's content, a class a view script adds;
  - content a script reveals. A view script does not run in the canvas, so a start state of `opacity: 0` or a transform stays there. Scope the hidden state to where the script runs;
  - the root stylesheet missing from `add_editor_style()` (`standards.md`).
- **Fix what the theme causes,** in the block's stylesheet or, for the editor's own wrappers, in the editor's (`block-styles-guide.md`, the same section), then compare again. Three rounds, as on the front end (§ Convergence policy). What only a rule against the editor's editable elements would mend, or a plugin's own preview, goes in the drift list with the editor as its viewport, the distance it is out by and why it stays. "The canvas need not match" is not a reason.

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
