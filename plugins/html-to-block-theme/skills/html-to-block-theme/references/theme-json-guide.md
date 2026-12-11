# theme.json guide: design tokens as the single source of truth

`theme.json` is where the design system lives. Extract tokens from the design set's CSS **once**, unify near-duplicates across all files, and define them here as presets. Blocks then reference presets (`var:preset|color|primary`, `fontSize` slugs, preset spacing) so nothing is hardcoded twice.

Use schema version 3 and pin `$schema` so editors validate it:

```json
{
  "$schema": "https://schemas.wp.org/trunk/theme.json",
  "version": 3,
  "settings": { },
  "styles": { }
}
```

## Extracting tokens

Read the linked CSS (and CSS custom properties / `:root` variables — designers usually centralise tokens there). Map them:

- **CSS custom properties** (`--color-primary`, `--space-4`, `--font-body`) are the cleanest source — they *are* the token set. Mirror them into `theme.json` presets with stable slugs.
- **Repeated literal values** across rules (the same hex, the same `1.5rem`) → collapse to one preset. If two files use `#1a1a1a` and `#1b1b1b`, decide whether they are the same token (unify) or genuinely distinct.
- Round only where it does not shift the design perceptibly; otherwise preserve exact values.

## settings

```json
"settings": {
  "appearanceTools": true,
  "layout": { "contentSize": "768px", "wideSize": "1200px" },
  "color": {
    "palette": [
      { "slug": "primary",    "color": "#2563eb", "name": "Primary" },
      { "slug": "base",        "color": "#ffffff", "name": "Base" },
      { "slug": "contrast",    "color": "#111827", "name": "Contrast" }
    ],
    "custom": true,
    "defaultPalette": false
  },
  "typography": {
    "fluid": false,
    "fontFamilies": [
      {
        "slug": "body",
        "name": "Body",
        "fontFamily": "\"Inter\", sans-serif",
        "fontFace": [
          { "fontFamily": "Inter", "fontWeight": "400 700", "fontStyle": "normal", "src": ["file:./assets/fonts/Inter-Variable.woff2"] }
        ]
      }
    ],
    "fontSizes": [
      { "slug": "small",  "size": "0.875rem", "name": "Small" },
      { "slug": "medium", "size": "1rem",     "name": "Medium" },
      { "slug": "large",  "size": "1.5rem",   "name": "Large" },
      { "slug": "x-large","size": "2.5rem",   "name": "Extra large" }
    ]
  },
  "spacing": {
    "units": ["px", "rem", "%", "vw"],
    "spacingSizes": [
      { "slug": "20", "size": "0.5rem", "name": "Small" },
      { "slug": "40", "size": "1rem",   "name": "Medium" },
      { "slug": "60", "size": "2rem",   "name": "Large" },
      { "slug": "80", "size": "4rem",   "name": "Extra large" }
    ]
  },
  "viewport": { "mobile": "600px", "tablet": "960px" }
}
```

- **`appearanceTools: true`** turns on border/spacing/typography UI in one switch — prefer it over enabling each support individually.
- **Type and spacing tokens are fluid by default** (§ Fluid tokens): a size that is one value on a phone and another on a desktop runs evenly between the two, with no step. `settings.typography.fluid` stays off. With it on, WordPress computes a `clamp()` of its own from every fixed size, between viewport widths that are not the design's. A scaffold's value is not a given. With fluid off, a `clamp()` expression is still accepted as one block's own font size (`mapping-guide.md`).
- **`settings.viewport` sets the two breakpoints of per-viewport block attributes** (`mapping-guide.md` § Per-viewport values). `mobile` and `tablet` take px, em or rem and default to 480px and 782px. Set them to the design's two main breakpoints. Each bound is inclusive (`width <= value`) and keeps the design's unit: a design rule written `max-width: N` wants `N`, one written `min-width: N` in pixels wants the last whole pixel below it (`N - 1`), and one written in `rem` wants a hundredth of a `rem` below it (`47.99rem`).
- **A value written in pixels is a whole number of pixels.** Never `767.98px` for a breakpoint, never a fraction of a pixel for a letter spacing: a finer value uses a relative unit, such as `-0.02em` (`mapping-guide.md` § Pixel values are whole pixels). The standards audit fails on one.
- **`layout.contentSize`/`wideSize`** replace CSS container `max-width`. Constrained groups read these. They are also what post content is laid out with in every template, and so the width of each new block an editor adds: set them to the design's text column and its wide column (`mapping-guide.md` § Post content sits at content width).
- **Disable defaults you replace** (`defaultPalette: false`, `defaultFontSizes: false`, and `typography.defaultTextShadowPresets: false` when the design has text shadows of its own) so the editor only offers the design's tokens. This is for the editor: core's own variables and classes still print on the front end, as seen for the text shadows on 7.2.
- **Slugs are an API.** Once a block references `var:preset|color|primary`, renaming the slug breaks it. Choose semantic slugs (`primary`, `accent`, `surface`) up front.
- **Four slugs are reserved, because their class is one core uses as a flag.** WordPress prints a class for every preset with `!important`: `.has-<slug>-color` for a palette entry and `.has-<slug>-font-size` for a font size. A palette entry named `border` therefore prints `.has-border-color { color: … !important }`, and `has-border-color` is also the class core adds to every block that has one border colour for all sides. Each such block's text takes the palette colour, and an inline text colour cannot beat it. By the same pattern `text` collides with `has-text-color`, `link` with `has-link-color`, and a font size named `custom` with `has-custom-font-size`. Name a preset by its role (`hairline`, `ink`, `accent`). The collision was observed for `border`; the other three follow from the class pattern in core. The standards audit fails on all four.
- **Slugs are kebab-cased when WordPress generates CSS.** A slug like `type-h1` expands to `--wp--preset--font-size--type-h-1` (and the class `has-type-h-1-font-size`) — WordPress inserts a dash at letter/digit boundaries. Hand-written CSS referencing the un-expanded name (`var(--wp--preset--font-size--type-h1)`) silently resolves to nothing. Choose slugs already in fully-expanded kebab form (`type-h-1`, `heading-1`) so `theme.json`, generated classes, and `var(--wp--preset--…)` references all match verbatim.
- **Variable-font condensed cuts need no CSS.** Register a second `fontFamilies` entry whose `fontFace` declares `"fontStretch": "75%"` (or the design's width) against the **same** woff2 — selecting that family renders the condensed cut at rung 1. This works for any variable font with a width (`wdth`) axis.
- **A Fontsource file name says which axes the file holds,** and the set differs per family: `-wght-` for weight alone, `-standard-`, `-full-`, or one named axis (`-opsz-`, `-wdth-`). Fraunces ships a `full` file; Inter ships none. Read the package's file list before downloading, and take the file that holds every axis the design sets. Do not rewrite a URL the design links by a rule of thumb.

### Font faces: measure which file draws each weight

When one family is declared through several `@font-face` rules, including a variable face whose range covers the static ones, the file a weight is drawn from cannot be told from the order of the rules. An original can draw some weights from static files and others from the variable file, and the variable file's own instance at a static weight can be narrower than the static file. Neither "the static files" nor "the variable file for everything" then matches.

The measurement that settles it, in one call from the comparison harness (`visual-refinement.md`):

1. Load the candidate files as test families with the `FontFace` API.
2. Measure one long string at 100px at every weight the design uses, from four sources: the original's own declarations (a span in the original's pane), the build's, the variable file alone, and the static files alone.
3. Declare in `theme.json` the same split the original shows. A variable file can be declared for a sub-range (`"fontWeight": "601 799"`), which WordPress prints as it is.

- A design that uses weights between the static ones (650, 750) depends on the variable file. Without it the browser draws them with the next heavier static file.
- A width difference of a few hundredths of a percent is invisible in any box and still moves a line break at some width.
- If the page forces `font-family` with `!important`, apply the test face with `!important` too.
- Read a font file's character map before relying on a glyph it may not have.

## Template parts

Declare every file under `parts/` in `templateParts`, with its area:

```json
"templateParts": [
  { "name": "header", "title": "Header", "area": "header" },
  { "name": "footer", "title": "Footer", "area": "footer" },
  { "name": "newsletter", "title": "Newsletter", "area": "uncategorized" }
]
```

- **The area decides the element.** WordPress takes a part's area from this list, by the file's name, and prints a `header` part as `<header>` and a `footer` part as `<footer>`. A part that is not listed prints as a `<div>`. The page then has neither landmark, and every selector written against `header.wp-block-template-part` or `footer.wp-block-template-part` matches nothing, the root gap reset in `mapping-guide.md` § Layout traps included. Nothing reports it. Checked on WordPress 7.1.3.
- `name` is the file's name without `.html`, and `title` is what the Site Editor calls the part.
- **A scaffold's `theme.json` may list none, and replacing a `theme.json` whole drops the ones it had.** The standards audit fails on a part that is not declared (`template_parts`).

## styles

Global element and block defaults so individual blocks stay clean:

```json
"styles": {
  "color": { "background": "var:preset|color|base", "text": "var:preset|color|contrast" },
  "typography": { "fontFamily": "var:preset|font-family|body", "lineHeight": "1.6" },
  "spacing": { "blockGap": "var:preset|spacing|40" },
  "elements": {
    "link":    { "color": { "text": "var:preset|color|primary" } },
    "heading": { "typography": { "fontFamily": "var:preset|font-family|heading", "fontWeight": "700" } },
    "button":  {
      "color": { "background": "var:preset|color|primary", "text": "var:preset|color|base" },
      "spacing": { "padding": { "top": "var:preset|spacing|20", "bottom": "var:preset|spacing|20", "left": "var:preset|spacing|40", "right": "var:preset|spacing|40" } },
      "border": { "radius": "6px" }
    }
  },
  "blocks": {
    "core/heading": { "typography": { "lineHeight": "1.2" } }
  }
}
```

**Form fields are elements.** `styles.elements.textInput` takes the states `:focus`, `:focus-visible`, `::placeholder`, `:required`, `:user-valid` and `:user-invalid`, and no `:hover`. `styles.elements.select` takes `:hover`, `:focus`, `:focus-visible` and `:active`. `styles.elements.label` styles every label. A dropdown panel's shadow is `styles.blocks.core/navigation-submenu.shadow`, which lands on every submenu's panel: the submenus themselves are the menu's content, so the value does not go on each one. The same keys under `styles.blocks.<block>.elements` reach one block's fields. A search field's focus ring and placeholder colour, and its label's type, printed and applied this way on 7.2, so they are not rules in a block stylesheet.

Put a styling rule at the **most global level that is still correct**: element styles (`styles.elements.button`) over per-block, per-block (`styles.blocks.core/heading`) over per-instance. Only push values onto an individual block instance when that instance genuinely differs.

## Fluid tokens

The team's convention: a font size or a space with one value at the narrow end of a design and another at the wide end is one token whose value runs in a straight line between the two. It is written as the preset's own value, a font size in `rem` and a space in pixels:

```json
{ "slug": "x-large", "size": "clamp(1.5rem, 1.3143rem + 0.7619vw, 2rem)", "name": "Extra large" }
```

```json
{ "slug": "60", "size": "clamp(24px, calc(24px + 16 * (100vw - 390px) / 1050), 40px)", "name": "Large" }
```

The font size is 24px up to 390px wide and 32px from 1440px wide at the browser's default text size, with a straight line between. Work it out in pixels: the slope is (32 − 24) / (1440 − 390), which is `0.7619vw`; at a width of nothing the line is at 24 − 390 × the slope, 21.03px, which is `1.3143rem`; the ends are 24 / 16 and 32 / 16. Four decimal places keep the result within a hundredth of a pixel. The space is 24px plus 16px for the share of the 1050px already covered. WordPress prints either expression unchanged as the preset's custom property (seen on WordPress 7.1 with `settings.typography.fluid` off).

- **Every font size preset is in `rem`, fluid or fixed.** A size in pixels ignores the text size a visitor has set in the browser: at twice the default, this token written in pixels stays 32px at 1440px wide, and the `rem` form is 53px. The `rem` part of the middle value also keeps the text growing under zoom, which a viewport length alone does not. It is the form WordPress computes for its own fluid sizes, and the one Utopia writes. A fixed size is its pixel value over 16, the root size a theme leaves alone.
- **The larger end is at most 2.5 times the smaller.** Above that, zoom cannot bring the text to twice its size at every width (WCAG 1.4.4). A token over the ratio is built as designed, and the summary and the report name it.
- **A space keeps pixels,** in the `calc()` form, which holds whole numbers only. There is no settled practice for it: WordPress's default theme writes its fluid spacing in pixels, and Utopia offers both units.
- **A space that is not a whole pixel is written in `rem`,** and so is every space of a design that writes its own in `rem`. A design on a baseline grid has spaces that are fractions of its line: half of a 25px line is 12.5px, which the audit fails in pixels and which `0.78125rem` holds exactly. Do not round such a space to a pixel: the grid is the design. A spacing preset takes any length, and the audit's whole-pixel rule reads pixels only.
- **A token the design already writes as `clamp()` or in viewport units keeps its line.** `fig-to-html` and `sp-site-design-harness` both write their tokens that way, in pixels: a font size is converted to the `rem` form, which draws the same size at the default text size.
- **A token the design steps becomes fluid.** A fixed value with another inside a media query gives the same two ends: make them one expression. The two widths are the ones the design was drawn at: the frame widths its documents give, and otherwise the run's desktop width and its phone width (390px unless the design says otherwise).
- **A step is kept in three cases,** as a token override (§ Responsive token overrides): a design document says the step is meant; the token has three or more values that do not sit on one line; the source is a live site, which is copied as it is (`live-site-guide.md`).
- **Between its two ends the build then differs from a stepped original, by decision.** The blueprint's token set gives each such token in both forms, the design's steps and the expression, and the summary lists them as a default taken (SKILL.md, Phase 1, step 7). The comparison treats them as `visual-refinement.md` § Widths and heights to check says.
- **A fluid space reaches a block as a preset only.** Block gap drops a raw value that contains a parenthesis (`mapping-guide.md`), so a `clamp()` is `var:preset|spacing|<slug>`, never a block's own value.
- **Both ends are whole pixels as designed** (`mapping-guide.md` § Pixel values are whole pixels): a space's as written, a font size's before it is divided by 16.

## Responsive token overrides

`theme.json` has no media queries for its tokens. When a token keeps its steps (§ Fluid tokens), override the generated custom property in the theme's root `style.css`. (A value on **one block** that changes per breakpoint is not a token: it is a per-viewport block attribute, `mapping-guide.md` § Per-viewport values.)

```css
@media (max-width: 781px) {
	:root:root {
		--wp--preset--spacing--80: 2.5rem;
	}
}
```

- Scope as **`:root:root`** — the doubled selector beats the global-styles `:root` block regardless of stylesheet print order; a bare `:root` override loses unpredictably.
- Root `style.css` is the home for these overrides, which select no block (a rule that selects one is block CSS and fails the audit there, `standards.md` § Custom CSS is a last resort), while a separate `assets/css/tokens.css` is flagged STRAY. Note `style.css` must be explicitly enqueued on block themes (`standards.md`).
- **`:root:root` reaches the presets only.** The page gutter is root padding (`styles.spacing.padding` with `settings.useRootPaddingAwareAlignments`), and WordPress declares its properties, `--wp--style--root--padding-*`, on `body`. A value set on `:root` is only inherited there, so `body`'s own declaration wins and the override does nothing, with no error. Override them on `:root body`, which outranks core's `body` rule in either stylesheet order:

  ```css
  @media (max-width: 767px) {
  	:root body {
  		--wp--style--root--padding-right: 1.25rem;
  		--wp--style--root--padding-left: 1.25rem;
  	}
  }
  ```

  A gutter that scales with the viewport needs no override: each side takes a `clamp()` in `theme.json`. Checked on WordPress 7.1.3.

### Reset rules the design relies on

A design built on a reset (normalize, a utility framework's base layer) gets behaviour from it that neither blocks nor `theme.json` provide: `sub` and `sup` kept out of the line's height, for example, without which a paragraph with one superscript is a few pixels taller. When the design loads a reset, list which of its rules the content actually exercises and carry those, and only those, into the root stylesheet.

## Unifying across the file set

Because every design file feeds one theme:

1. Start from `analysis/tokens.json`: the design's tokens, read once from its stylesheets, each with the custom property or the selectors it comes from and the number of times it is used. Add what each view's report lists under `local_tokens`.
2. Deduplicate by value and intent; pick one slug per token.
3. Resolve conflicts (two files, slightly different "primary") by choosing the dominant value and noting the reconciliation in the blueprint.
4. Only after the unified set is settled do blocks start referencing it.

## What does not belong in theme.json

- One-off geometry for a single section (use the block instance's `style`).
- Behaviour/JS (see `custom-blocks-guide.md`).
- Anything achievable by a block style variation (registered in `functions.php` with `register_block_style()`, CSS in one file per block type under `assets/css/blocks/` — see `block-styles-guide.md`).
