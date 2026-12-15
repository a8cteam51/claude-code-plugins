# Mapping guide: HTML/CSS → WordPress blocks

This is the source of truth for how design markup becomes block markup. Walk the HTML depth-first so nested structures resolve inside-out, and apply the escalation ladder to every styling decision.

## The escalation ladder (apply per design detail)

Resolve every visual detail at the **lowest** rung that achieves it. Record the rung used for each non-trivial decision so the report can justify it.

1. **Core block + block supports.** Express the detail through a core block and its supported attributes (spacing, colour, typography, border, dimensions, layout), drawing values from `theme.json` presets. This is the default — WordPress block properties are the de-facto styling mechanism.
2. **Block style variation** — registered and shipped per `block-styles-guide.md`. Use when a recurring custom class adds styling that supports cannot express, but is still "a variant of a core block."
3. **Custom behaviour** (`custom-blocks-guide.md`). Use only for genuine behaviour or markup beyond core supports: JS interactions, dynamic or repeating structures, or markup core blocks cannot produce. Core features come first (patterns, Block Bindings, the Interactivity API on existing blocks, variations and filters), then a block reused from the A8C Special Projects blocks monorepo, and only then a new block built in the monorepo. Never create a block in the theme.
4. **Documented custom CSS.** Last resort. Block-targeting CSS follows the same per-block-file rule as rung 2 (`block-styles-guide.md`). Keep each rule minimal, scope it tightly, and flag it in the report with the reason rung 1–3 could not do it.

Never invent block attribute names. Use documented globals (`className`, `anchor`, `style`, `backgroundColor`, `textColor`, `fontSize`, `fontFamily`, `align`, `layout`) plus the per-block attributes this guide spells out. The Studio validator catches drift after the fact, but every wrong name costs a fix round — get them right up front. Colour classes are `has-{slug}-background-color` / `has-{slug}-color`, **not** `has-background-color-{slug}`.

### Read the installed core, then probe

Attribute forms move between WordPress versions, and these guides are written for WordPress 7.2. Markup written from memory of an older core fails validation or is silently rewritten. Two checks cost one call each:

- **Read the block's `block.json`** in the site's core (`wp-includes/blocks/<block>/block.json`) for its attributes and supports before writing a block you have not written on this core. On WordPress 7.1, for example, text alignment on a paragraph, heading or button is `style.typography.textAlign`, not an `align` or `textAlign` attribute.
- **Render a probe** to see what an attribute prints, with no page or database write (`<plugin-root>` is the plugin's directory, which the skill and the builder's instructions give):

  ```bash
  bash "<plugin-root>/scripts/render-probe.sh" --site-path <site-path> --markup <markup-file> [--post-id <id>]
  ```

  It prints the HTML and the block-supports CSS the markup produced, with the PHP and WordPress versions. Use it wherever this guide says a form depends on the core version, and before building a section on an attribute form you have not confirmed. The probe runs `do_blocks()`, so it does not texturise text as a real page does.

## Element → core block

| Design markup | Core block | Notes |
|---|---|---|
| `<section>` / outer `<div>` wrapper | `core/group` | `align:full` for full-bleed; constrained layout for centered content. The structural workhorse. Every group carries a name (§ Name every group). |
| Horizontal flex row of items | `core/group` with `layout:{"type":"flex"}` or `core/columns` | Use `columns` when items are proportional content columns; flex group for nav/button rows/inline clusters. |
| Vertical stack with consistent gap | `core/group` with `layout:{"type":"flex","orientation":"vertical","flexWrap":"nowrap"}` | `blockGap` carries the gap. Written `nowrap` unless the design's own column wraps: core's flex group wraps by default, in a column too, and a design's `flex-direction: column` does not (§ Layout traps). |
| CSS grid of cards | `core/columns` (fixed) or `core/group` `layout:{"type":"grid"}` | Grid layout for auto-fit/min-width card grids; `columns` for a fixed N-up. |
| `<h1>`–`<h6>` | `core/heading` | `level` attribute. |
| `<p>` / inline text | `core/paragraph` | |
| `<a class="button">` / CTA | `core/button` inside `core/buttons` | Style via button supports or a block style variation, not bespoke CSS. See § Buttons. |
| `<img>` | `core/image` | Design images go to the media library (§ Asset routing). See § Images. |
| `<ul>`/`<ol>` | `core/list` + `core/list-item` | A list without markers is a registered style (§ Links, headings and lists). |
| Site nav, and each other menu of the chrome | `core/navigation` | Lives in a template part and names its menu by slug. The menu is a post in the database (§ core/navigation notes). |
| `<main>` | `core/group` with `"tagName":"main"` | In the template, around the page's content. Core's skip link targets it. |
| Skip link (`<a href="#main">Skip to content</a>`) | nothing | Core prints one before every block template that has a `main` element, and uses that element's `id` when it has one. Rebuilding the design's own gives the page two. |
| A year in a copyright line | `core/paragraph` bound to a source | Typed text is wrong the next January. See `custom-blocks-guide.md` § Dynamic content from meta. |
| Logo | `core/site-logo` | No part then carries an environment URL. Its duotone setting recolours a single-colour logo (§ Images). |
| Icon / inline SVG / icon-font glyph | `core/icon`: one of core's icons, or a glyph the theme registers (§ Icons). A decorative icon inside a button or link is painted from the block's stylesheet (§ Buttons); custom behaviour (`custom-blocks-guide.md`) if interactive | An SVG wrapped in an `<a>`/`<div>` fails the core/html policy — icon *links* are `core/social-links` (restyled by a block style variation when the glyph is bespoke). |
| Background media + overlay + content | `core/cover` | Maps cleanly to hero sections with a background image/colour and overlay. |
| Separator / `<hr>` | `core/separator` | It has no thickness setting. A hairline between two sections is the next group's top border, with an eight-digit hex colour where the original used opacity. |
| Spacer gap (no semantic content) | spacing supports first; `core/spacer` only if unavoidable | Prefer `blockGap`/padding over spacer blocks. |
| Accordion; tabs | `core/accordion` or `core/details`; `core/tabs` | WordPress 7.1 ships the accordion and tabs blocks. See § JS / interactivity. |
| Repeating posts/cards from data | `core/query` + `core/post-template` | For anything that should be driven by WordPress content rather than hardcoded. See § Query loops, archives and pagination. |

## CSS → block supports

Translate computed CSS to attributes, pulling values from `theme.json` presets wherever a preset exists (use the `var:preset|...` form so styles stay token-driven):

- **padding / margin** → `style.spacing.padding` / `style.spacing.margin`. Prefer preset spacing: `"padding":{"top":"var:preset|spacing|40"}`. Raw custom-property vars are fine here (serialized inline verbatim). The margin support takes a negative length.
- **gap** → `style.spacing.blockGap` (and the block's `layout`). It accepts a preset reference (`var:preset|spacing|40`) or a raw length. **It drops any value that contains a parenthesis, backslash, ampersand, equals sign or closing brace**, so `calc()`, `clamp()` and a `var()` with a fallback fall back silently to the 24px default. A bare `var(--wp--custom--<name>)` is kept (probed on 7.2). On a flex group it also accepts an object, `{"top": <row gap>, "left": <column gap>}`.
- **background-color / color** → `backgroundColor`/`textColor` (named preset) or `style.color.background`/`style.color.text` (raw). Prefer named presets. **Write a raw colour as hex, with eight digits for transparency.** WordPress compiles element styles (`style.elements.*`), state styles and viewport states on the server and drops a declaration whose value holds a colour function (`rgb()`, `rgba()`, `hsl()`): the class is still added and no rule is printed. A static block's own saved inline style keeps such a value, which hides the trap. A colour function inside a gradient is kept. The standards audit fails on a dropped colour.
- **background-image** → `core/cover` background, or `style.background.backgroundImage`.
- **font-size / line-height / weight / letter-spacing** → `fontSize` (preset) or `style.typography.*`. Letter spacing is written in `em`, never as a fraction of a pixel (§ Pixel values are whole pixels). With fluid typography off (`theme-json-guide.md`), a `clamp()` expression with viewport units is accepted as a block's own `style.typography.fontSize` and printed unchanged, so a design that writes its sizes as `clamp()` maps to attributes. A block's own size is written in `rem` like a preset (`theme-json-guide.md` § Fluid tokens).
- **font-family** → `fontFamily` (preset defined in `theme.json`).
- **border / radius** → `style.border.*` (`width`, `color`, `radius`, `style`).
- **text-shadow** → on `core/heading` and `core/paragraph`, `style.typography.textShadow` for a raw value, or the `textShadow` attribute with a preset's slug. A shadow the design repeats is a preset (`settings.typography.textShadowPresets` in `theme.json`: `name`, `slug`, `textShadow`). Both blocks are static, and the server adds neither form: the saved markup carries `style="text-shadow:…"` for a raw value and the class `has-<slug>-text-shadow` for a preset, as the editor writes them. The validator passes the block without them, and the front end then prints no shadow: the audit lists it (`saved_review`). Under `@mobile` and `@tablet` it prints like any other value. Seen in the 7.2 editor and in Chromium, Firefox and WebKit. On any other block a text shadow is a rule in a block style.
- **min-height, min-width** → the `minHeight` and `minWidth` dimension supports print an **inline style**, on text blocks too: a heading or paragraph that must shrink in a no-wrap row takes `style.dimensions.minWidth: "0"`, which the editor saves as an inline `min-width` of zero. Which of the two a block declares is in its `block.json`. A `@mobile` or `@tablet` value overrides it (§ Per-viewport values). A height that changes at any other width lives in the block's CSS file with every one of its values (§ A value that steps at another width).
- **max-width container** → constrained `layout` + `contentSize`/`wideSize` in `theme.json`, not a CSS `max-width`.
- **flex/grid alignment & direction** → the block's `layout` object (`justifyContent`, `orientation`, `flexWrap`, `minimumColumnWidth`).

**A value on more than one block is a preset.** A colour, a font size, a padding, a margin or a gap that the design repeats, and the foundation has no preset for, gets one in `theme.json`, and the blocks name it. A fixed value is right where it stands alone. Three kinds want no preset: a space in `em`, which follows the text it sits in; one pixel, which is a hairline; and zero. The audit lists every other fixed value with the blocks that carry it, and names the preset when `theme.json` already holds that value (`value_review`). The templates of one build held one fixed gap on eight blocks and one fixed padding on six, beside nine spacing presets that had neither.

If a declaration has no support and no preset path, escalate one rung — do not reach straight for custom CSS.

## Per-viewport values, states and visibility

Checked on WordPress 7.1.3, on the front end and through the validator, and read again in 7.2's source, where the forms are unchanged. Check the editor canvas on the first page that uses one, which was not checked.

- **Per-viewport values.** `style["@mobile"]` and `style["@tablet"]` on a block instance take any style subtree: spacing, typography, colour, border, dimensions. They print under a `wp-states-<hash>` class with `!important`, so they beat the inline style the base attribute prints.

  ```json
  "style": {
    "spacing": { "padding": { "top": "var:preset|spacing|80" } },
    "@tablet": { "spacing": { "padding": { "top": "var:preset|spacing|60" } } },
    "@mobile": { "spacing": { "padding": { "top": "var:preset|spacing|40" } } }
  }
  ```

- **Per-viewport layout.** `style["@mobile"].layout` (and `@tablet`) overrides a container's flex orientation, wrap, justification and alignment, and a child's `selfStretch`, `flexSize` and grid span. A row that stacks on phones needs no stylesheet, and neither does a stack that turns into a row (`"orientation":"horizontal"` in the state, probed on 7.2).
  - **The orientation prints without `!important`,** unlike per-viewport spacing and typography: `flex-direction` on the group's layout class. A registered style's `column-reverse` in a media query therefore still reverses a row that the attributes stack.
  - **A grid is placed per viewport.** `columnCount` and `rowCount` take a value per state and print range queries. With `layout.isManualPlacement`, each child's `columnStart`, `rowStart`, `columnSpan` and `rowSpan` are set per state too, so the markup keeps the reading order while two items share a row on one viewport and stack on another: the way to level items of two side columns without CSS.
  - **In a manual grid every child names its `columnStart` and its `rowStart`, and names the row again in each state that changes its column.** The editor places a child that lacks either one by itself when the page opens, and the next save stores that. It writes the row for desktop only, so on a phone the children then share row 1 and lie over each other, on the front end as well, and it does not report the page as changed. Seen on WordPress 7.2: a page whose children named only their columns was right until a person saved it. With the row named in every state, the same save changed nothing a visitor sees.
  - **A constrained group's content size** is overridden by `style["@mobile"].layout.contentSize` (and `@tablet`): a column that is a percentage of the page only from the tablet width up needs it.
  - **A wrapping row that turns vertical under `@mobile` is a wrapping stack there** (§ Layout traps): set `"nowrap"` in the same state, which prints (below).
- **A block's size in a flex row** is a child layout attribute, per viewport: `style.layout` with `selfStretch: "fixedNoShrink"` and a `flexSize`, and another `flexSize` under `@mobile`, prints the flex basis for each state on any child block. A site logo follows through its image's own `max-width`, so a logo that changes size at a viewport state needs no CSS.
- **Other values that take a state:** `dimensions.minWidth` on a group; a gallery's `blockGap`, which prints as both its gap and `--wp--style--unstable-gallery-gap`; a gallery's `columns` (`style["@mobile"].columns`, a whole number from 1 to 8), and in a gallery with `"layout":{"type":"grid","columnCount":n}` the state's `layout.columnCount`; and `position`. The base is `style.position`, `{"type":"sticky","top":"0px"}` on a group, which adds nothing to the saved HTML. `style["@mobile"].position` and `style["@tablet"].position` print in the state's range, and `{"type":""}` there prints `position: static` over that base. A band that is sticky above the tablet bound sets `{"type":""}` in both states, with no stylesheet rule. The position and both gallery forms were seen on 7.2 in three browsers, one pixel either side of each bound, and the editor loads them unchanged.
- **Any block, not only core's.** The states are a render filter keyed off the block's `style` attribute, so a block from the monorepo or a plugin takes them for every support its `block.json` declares (a dynamic block's `style["@mobile"].spacing.margin`, say). Probe a third-party block once before relying on it.
- **What prints nothing per viewport,** checked on 7.1.3:
  - **A Buttons row's justification.** A per-viewport `justifyContent` loses to core's `is-content-justification-<x>` class. Its `flexWrap` prints only `nowrap`, as a group's does (below). A buttons row can switch its orientation and stop wrapping at a viewport state, not change its justification. The `nowrap` was probed on 7.2.
  - **A group's `flexWrap` turned back on.** Per viewport a flex group's `flexWrap` prints only `nowrap`: `"nowrap"` under `@mobile` over a wrapping row prints `flex-wrap: nowrap` in the range query, while `"wrap"` over a `nowrap` row prints nothing, because `wrap` is the default. A row that has to wrap on phones only switches its `orientation` to vertical under `@mobile` instead, and a child whose width it then must cap sits in a constrained group with a per-viewport `contentSize`. Checked with `render-probe.sh` on 7.1.4, both directions, on a vertical and a horizontal group.
- **Visibility.** `metadata.blockVisibility` hides a block: `false` hides it everywhere, `{"viewport":{"mobile":false}}` per viewport (`mobile`, `tablet`, `desktop`). Hidden everywhere, the block prints nothing at all, so it is not in the page for a crawler or a screen reader either; per viewport it prints and is hidden by a media query.
- **States.** `style[":hover"]` (also `:focus`, `:focus-visible`, `:active`) works per instance on `core/button` and `core/navigation-link` only. It accepts a gradient (`style[":hover"].color.gradient` prints the background on the link). A `filter: brightness(n)` hover on a filled button is the same fill with each channel multiplied by n, so it is a hover colour and not a rule. Transforms and filters themselves have no support.
- **The two breakpoints** come from `theme.json` `settings.viewport` (`theme-json-guide.md`). `@mobile` is `width <= mobile`. `@tablet` is the **range** between the two, so a value wanted everywhere below the tablet breakpoint is written in both states.
- **Each bound is inclusive, and in the design's own unit.** A design rule written `max-width: N` wants the value `N`. One written `min-width: N` in pixels wants the last pixel below it, `N - 1`: `767px` for a design that changes at `min-width: 768px`. Never a fraction of a pixel such as `767.98px` (§ Pixel values are whole pixels). A design whose queries are in `rem` or `em` keeps that unit, and its states then follow the reader's text size as the design's own queries do: `min-width: 48rem` wants `47.99rem`. A design that uses both forms at the same nominal breakpoint can match only one with states; the other is a stylesheet rule or a recorded normalisation.
- **There are only two breakpoints.** A change at any other width still needs a registered block style.

### A value that steps at another width

A block attribute for margin, padding, height or font size prints an inline style, and a media query in a block stylesheet cannot beat an inline style without `!important`. When a property changes at a width that is not one of the two viewport states, put **every** value of that property in the registered block style and leave the attribute unset. Mixing the two, with the base value as an attribute and the steps in CSS, is what forces `!important`.

- Block gap is the exception: it prints a class rule, which a stylesheet can override.
- **A column's width is the same case.** `core/column`'s `width` prints an inline `flex-basis`, and no viewport state reaches it: `style["@mobile"].dimensions.width` prints `width`, which a set flex basis outranks. Columns whose proportions change at a breakpoint are a flex group whose children carry a `flexSize` per viewport (above), or have every width in the block style.
- **A named colour is the same case from the other side.** `backgroundColor` and `textColor` print a preset class with `!important`. A stylesheet changes such a colour at a breakpoint only by redefining the preset's custom property on the block (`block-styles-guide.md` § A second colour scheme for a template part).
- `core/site-logo`'s `width` attribute has no per-viewport form. A logo that changes size at a viewport state uses the flex child attributes above. One that steps at another width needs a rule on its `img`.

### Pixel values are whole pixels

A value written in pixels is a whole number of pixels, everywhere: `theme.json`, block attributes, stylesheets. Never `767.98px`, `0.5px` or `-0.75px`. The standards audit fails on one.

- **A breakpoint in pixels is the last whole pixel of its range.** `settings.viewport` holds `767px` for "below 768px". A stylesheet rule that must switch together with a viewport state uses the state's own bound (`max-width: 767px`), because WordPress prints the state as `(width <= 767px)`.
- **A breakpoint the design writes in `rem` or `em` stays in that unit,** and the whole-pixel rule does not reach it: `settings.viewport` holds `47.99rem` for "below 48rem", and WordPress prints `(width <= 47.99rem)` and, for the tablet state, `(47.99rem < width <= 63.99rem)`. Converting such a design to pixels would stop its layout following a reader's larger text size. Core's check of the value takes a decimal (`WP_Theme_JSON::is_valid_viewport_breakpoint_size()`), and the audit reads pixels only. Probed with `render-probe.sh` on 7.2.
- **The other side of a `min-width: N` rule is a range query,** `(width < N)`. It is exact at every width and holds a whole number, where `(max-width: N - 0.02px)` does not. WordPress prints range queries for the viewport states itself, so this asks nothing new of a browser.
- **What the whole pixel costs, so that it can be said:** at a fractional viewport width inside the last pixel below a breakpoint, which only browser zoom or fractional display scaling produces, a viewport state ends up to a pixel before a design rule written `min-width: N`. Whole-pixel widths are unaffected. Converting a build from fractional to whole breakpoints left its layout identical at every whole width measured.
- **Finer than a pixel means a relative unit.** Letter spacing is written in `em`. An original's sub-pixel tracking (`-0.75px` on a 36px heading) is usually one ratio of the font size (`-0.02em`) written out in pixels. Convert it, do not copy it, and record what the ratio changes where the same text is set at another size: the tracking then scales with the text, where the original's stayed fixed.

## Layout mapping cheatsheet

- **Centered content column** → `core/group` constrained layout; widths come from `theme.json` `settings.layout`.
- **Full-bleed band with inner content** → outer `core/group` `align:full` (background/padding) wrapping an inner constrained group.
- **Two/three/four column row** → `core/columns`; set per-column `width` only when the design is asymmetric.
- **Auto-fit card grid** → `core/group` `layout:{"type":"grid","minimumColumnWidth":"16rem"}`.
- **Hero** → `core/cover` (background) with heading/paragraph/buttons inside.

### Post content sits at content width, in every template

Every template gives `core/post-content` a constrained layout, landing-page templates included:

```html
<!-- wp:post-content {"layout":{"type":"constrained"}} /-->
```

- **A block in the content is then as wide as the content column** (`settings.layout.contentSize`) unless it is aligned: `alignwide` takes `wideSize`, `alignfull` the full width. That holds in the editor as on the page.
- **A full-bleed section of a page is an `alignfull` group in the page's content,** with its own inner constrained layout for its column. Write the alignment on every top-level block that is wider than the content column.
- **Never let post content fill the template to get full-bleed sections for free.** A design of full-width bands tempts it: a flow-layout post content and unaligned sections look right on the front end. In the editor every block is then full width, so is each new block an editor adds, and the wide and full alignment controls are gone.
- **Set `contentSize` and `wideSize` to the design's real text column and wide column.** They are what a new block gets.
- **Converting is layout-neutral.** Giving the template's post content a constrained layout and every existing top-level block `"align":"full"` left the front end identical at every width measured.
- **Check it in the editor,** on one page per template: the content's root is constrained, each section spans the canvas, and a paragraph inserted at the root is `contentSize` wide. The standards audit fails on a `core/post-content` without a constrained layout.

### Name every group

Every `core/group` carries a name in `metadata.name`, rows, stacks and grids included:

```html
<!-- wp:group {"metadata":{"name":"Hero"},"align":"full","layout":{"type":"constrained"}} -->
```

A build is mostly groups, and in the markup and in the editor's List View they all read "Group". The name is what a person finds a section by.

- **Name a group by what it is in the design,** in a word or two: `Hero`, `Feature card`, `Link column`, `Store badges`. Not by its look or its layout (`Blue band`, `Row`), which the attributes already say.
- **The top-level groups of a page and of a part take the design's own section names.** Repeated groups share a name (`Feature card`), or carry what tells them apart where that helps a reader (`Network: WhatsApp`).
- **`metadata` is one object.** A group that is hidden or bound keeps those keys beside the name: `"metadata":{"name":"Account","blockVisibility":false}`.
- **The name prints nothing.** It changes no class and no output, and the validator keeps it.
- Other blocks may carry a name the same way. Only groups must: the standards audit fails on a group without one, in a template, a part, a pattern or a page source (`unnamed_groups`).

### Locks in stored markup

- **Never put `templateLock` `"all"` or `"contentOnly"` on a block whose type gives its inner blocks a template of its own** (`core/accordion-panel`: of the core blocks that take a lock, it is the only one whose type declares a template). On load the editor applies the type's template again, replaces the stored children, and the next save stores that. The validator, a parse and serialise round trip and the front end show nothing. Use `"templateLock":"insert"` with `"lock":{"move":true,"remove":true}` on each direct child, and check locked markup in the editor (`visual-refinement.md` § The editor canvas). `"all"` is safe on a type with no template of its own, such as `core/group`. Read in WordPress 7.1.4's block editor (`useInnerBlockTemplateSync()`), and seen in the 7.2 editor, where the template is declared in the block type's settings: a panel stored with two paragraphs held one after loading with `"all"` and with `"contentOnly"`, and both with `"insert"`. A group locked `"all"` held both. The audit lists a `core/accordion-panel` with either lock (`lock_review`); it does not know a plugin's block types.

### Layout recipes that replace CSS

Each was checked by box measurements against an original.

- **Shrink a block to its content** (a pill, or a heading whose gradient must span only its text): put it alone in a `core/group` row with centred justification. No `width: fit-content` rule. A gradient written with a corner keyword (`to top right`) takes its angle from the box, so it only matches when the box is the text.
- **A narrow paragraph in a wider column:** one constrained group with `contentSize` for the narrow child, and `wideSize` plus `alignwide` on the wider one, in place of a nested group.
- **Separate row and column gaps:** `blockGap` as an object (above), inside `@mobile` and `@tablet` too. The attribute validates and the layout prints both, and the group's support names both axes. This covers a row that stacks at a width the states cannot express: both gaps are simply set.
- **An image that must not shrink in a row:** the child layout value `selfStretch: "fixedNoShrink"` prints `flex-shrink: 0` with the flex basis. The older value `fixed` still shrinks.
- **A gradient border:** two nested groups. The outer has the gradient background, padding of the ring's width, the radius and the shadow; the inner has the fill and a radius smaller by the ring's width. When the original draws its ring outside the box, take the ring's width off the surrounding padding, add twice the width to the content size, and give the shadow a negative spread of that width.
- **A decoration layer** needs rules on the container and the layer only: `isolation: isolate` on the container and `z-index: -1` on an absolutely positioned first child put the layer over the container's background and under its content. Give the layer group a block gap of 0, because the flow layout's top margin shifts absolutely positioned children.
- **A decoration placed for one design frame** is anchored to the frame's edge, not the viewport's: `max(0px, (100% - <frame>px) / 2)` from its side, and `clamp()` between the values the design's two frames give it. Drawings anchored to the viewport's edge were cut off at the widths between two frames; anchored to the frame, they held at every width measured across that range.
- **A decorative marker hung outside a row** is an image with a negative left margin and a right margin that cancels the row's gap. No positioning CSS.

### Layout traps (defaults that fight the design)

WordPress applies a default 24px flow gap wherever `blockGap` is unset; at page scale it shows up as ~25–35px of drift in the shared chrome. Handle these up front:

- **Root layout:** theme.json root `blockGap` applies via `.wp-site-blocks > * + *`, inserting a gap between the header part, `main`, and the footer on every page. Zero it with `.wp-site-blocks > header.wp-block-template-part + *, .wp-site-blocks > * + footer.wp-block-template-part { margin-block-start: 0; }`. A part is a `header` or `footer` element only when `theme.json` declares its area (`theme-json-guide.md` § Template parts).
- **Bands in post content:** post content puts the root block gap between its top-level blocks too, which shows as strips of the page colour between full-width bands. The foundation writes one rule in `core/post-content`'s block stylesheet, which loads wherever post content renders and in the editor (`block-styles-guide.md` § Post content, and the plain blocks inside it):

  ```css
  :is(.wp-block-post-content, .is-root-container) > .alignfull + .alignfull { margin-block-start: 0; }
  ```

  A band an editor inserts then sits flush as well (`.is-root-container` is the editor's), a plain block keeps its gap, and a margin set on a band still applies. Do not zero each band's top margin by attribute, and do not set `blockGap` to 0 on `core/post-content` in the templates: paragraphs typed into a page would then have no space between them.
- **A short page leaves the footer above the bottom of the window.** `.wp-site-blocks` is as tall as its content, so on a page with little in it (a not-found page, a search with no results) the footer ends where the content does and the page colour shows below it. No design draws such a page, so the comparison does not show it. The foundation makes the wrapper a column at least as tall as the window, with `main` taking what is left:

  ```css
  .wp-site-blocks { display: flex; flex-direction: column; min-height: calc(100dvh - var(--wp-admin--admin-bar--height, 0px)); }
  .wp-site-blocks > main { flex-grow: 1; }
  ```

  Every direct child of the wrapper is then a flex item. The variable is the height WordPress gives the admin bar, so a logged-in page is not a bar's height too tall. Checked on WordPress 7.2, logged out: the footer of a not-found page ended at the bottom of a 1080px window where it had ended at 989px, and the homepage's height did not change at any width of the sweep. Found by a functional test.
- **Template parts:** a part's root-level children each pick up `margin-block-start` from the default flow gap — zero margins on main/footer wrappers explicitly.
- **Stacked columns:** `core/columns` stacked at ≤781px inherit a 24px vertical gap. Set `blockGap.top` explicitly — a literal px value when the design's mobile gap differs from the preset's mobile remap.
- **Constrained-layout clamp:** a constrained parent clamps an oversized absolutely-positioned child (e.g. a decorative backdrop image wider than the content column) to content width, and the parent's `overflow: hidden` then crops it — give that child's figure `max-width: none`.
- **Wide and full alignment:** in a constrained group with a custom `contentSize` and no `wideSize`, `alignwide` resolves to the content size. `alignfull` inside a padded constrained group bleeds through the padding with negative margins.
- **A full-width cover loses the page gutter.** A `core/cover`'s layout classes, `has-global-padding` included, land on `.wp-block-cover__inner-container`, and core's nested-padding rule zeroes that container's padding because its parent is not `.alignfull.is-layout-flow`. An `alignfull` cover with a constrained layout therefore keeps only its own 1em padding: give it the root padding (`var(--wp--style--root--padding-left)` and `-right`) from its own style. Core also zeroes the margins of an `.alignfull` child inside such a nested container, so a cover style that pads with the root padding needs its own bleed rule for full-width children. Seen on 7.1.4.
- **A cover clips what hangs past its edge.** `core/cover` sets `overflow: clip`, so a seam guard drawn 1px below its bottom (a source's `bottom: -1px`) is clipped, and the hairline comes back at fractional scales. `overflow-clip-margin: 1px` on the cover lets the guard paint. Seen at a 0.83 stage scale on 7.1.4.
- **A vertical flex group wraps unless it says `nowrap`.** Core's flex layout sets `flex-wrap: wrap` on a column as on a row, and a design's `flex-direction: column` does not wrap. Write `"flexWrap":"nowrap"` in the layout of every vertical stack, unless the design's own column wraps: that one writes `"flexWrap":"wrap"`, which prints nothing more and says the wrap is meant. Three faults come from that one default:
  - **A stack as wide as its widest item, not as wide as the window.** A wrapping column sizes its line to its widest item: with a wide table inside, a stack became 857px wide on a 390px screen.
  - **A centred child wider than the stack, off to one side.** In a wrapping container the cross axis is aligned per line, and the line is as wide as its widest child, so the child overflows on one side only. In a `nowrap` stack it overflows evenly.
  - **A row inside the stack shorter than its content,** which runs over the next section while no overflow is reported. The stack takes the row's height from the row laid out at its max-content width, so it bites where the content's height depends on its width: seen on a row of images capped by a percentage. A flex column stretched as an item of a row reads as the same fault.

  Check the parent stack's wrap before changing a short row or its items. The third fault was seen in Chrome, by box measurements against the original at every width of the sweep. A stack an editor inserts wraps: core's Stack variation writes no `flexWrap`, while its Row writes `nowrap` (read in WordPress 7.1.4's block library). The audit counts the vertical flex groups that name no `flexWrap` (`stack_wrap_review`) and does not fail on them, because the editor's own Stack names none.
- **A child floated out of a constrained container needs `!important` on its outer margin.** Core gives every child of a constrained layout `margin-left: auto !important; margin-right: auto !important`, so a float keeps its place at the container's edge unless the negative margin that pulls it into a side column is `!important` too. A child made wider than the container needs none: its auto margins resolve to nothing and it overflows on the end side, so `width: calc(100% + <x>); max-width: none` is enough for a block that runs into a side column. For a design with a side column beside an off-centre text column, put the offset in the wrapper's padding, so that the text column is the container's content box. Measured on a probe page at nine widths against an original, on 7.2. The editor differs: its root container sets the same auto margins with a selector of two classes, printed after the theme's block stylesheets, so a block style's `!important` margin of the same weight loses and a floated direct child of post content sits at the canvas edge there. Record that as editor drift.
- **A width that only an ancestor knows is a container unit.** A block inside a padded, capped text column that must run to the frame's edge has no percentage of its own container that gives that width. `container-type: inline-size` on `.wp-site-blocks` and `100cqi` in the block's rule do. Sideways overflow is still reported with it (`scrollWidth` grows with an over-wide child), and a fixed-position descendant stays placed against the window: tried in Chromium, Firefox and WebKit. Measured at eleven widths against an original.
- **Flex children:** a child's `flexSize` sets `flex-basis`, not width. Nowrap content wider than it widens the child unless `min-width` is 0. An image block in a nowrap flex row shrinks, because its `<img>` has `max-width: 100%` (use `fixedNoShrink`, above).
- **A control with a minimum width** inside a shrink-wrapped flex item is a floor for its whole column. Sweep every such view below that minimum plus its paddings, and decide explicitly whether to copy the overflow or fix it.
- **Scroll-driven entrances:** `animation-timeline: view()` measures against the nearest scroll container, which any ancestor with `overflow` set is. An entrance animation inside such an ancestor never runs.
- **Where two dark full-width blocks meet over a light page**, keep a 1px overlap. Without it a light hairline shows between them at a fractional scale. A source's `margin-bottom: -1px` on such a block is this guard, not a hack to drop.
- **A closed hover card or menu that is still laid out** widens a narrow page. Check sideways overflow at the narrowest width of every view (`visual-refinement.md`).

## Images

- **Media-library images carry `width` and `height` attributes.** WordPress adds both from the attachment to every `<img>` with a `wp-image-<id>` class. An image sized by height alone then takes its width from the attribute and renders squashed: give it `"width":"auto"` (`style="width:auto;height:…"`). The same file referenced from the theme has no attributes, so the fault only appears when an image moves into the library. For an SVG the attribute values are rounded, which can leave a sub-pixel difference in the computed width.
- **Images that point at theme files reserve no space.** WordPress prints the two attributes for media-library images only. An image block that points at a theme file is 0px tall until the file arrives, and everything after it moves when it loads. For such an image in the flow, set both dimensions or an `aspectRatio` on the block. The standards audit lists these for review.
- **Safe SVG reports an SVG's size from its `viewBox`,** not from the `width` and `height` the file declares, and `core/site-logo` and `core/image` derive their attributes from it. An icon drawn in a small `viewBox` reports that small size. Set the block's width explicitly and measure the result.
- **The logo** is `core/site-logo`. Its duotone setting recolours a single-colour logo (both stops the same colour), which covers a white-on-dark variant without a second file.
- **An image with only a width** gets `height:auto` from the validator, so write it that way from the start.
- **An image lower than the text line beside it** sits on the bottom of its figure's line box. Give it the line's height with `scale: contain`.
- **Decoration:** the image block has `isDecorative`, which prints `role="none"` and an empty alternative text.
- **A linked image that is inline sits on a text line.** When the original's `<a>` around an image is inline or inline-block inside a plain block, a few pixels of descender space hang under the image. `core/image`'s figure does not reproduce that, so a rebuilt stack of such images is shorter by that space per image, and in the original the space disappears wherever the wrapper becomes a flex container. Decide per case whether it is a defect to fix or rhythm to keep as explicit spacing, and record it.
- **Lazy loading is counted per page.** WordPress lazy-loads every content image after the third (`wp_omit_loading_attr_threshold` defaults to 3). Small icons, badges and images inside closed hover cards count, so the largest image of a first screen can come out `loading="lazy"`. It is not visible in a comparison; it costs loading time. Check and report it (`standards.md`).
- **Images in the header count on every page,** closed menu panels included: three product tiles in a mega-menu panel made a single post's featured image lazy. Make such images lazy outright, which takes them out of the count: from `pre_render_block` on a block inside the panel, until its `render_block` filter, answer `pre_wp_get_loading_optimization_attributes` with `array( 'loading' => 'lazy' )` for `img`. Key it on a block that renders its inner blocks the usual way (a product collection, a group): `pre_render_block` does not fire for the blocks `core/navigation` renders itself. Checked on WordPress 7.1.3: the featured image went from `loading="lazy"` to `fetchpriority="high"`.
- **Generated sizes can be heavier than the source.** The resized copies WordPress makes from an optimised PNG can be larger than the original. After importing design images, compare the generated sizes with the source, and note whether production serves images through a CDN that re-encodes them, in which case it does not matter.
- **The size a block names decides which file a browser takes.** WordPress writes `sizes="(max-width: 1440px) 100vw, 1440px"` on an image whose block names its 1440px file, whatever width the block is drawn at, and a browser believes it. Only a lazy image is measured (`auto`). So a block drawn narrower than its image names the smallest size whose file is at least as wide as the widest the block gets on any screen: `sizeSlug` on `core/image`, `core/cover` and `core/post-featured-image`, `mediaSizeSlug` on `core/media-text`, with the class `size-<slug>` and the `src` of that size in the saved HTML. The `srcset` still holds the larger files, so a dense screen gets a sharp one.
  - Read the widths from the attachment, not from the slug: `large` is at most 1024px in both directions, so a portrait photo's is narrower (819px for one of 1440 by 1800). `medium_large` is 768px wide. The editor does not offer `medium_large` by name, and the validator accepts it.
  - `full` is right for an image that spans the screen, and for one whose own width is the width it is drawn at.
  - Checked on WordPress 7.2: on a page with one photo in half the width and three in a row of columns, naming the sizes took the images from 1,161 KB to 331 KB at 1440px. `h2bt.weight()` lists the blocks that need it (`visual-refinement.md` § What a page sends).
- **Emoji become images** where the browser fails WordPress's newest-emoji test. Any content image rule (radius, display, margins) must exclude `img.emoji`.

## Icons

Checked on WordPress 7.1.3.

- **An icon is a `core/icon` block.** Core ships its icons in the `core` collection: `<!-- wp:icon {"icon":"core/calendar"} /-->`. The block takes a text colour for the glyph, and a background, padding, border and radius for a tile around it. `style.dimensions.width` is the tile's outer size, because the glyph is drawn inside the block's own padding with `box-sizing: border-box`.
- **A glyph core lacks is registered by the theme,** as a collection of its own, on `init`:

  ```php
  wp_register_icon_collection( '<theme-slug>', array( 'label' => __( '<Theme name>', '<text-domain>' ) ) );
  wp_register_icon(
  	'<theme-slug>/<name>',
  	array(
  		'label'     => __( '<What it shows>', '<text-domain>' ),
  		'file_path' => get_theme_file_path( 'assets/icons/<name>.svg' ),
  	)
  );
  ```

  The block then names it `"icon":"<theme-slug>/<name>"`. The `core` and `core-admin` collections are reserved for WordPress's own, and `core/icon` prints nothing for an icon that is only in `core-admin`.
- **An icon that follows the post or the term is a binding, not a filter.** `core/icon`'s `icon` attribute takes `metadata.bindings.icon`, and a source registered with `register_block_bindings_source()` returns the name of a registered icon. The front end prints that icon. The editor draws a placeholder for a source registered in PHP only. Seen on 7.2.
- **A registered glyph keeps its strokes.** The registry keeps `svg`, `path`, `polygon`, `rect` and `circle`, with `fill`, `fill-rule`, `transform`, `style` and the stroke attributes (`stroke`, `stroke-width`, `stroke-linecap`, `stroke-linejoin`, `stroke-miterlimit`). Register a stroke glyph as core draws its own: `style="fill: none"` and `stroke="currentColor"` on the `svg`, so the glyph follows the block's text colour. A `line`, a `polyline` and an `ellipse` are dropped: write each as a `path`. Any other element is removed and its children kept: a `g` loses its `transform`, so put the transform on each child, and the shapes inside a `clipPath`, a `mask` or `defs` are then drawn as part of the glyph, so flatten the glyph before registering it. Opacity, `stroke-dasharray` and `clip-path` attributes are dropped (`WP_Icons_Registry::sanitize_icon_content()`). All of it was seen with registered glyphs on 7.2.
- **Give a registered SVG a square viewBox.** `core/icon` draws an icon at its viewBox's ratio, and an icon font's glyph box is square whatever the glyph, so with a tight viewBox a row of icons loses its level.
- **A glyph from an icon font** is copied out of the font as a path in a square viewBox the size of the font's em box, so it sits in the box the font gave it. It keeps the font's licence: credit it in the README, and say which licence the theme then carries.
- **An icon inside a button or a link** is still painted by the button's registered style (`block-styles-guide.md` § Icons in buttons): `core/icon` is a block of its own, not part of another block.

## Buttons

- **Width.** `core/button` has no minimum width. On WordPress 7.1 its width is `style.dimensions.width` with any CSS length or dimension preset, not only the four percentages, and a viewport state can override it. A fixed-width button, or a minimum the label never reaches, therefore needs no CSS. Only a minimum that the label can outgrow is a rule in a registered button style.
- **The width is not saved in the markup.** The block's saved HTML carries neither `has-custom-width` nor the width: the render adds both to the wrapper from the attribute. Do not write either by hand: the validator moves a hand-written `has-custom-width` into `className`, which the class audit then fails. A width set only in `style["@mobile"]` prints as a viewport state, without the class; the link still fills the wrapper. Checked on 7.1.3.
- **A fixed-width button gives way to a narrower column** only if its buttons block is as wide as the column. In a centred vertical group the buttons block shrink-wraps and overflows: set the group's justification to stretch and centre each buttons block. Core also sets `max-width: none` on a custom-width button (`.wp-block-buttons > .wp-block-button.has-custom-width`, 0,3,0), so in a vertical buttons block a width wider than the column overflows, and a theme cap needs that specificity. In a horizontal buttons block the button shrinks to fit.
- **Icons.** `core/button` has no icon, and the `core/html` policy rejects an SVG inside a link. Paint a decorative icon in a button label from the button's registered style (`block-styles-guide.md` § Icons in buttons).
- **A gradient fill gets a background colour as well.** WordPress's own `theme.json` gives `styles.elements.button` a background colour (`#32373c`), and a theme that sets only `color.gradient` keeps it: the rule prints `background: <gradient>` and then `background-color: #32373c`. Nothing shows while the gradient paints, but a contrast tool that reads `background-color` measured an ink label at 1.28:1, and a browser that drops background images shows dark on dark. Set `color.background` beside `color.gradient` to a colour of the gradient, and the same under `:hover` when the hover has a gradient of its own. Read in the global stylesheet of WordPress 7.2; found by an accessibility test.
- **Hover.** A background colour on one button silences the theme's hover background, whether it is an inline style or an `!important` preset class. A button with its own colour needs its own `:hover` state.
- **Accessible names.** `core/button` has no `aria-label` attribute. A link whose accessible name differs from its visible text (one that adds "opens in a new tab", say) cannot be carried over as it is. The choices are the visible label as the name, the `title` attribute, or a render filter. The run takes the render filter, which keeps the name as the original has it, and says so in the summary.
- **A dynamic block's built-in button** (a comment form's submit, say) can be styled by attributes: `style.elements.button` prints colour, background, border, typography, padding and shadow as one class rule, provided a colour path is set, which is what adds the element class. A flat border colour written as a preset reference is dropped there; `currentColor`, a raw colour or a per-side preset print.

## Links, headings and lists

- **A link colour on a block removes the theme's link hover** for every link inside it. The block's rule (`style.elements.link.color.text`) is printed as `.wp-elements-N a:where(…)` and outranks the theme's hover rule, which WordPress prints inside `:where()`. Give the block its own `:hover` colour if hover matters.
- **Taking the underline off the link inside one block** has no editor control: "None" as a heading's or paragraph's decoration applies to the block, and the link keeps the theme's link style. The attribute route exists: with a link colour set on the block, `style.elements.link.typography.textDecoration` beside it (and under `:hover`) is printed in the same rule.
- **`core/list` cannot drop its markers by attribute.** Its save function prints `list-style-type` for ordered lists only. A list without markers is a registered style.
- **Few core blocks carry an accessible name.** On 7.2 only `core/group`, `core/navigation`, `core/accordion`, `core/icon` and `core/tab-list` declare `ariaLabel` (read in every `block.json`). A design that names a list of links, a gallery or a pagination landmark (`<ul aria-label="…">`, `<nav aria-label="Blog pages">`) cannot keep the name by attribute: `core/list`, `core/gallery` and `core/query-pagination` take none, and core names every pagination landmark "Pagination". The default: the name is dropped, and the drop goes on the residual drift list with the element and its name. Two cases keep it:
  - **A navigation landmark that is a list of links** is a `core/group` with `"tagName":"nav"` and `ariaLabel`, with the list inside. It renders and validates, though the editor's HTML element control does not offer `nav`.
  - **A name that tells two landmarks of one kind apart on a page** (two search landmarks, two `nav`s that core names alike) is kept with a render filter, as a button's is (§ Buttons).

  Never wrap the block in a plain group to carry the label: `aria-label` on a `div` with no role is not allowed. Three builders of one run asked this in turn, which is why it has a default.
- **`core/breadcrumbs` takes its trail from a filter.** `block_core_breadcrumbs_items` reshapes it, to follow the header menu's sections instead of the page tree, say. Pick items by their `url`: WooCommerce adds a category crumb on a product, and core can change the keys an item carries, so a choice by position or by key picks the wrong item. The filter was used on 7.1.3; that a choice by position or key breaks is derived. Its separator is styled from the block's stylesheet (`block-styles-guide.md` § Selectors that surprise).

### core/navigation notes

- `core/navigation-link` accepts `className` — registered block styles render on the `<li>`, enabling overlay-only items and bespoke glyphs (e.g. a CSS-mask external-link arrow) without a custom block.
- **Active state, portably:** core only sets `aria-current`/`current-menu-item` when the link carries a post `id` matching the queried object — which bakes site-specific IDs into the theme. Match on URL **path** instead via a `render_block_core/navigation-link` filter using `WP_HTML_Tag_Processor`; the active style then needs specificity above core's own nav-link colour rules. A current-item look is `theme.json` or CSS, never an attribute.
- **A Navigation block names its menu by slug.** A menu is a navigation post, and a block names one by `ref`, a database id, which a theme file cannot hold (`standards.md` § Block markup conventions). A block that names none and has no links of its own shows the most recently published `wp_navigation` post, and where there is none core makes one, from a classic menu or as a Page List of every published page (`WP_Navigation_Fallback`). Two such blocks show the same menu. So a block in a template part carries `menuSlug`, the slug of its navigation post, and the theme fills in `ref` from it. The block is written empty, since its links are the post's: `<!-- wp:navigation {"menuSlug":"main","ariaLabel":"Main"} /-->`.
  - **The theme's menu file does it.** When the first part names a menu, copy the plugin's file into the theme as `includes/menus.php`. `<function-prefix>` is the prefix of the theme's functions: `<prefix>theme_` in template mode, and in a standalone theme its slug with underscores for hyphens and one more at the end. `<package>` is the `@package` name the theme's other PHP files carry, with each backslash written twice. The expressions are in single quotes, where the shell passes a backslash as it is, so two reach `sed` and one reaches the file:

    ```bash
    sed -e 's/__PREFIX__/<function-prefix>/g' -e 's/__PACKAGE__/<package>/g' \
      "${CLAUDE_PLUGIN_ROOT}/scripts/theme-menu-by-slug.php.tmpl" > <theme-dir>/includes/menus.php
    ```

    For the package `Acme\Example\Theme` the second expression is `'s/__PACKAGE__/Acme\\Example\\Theme/g'`. Written with four backslashes each, the file carries two, and PHPCS does not notice: read the file's `@package` line after writing it.

    The template's `functions.php` loads every `includes/*.php`; a standalone theme requires the file from its own. The file fills in `ref` when a block is rendered and in the part content the editor loads, so the Site Editor shows that menu and saves an edit to the navigation post, and the part stays a file. It declares `menuSlug` on the block, which the editor otherwise drops on a save. A `ref` that names a published navigation post is kept: an editor chose it. A block whose menu is not there prints nothing. The file is the same in every theme: do not edit it.
  - **Every list of links in the chrome that an editor would add to, reorder or cut is a menu:** the header's, the overlay's, a column of the footer's links, a row of legal links. A menu shown twice, as in the header and in its overlay, is one post named by both blocks and edited once. Not a menu: icons (`core/social-links`, or a list with a registered style for the design's own glyphs), and a link that is a fixed piece of the design, such as a wordmark or a call to action.
  - **A menu that never collapses says so.** `overlayMenu` defaults to `mobile`, so a footer's menu left at the default becomes a menu button below 600px. Give it `"overlayMenu":"never"`, and a column `"layout":{"type":"flex","orientation":"vertical"}`.
  - **One published navigation post per slug, and the report lists each** with its slug, as content another environment must receive, with the pages and the media. The run makes each from a file of the menu's link blocks, `studio wp post create <file> --post_type=wp_navigation --post_status=publish --post_title=<name> --post_name=<slug>`, and trashes the one core made meanwhile. There each is built from that environment's current menu, under the same slug, and published before the theme is activated: a copy of the build site's post brings back the menu of the capture date.
  - **Only in a template part.** A pattern and page content reach the editor without passing the menu file, so a block that names its menu by slug has no `ref` there. A page's own menu is links in a `core/list` with a registered style: a Navigation block whose links are written inline becomes a new navigation post on an editor's first change.
  - **In a `navigation-overlay` part, inside a group.** Core renders that part's own blocks itself, without the filters that fill in `ref` and that print nothing for a missing menu. A group around the Navigation block puts it under them.

  Read in WordPress 7.2 (`blocks/navigation.php`, `block-template-utils.php`, `class-wp-navigation-fallback.php`) and tried on a Studio site on 7.2, with the file as the plugin ships it. Three menus in two parts each showed their own post, in the page and in the Site Editor. An edit to a link in the Site Editor changed the navigation post alone, and saving a part kept `menuSlug` beside the `ref`. A `ref` to a post that is not a published navigation gave way to the slug. A menu named in the header and in its custom overlay, submenu included, was one post in both. A missing menu printed nothing, but as a direct child of the overlay part the newest menu showed in its place. Not tried: a template as against a part, and a site on WordPress.com. What the editor shows for a pattern or page content is derived. The page list was seen with a render probe on a copy of a production database, and the inline menu becoming a post was read in the block library of 7.1.4 (`UnsavedInnerBlocks`) and seen in one project's editor. The audit lists a Navigation block that names no menu, one that names a menu by slug where the theme has no PHP that reads `menuSlug`, or beside links of its own, or outside a template part, and one whose links are written inline (`nav_review`); none fails it.
- **Logo/CTA in the mobile overlay:** nesting `core/site-logo`, fill spacers, and `core/buttons` *inside* `core/navigation` places them in the native mobile overlay for free — but the logo then disappears from the collapsed bar, so add a second compact-only site-logo (hidden by viewport) outside the nav. Pinning the overlay CTA to the bottom needs `flex-grow` on `.wp-block-navigation__responsive-close` **and** `__responsive-dialog`, not just `__responsive-container-content`.
- **With no overlay menu, the block's classes and inline styles print on both its `nav` and its `ul`.** A border or padding rule on `.wp-block-navigation.is-style-x` is drawn twice. Scope it to `nav.wp-block-navigation.is-style-x`.
- **The overlay menu switches at 600px, whatever `settings.viewport` holds.** With `overlayMenu` at its default, `mobile`, core shows the menu button below 600px and the links from 600px up, by two rules of its own stylesheet. A design that collapses at a wider breakpoint needs both countered between 600px and that breakpoint, in the navigation's block stylesheet. For a design that changes at `min-width: 760px`:

  ```css
  @media (min-width: 600px) and (width < 760px) {
  	.wp-block-navigation .wp-block-navigation__responsive-container-open:not(.always-shown) {
  		display: flex;
  	}
  	.wp-block-navigation .wp-block-navigation__responsive-container:not(.hidden-by-default):not(.is-menu-open) {
  		display: none;
  	}
  }
  ```

  The leading class makes each selector outrank core's in either stylesheet order, and the open overlay is untouched. Checked against core's stylesheet on WordPress 7.1.3, one pixel either side of both bounds. A breakpoint below 600px needs core's two rules repeated for the band instead; that direction was not checked.
- **`hasIcon: false` prints words.** The buttons then read "Menu" and "Close" as text. Keep the icon unless the design shows the words: `icon` chooses between the two glyphs core has, and a bespoke glyph is a rule on the button.
- **Content `core/navigation` cannot hold,** such as a product collection in the overlay, is a template part appended by a `render_block_core/navigation` filter: printed with `block_template_part()` after the links, inside the overlay's container. Rendered in the overlay at phone and tablet widths.
  - Gate the filter on a registered style of the navigation, so that the editor shows it and an editor can switch it off. The part is declared in `theme.json` like any other (`theme-json-guide.md` § Template parts).
  - The appended blocks inherit the navigation's typography: set their font weight on them. Seen in the browser.
  - Their images count towards the lazy-loading threshold on every page (§ Images).
- **A cover in the overlay drops its content under its background.** While any modal is open, and the overlay is one, core's cover stylesheet sets `z-index: auto` on the inner container of a cover whose background is not directly followed by that container. A cover with a featured image is one. A cover shown in the overlay needs `z-index: 1 !important` on `.wp-block-cover__inner-container`, from the navigation's stylesheet. Read in core's cover stylesheet on 7.1.4, and seen on product tiles in the overlay.
- **A custom overlay is a template part with the `navigation-overlay` area** (WordPress 7.1), closed by `core/navigation-overlay-close`. Three things differ from the native overlay, all seen on 7.1.4:
  - **A submenu in it opens and closes when its parent item is pressed,** when its Navigation block says `"submenuVisibility":"click"`: the parent is then printed as a button, not a link. It renders open when the block says `"always"`. A designed disclosure in the overlay is that submenu. Seen on the front end of 7.2.
  - **The Site Editor leaves alone a Navigation block that names its menu.** The menu file fills in `ref` before the editor loads the part (above), and the editor then forces only `overlayMenu: "never"`: a click submenu, a horizontal orientation and the submenu icon survive opening the part and saving it. Seen on 7.2 with the plugin's menu file: the saved part kept `menuSlug`, `submenuVisibility: "click"` and the horizontal layout, and the submenu still opened and closed. A Navigation block with no `ref`, such as one whose links are written inline, is rewritten when the part is opened, and the next save stores it: `submenuVisibility: "always"`, `showSubmenuIcon: false` and `orientation: "vertical"`. Write `"overlayMenu":"never"` into the part yourself, so that a save changes nothing.
  - **Blocks in the part inherit the parent navigation's typography** (weight, size, line height) through the responsive container: give each its own font weight, as for blocks appended to the native overlay (above).

## Query loops, archives and pagination

- **A query that inherits is only `{"inherit":true}`.** `core/post-template` then runs the main query, so `perPage`, `orderBy` and the rest do nothing and mislead whoever reads them. The number of posts comes from Settings > Reading. That is `posts_per_page` in the database, not in the theme: when the design shows another number, set the option and record it under `changed`, since another environment needs it too. The Site Editor sets `perPage` from that option when it loads the block, so one that appears after a save there is not a fault. Read in WordPress 7.1.3's source (`post-template.php`, the query block's editor script).
- **A query loop shows what the site holds.** A new site has a "Hello world!" post, and it takes a slot in any loop of the latest posts. Create as many sample posts as the design's loop shows before the view is compared (`SKILL.md`, Phase 2 step 6): they are newer, so they fill it. Where a post the run did not make would still show, say so in the report. Do not delete or unpublish it.
- **`core/post-template` is a `ul`.** A list in post content shown inside a query loop is a nested list to the browser (a circle marker), while the same content on the single view has a disc. A content style must set the marker, and the archive's rendering of content should be compared with the single's as well as with its original.
- **An element colour on a block inside a query loop is printed once per rendered post,** because element classes are numbered, not hashed like layout and state classes. Put link colours on `core/post-template`, which renders once and supports a link colour, or in a block style.
- **`core/search` is the browser's plain field until the theme styles it.** Few designs draw one, and a stand-in not-found or search template holds one (`SKILL.md` Phase 1, step 5). `styles.blocks.core/search.border` in `theme.json` reaches the field and its button together, so the field takes the buttons' border and radius from there. The block's `color` and `background` reach the button only, and the field only when the block has no button: the field's fill, text colour and padding are a rule on `.wp-block-search__input` in the block's own stylesheet. Read in WordPress 7.2's `block.json` (`selectors`) and in the global stylesheet it printed. The field's focus ring and placeholder colour, and the label's type, are `theme.json`'s: `styles.elements.textInput` takes `:focus`, `:focus-visible` and `::placeholder`, for every field or under `styles.blocks.core/search.elements`, and `styles.elements.label` styles the label (`theme-json-guide.md` § styles).
- **`core/query-pagination` takes its border, padding, margin and block gap as attributes,** and `core/comments-pagination` does too. Put the rule above a pagination row and its spacing on the block itself, not on a wrapper group: the block prints nothing for a single page, and a wrapper would leave a stray rule. `display: contents` on the numbers container, in the block's stylesheet, gives even gaps and per-number wrapping. The border and padding were probed on 7.2.
- **A search that lists pages prints each page's generated excerpt,** which starts with whatever the page starts with, tags stripped. `wp_trim_excerpt()` joins the text on each side of a `<br>` with no space, so a page that opens with a note of two lines shows run-together words. Pages have no excerpt field by default, so an editor cannot correct it. When the design's search results show pages, the foundation gives pages the field (`add_post_type_support( 'page', 'excerpt' )`, in the theme's `includes/`), and each page is written with the excerpt the design shows (`write-page.sh --excerpt`). Seen on 7.2.
- **A template's whole output is texturised.** Text printed by a render filter or a dynamic block (a ` - ` in a label) gets typographic punctuation there, which `do_blocks()` in a test or a probe does not show. Write such a character as a character reference.
- **What a block can know about the view** is narrower than it looks: see `custom-blocks-guide.md` § What a block can know.

## Forms

A form uses the plugin the design's documents name, and otherwise the one in `settings.forms_plugin` in `run.json` (by default `jetpack`).

- **Jetpack.** A contact or newsletter form maps to `jetpack/contact-form` when Jetpack is available. Its markup, the attributes the editor adds, its styling hooks, what the validator misses, what two forms in one view share and where a form in a template posts are in `jetpack-forms-guide.md`: read it before writing a form.
- **Any other plugin.** This plugin has no guide for it, so the build does not make the form. A `core/group` named after the form takes its place, at the form's width and with its spacing, and holds one paragraph that says which form is still to come and from which plugin: "Contact form: to be added with <plugin>." Nothing else of the form's look is copied. The builder records the difference under `drift`, and the report lists the form under what was not built. Installing the plugin and making the form is the user's step.

## WooCommerce

A store follows `woocommerce-guide.md`: the checkout template, stylesheet order and specificity, product, cart, checkout, account and Mini-Cart behaviour, and what the validator and the harness cannot see on store pages. Read it before writing any WooCommerce block, template or filter.

## File classification: template vs part vs page

For each HTML file in the set, decide its home:

- **Core template** — the file represents a WordPress view: blog index → `templates/index.html` (or `home.html`); a single post layout → `single.html`; an archive → `archive.html`; a 404 → `404.html`; a generic page layout → `page.html`. **Never `front-page.html`** — see the homepage rule below.
- **Shared-wrapper page content** — the file is an inner page (About, Services, Contact) that shares the same header/footer/wrapper as others and differs only in body content. The wrapper becomes a template (often `page.html`); the body becomes a **WordPress page** whose `post_content` is block markup, assigned to that template. The content lives in WordPress, not hardcoded in the template.
- **Template part** — markup that repeats across files unchanged (header, footer, nav, a CTA banner) → `parts/*.html`, referenced via `core/template-part`. Each part is declared in `theme.json` `templateParts` with its area, which is what makes a header part a `<header>` (`theme-json-guide.md` § Template parts).

When two files share chrome but differ in body, extract the chrome **once** into parts and a shared template; never duplicate it per file.

**A recoloured copy of a part is a block style, not a second part.** `core/template-part` takes a `className`, so the template that needs the variant puts a registered style on the part (`block-styles-guide.md` § A second colour scheme for a template part).

### Where content lives (a blueprint decision, with a default)

**Default: nothing a visitor reads is held in a PHP pattern.** Content held in `patterns/*.php` and referenced from a part or a page is not editable where an editor expects it, and the theme's files no longer show what the site says.

- Parts and templates are plain block markup in `.html` files, editable in the Site Editor.
- Page content is written straight to the page.
- A section two pages share is repeated in each page's content. A synced pattern, which is a database post, would keep the copies in step; use one only when the user wants edit-once-update-everywhere.
- Translation functions are not used, which is what lets parts be plain HTML. The audit counts what a visitor reads in templates and parts (`text_review`), and the report gives the number: it is what a project that later needs a second language has to move.

Put this in the blueprint as a decision the user confirms, because two kinds of project need a different answer:

- **Text in the chrome must be translatable**, or a part needs a theme-relative URL in its markup. That is what a PHP pattern is for: the part holds a `core/pattern` reference and the pattern file holds the markup. Say what it costs: that text is then edited in PHP, not in the Site Editor.
- **The user wants starter patterns** offered in the inserter. Register those as well as, never in place of, the content. Copy each from a section the site already has, in a page as `export-pages.sh` writes it or in a template, so that it starts from markup the editor accepts. Then make it a theme file. A pattern file ships with the code, while a page's ids and URLs come from the database it was built in, so those come out, and its strings and its category become the theme's:
  - A media-library image (its `id`, the `wp-image-<id>` class, the attachment URL) becomes an image the theme ships, `esc_url( get_theme_file_uri( 'assets/images/<file>' ) )`, or is left empty, `<img alt=""/>`, for an editor to fill. An image block with no `src` prints nothing on the front end (`render_block_core_image()`) and shows its placeholder in the editor. A cover with inner blocks shows no media placeholder, because the editor draws one only for a cover with no inner blocks, no background and no featured image: its media is added from the block toolbar, and the pull request says so.
  - A hand-picked product collection, or a query filtered by a term id, picks by a property or by order instead (`woocommerce-guide.md` § Products).
  - A link into the site is `esc_url( home_url( '/<path>/' ) )`, not the page's root-relative `href`, which breaks on a site served from a subdirectory.
  - **A pattern a script writes into posts is stored content.** `get_theme_file_uri()` and `home_url()` are right for a pattern an editor inserts. Rendered under WP-CLI and saved as post content, they freeze that process's host and scheme (`content-changes-guide.md` § The script). A pattern that a script stores, or that is a post type's starting content, names a theme file by the root-relative path a part uses (§ Asset routing), and the pull request says what that costs: a site served from a subdirectory, and a feed reader that does not resolve a relative address. The audit lists an absolute address into `wp-content/themes/` in stored markup (`url_review`).
  - Every visible string goes through the theme's text domain: `esc_html_e()`, or `wp_kses_post( __() )` for a string with inline markup. The `Title` and `Description` headers stay plain: core translates them with the theme's `TextDomain` header.
  - The theme registers the category its patterns name. A `Categories:` header only names a category, and core registers none from it (`WP_Theme::get_block_patterns()`). The inserter lists a pattern under Uncategorized when none of its categories is registered. Register `<theme_slug>` on `init` with `register_block_pattern_category()` and a translated `label`. Write the slug as the literal the headers carry, not through a helper that returns `get_stylesheet()`, such as the project template's `<prefix>theme_get_slug()`: under a child theme that returns the child's slug, while the headers keep the theme's.

  Insert each one into a page in the editor and check that no block reports unexpected or invalid content. This is the one check that inserts something in the editor (`visual-refinement.md` § The editor canvas), so discard the edits before leaving, within the minute before the editor autosaves: `wp.data.dispatch( 'core' ).clearEntityRecordEdits( 'postType', 'page', <id> )`, or that section's `beforeunload` listener, or the "Leave site?" dialog stops the extension. Read in WordPress 7.1.4's source and its block editor's `usePatternCategories()`, and tried with fourteen patterns copied from two pages and a template.

The consequence to state in every report: no page content is in the theme or the repository, so another environment gets its pages by a content migration.

**WordPress caches a theme's pattern list unless `WP_DEVELOPMENT_MODE` is `theme` or `all`:** on a deployed site, and on the local site once a run has put development mode back. Core keeps the headers of each pattern file in a site transient for 30 minutes (`wp_theme_files_cache_ttl`), and uses it while the theme's `Version` header is unchanged (`WP_Theme::get_block_patterns()`). Copying new files to a site does not clear it; `wp_clean_themes_cache()` does, and so does switching themes on a site that is not part of a multisite network. Until it expires, a new pattern file is not registered and a changed header keeps its old value: the inserter does not offer the new pattern, and a `core/pattern` block that names it prints nothing (`render_block_core_pattern()`). A change to a pattern's markup shows at once, because core includes the file each time the pattern's content is asked for. With a change that adds a pattern or changes a header, raise `Version` (in template mode in `assets/sass/style.scss`, then build), or say in the pull request that it can take 30 minutes to appear. Locally, run `dev-mode.sh on --site-path <site-path>` for the change and `dev-mode.sh restore --site-path <site-path>` when it is done, as a run does. Read in WordPress 7.1.4's source, and seen in the local site's transient with development mode off; not observed on a host.

### The homepage rule: no front-page.html

Never create `templates/front-page.html`. The homepage is **content, not a view**: build it as a WordPress page whose `post_content` is the block markup, then point WordPress at it through the Reading settings (`studio wp option update show_on_front page --path=<site-path>`, then `studio wp option update page_on_front <page-id> --path=<site-path>`). Choose its template by wrapper:

- Homepage shares the standard page chrome → the shared page template (`page.html` / `default`).
- Homepage has its own chrome (different or absent header/footer, full-viewport hero) → a **custom page template** (e.g. `templates/page-home.html`) registered in `theme.json` `customTemplates`, rendering the page's content via `core/post-content` with a constrained layout (§ Post content sits at content width). Its full-width sections are `alignfull` blocks in the page.

This keeps the homepage editable in WordPress like every other page instead of hardcoding its content in a template that shadows the page.

### The posts index beside a static homepage

Checked over HTTP on WordPress 7.1.3, on a category archive for the archive facts.

- **With a page as the front page, the blog has an address only when `page_for_posts` names a page.** Without it each post has its own address and nothing lists them: the page a menu links to as the blog renders as an ordinary page. Create the page and set the option (`section-builder.md`).
- **The listing stays in the template.** WordPress serves that page with `templates/home.html` or, without one, `templates/index.html`, not with `page.html`, and does not print the page's content, so a query placed in its content never shows.
- **One index design usually serves archives too.** Without `templates/archive.html`, an archive is served by `templates/index.html`, so a heading written there as text names every category after the blog. `core/query-title` with `"type":"archive"` cannot replace it there, because it prints nothing on the posts page. When the heading is text, add `templates/archive.html`: the same layout, from one generator (§ Long-form and repeated content), with `core/query-title` in that slot. `"showPrefix":false` drops its "Category:". It has no design file of its own, so compare it at a category's address against the index's design, apart from the heading.

## Long-form and repeated content: generate it

- **Convert a text-heavy page with a script, not by hand.** Where the source is a flat run of paragraphs, headings and lists, a short script re-wraps each element in its block delimiters. It must refuse any element, class, attribute or inline style it does not recognise, and refuse to write unless the visible text of the result equals the visible text of the source. That guarantee matters for legal text, and it keeps tens of kilobytes of prose out of a builder's context.
- **For hand-written source markup,** walk the source as a tree and state, at each level, what is expected, refusing anything else. Cross-check what the page repeats: each contents link against its target's id and words, ids for duplicates, and every link's `href`, `target` and `rel` before and after. Test the refusals with tampered copies of the source: each must be refused with nothing written.
- **Two pages or templates of one design come from one generator,** with a table of what depends on the variant and a mode that prints the differences per named part. The two structures cannot drift apart, and a check mode fails when a file on disk no longer equals the source.
- **A page that is one template plus one run of text does not need a builder.** The orchestrator generates it, validates it, writes it and compares it.

## Asset routing

- **Fonts** → declare in `theme.json` `settings.typography.fontFamilies` with `fontFace` entries; copy the font files into `assets/fonts/`. Do not `@import` from a CDN. Which file draws which weight is measured, not read (`theme-json-guide.md` § Font faces).
- **Design images** (photos, illustrations, logos, icons, badges) → the media library, referenced as the editor writes them: the `id` attribute, the attachment URL and the `wp-image-<id>` class. An editor can then replace any of them, and no page points at a theme file. This is a blueprint decision with this default, because of what it brings:
  - **SVG needs the Safe SVG plugin**, which becomes a site dependency.
  - **The media travels with the content migration**, not with the deploy.
  - Keep one manifest for the run (`<site-path>/.h2bt/media.json`: file name → id, URL and dimensions) and have every builder take ids from it. Import with the plugin's script, which writes it:

    ```bash
    bash "<plugin-root>/scripts/import-media.sh" --site-path <site-path> --list <list.json>
    # H2BT_MEDIA items=<n> new=<n> kept=<n> failed=<n> … manifest=<site-path>/.h2bt/media.json
    ```

    The list is a JSON array of `{ "file", "title", "alt", "name" }`: `file` is absolute or relative to the list, and `name` is the file name in the library, which the manifest is keyed by, so two sources with one file name need a `name` each. It can be run again: an attachment is found by its source meta key before anything is uploaded. Originals are not scaled down. It runs as an administrator, because Safe SVG refuses an SVG that no user uploads. Anything but `failed=0` exits non-zero, with one `FAILED` line per file.
- **Images a template, part or stylesheet itself needs** stay in the theme's `assets/`. A theme `.html` file cannot point at a media item portably, because ids and URLs differ per environment, and it cannot build a theme URL without PHP.
  - Paint decoration from the block's stylesheet, where a relative URL resolves.
  - For a real `<img>` in a part, the choices are a root-relative theme path, which breaks if WordPress is served from a subdirectory, or a media item whose URL is fixed up after migration. Record which was chosen, and reserve the image's space (§ Images).
- **Linked CSS** → read it to extract tokens and per-class styling; it is design intent to be *translated*, not shipped. Do not enqueue the original stylesheet.
- **JS** → see below.

## JS / interactivity

Static JS in the design (sliders, accordions, mobile menus, scroll effects) has no home in static block markup. Route it by rung:

- **Core block already does it** → use the core block; drop the bespoke JS.
  - A mobile menu is `core/navigation`.
  - An accordion is `core/accordion` (with `core/accordion-item`, `core/accordion-heading` and `core/accordion-panel`; its `autoclose` attribute closes the other items) or a run of `core/details` blocks. Native `<details name="group">` (same `name` on siblings) gives one-open-at-a-time groups with zero JS — also usable inside a block's `render.php`. Choose by which markup is closer to the design's.
  - Tabs are `core/tabs`, which holds a `core/tab-list` and a `core/tab-panels` with one `core/tab-panel` per tab. No panel is printed `hidden`: without JavaScript every panel shows, one under the other. The block's script hides the inactive panels with `hidden="until-found"`, which the browser's find-in-page still reaches. A link to a panel's `anchor`, in the page or in the address the page is opened at, opens that tab: no theme script. Seen on 7.2 with scripts off and on, in three browsers.
- **Needs custom behaviour** → follow `custom-blocks-guide.md`. Try the Interactivity API on an existing block, a variation or a filter first; then a block reused from the blocks monorepo; and only then a new block built in the monorepo. This is the home the user wants for "functionality beyond core."
- **Purely decorative scroll/animation** → reproduce with CSS where cheap; otherwise drop it and note it in the report. Do not enqueue the original JS file wholesale.
- **Behaviour the blueprint puts out of scope** is built in its default, script-free state. An element a later script reveals is kept as a hidden block (`metadata.blockVisibility: false`) so its design is not lost.
- **Cross-document view transitions** (`@view-transition { navigation: auto; }`) are a root rule, under `prefers-reduced-motion: no-preference` (`standards.md` § Accessibility). Do not give the header a `view-transition-name`: a named header slid in on every navigation, while a part that is the same on both pages stays still under the default crossfade. Checked in Chrome.

## core/html policy (enforced by the validator)

The Studio validator statically rejects `core/html` blocks whose markup should be editable blocks — `core/html` is not a general-purpose escape hatch. It is allowed only for:

- **Bare inline SVG** — the `<svg>` element itself. Wrapping it in an `<a>` or `<div>` already fails; icon links belong in `core/social-links` with a block style variation for a bespoke glyph.
- **Third-party embed / interaction markup with no block equivalent** (a booking-widget snippet, a marquee), kept to the embed's own markup. An `iframe` or a `form` in a `core/html`, like inline `svg` in a static block's saved markup, survives only a save by a role with `unfiltered_html`: the post allow-list holds none of the three (read in WordPress 7.1.5's `kses.php`), and the audit lists such blocks (`unfiltered_html_review`).
- **A single script block.**

Everything else — text, links, layout, images — must be rewritten as editable core blocks even when that costs a ladder rung. Plan mappings assuming this policy; a "downgrade to core/html" that violates it bounces off validation instead of shipping.

## Fidelity discipline

- Reproduce structure and spacing faithfully; accept sub-pixel/minor drift to stay on a lower ladder rung.
- Anything dropped (animation, effect, unsupported layout) goes in the report's residual-drift list with the reason.
- Long-tail markup with no clean mapping → decompose into core blocks plus tightly-scoped CSS where possible; `core/html` is a fallback only within the core/html policy above (embeds, bare SVG, scripts), flagged as a TODO. Do not invent block types.
- **WordPress texturises content on output.** A straight apostrophe or quote in the stored text is shown as a typographic one, and a hyphen with a space on each side as an en dash. A design whose source shows straight quotes will differ by a fraction of a pixel per line. Record it as drift; do not turn texturising off for it.
- **A shared section is measured again in every host.** The same screen width gives a different column width when the host page adds its own padding, so a minimum width or a wrap that never bit on the first page can bite on the second.
