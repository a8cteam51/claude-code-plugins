# Block rules

The rules of `html-to-block-theme` that matter most, cut to what a Tumblr theme needs. `check` enforces those marked ✓.

## The ladder

Settle every visual detail on the lowest rung that does it:

1. **A core block and its settings**, with values from `theme.json`. Most of a theme is this rung: `styles.elements` and `styles.blocks` in `theme.json` for what is the same everywhere, attributes on the block for what is particular to one place.
2. **A block style**: used as `is-style-<slug>`. Where settings can express the look and it is used in several places, a file in `styles/blocks/` holds it with no CSS, as the starter's `post.json` does. Otherwise `register_block_style()` in `functions.php`, its CSS in that block's stylesheet.
3. **Behaviour core has**: Navigation, Search, Query, Details, Tabs, Accordion, the gallery's lightbox. Past that, a plugin (`plugins.md`) or a small script behind a block style (`scripts.md`). A theme holds no custom block, no library and no copy of the Tumblr theme's JavaScript ✓.
4. **CSS**, the last resort: small, scoped to a block, and named in the summary with the reason no lower rung did it.

## Markup

- **No `wp:html`** ✓, and no Classic or Shortcode block ✓. Text, links, images, menus, icons and forms are core blocks. What has no block is dropped and reported.
- **The only HTML comments are block delimiters** ✓.
- **Every group has a name** ✓ for what it is: `"metadata":{"name":"Post details"}`.
- **Post content has a constrained layout** ✓: `<!-- wp:post-content {"layout":{"type":"constrained"}} /-->`.
- **A setting is an attribute, never a class.** A `className` is `is-style-*` with a registration behind it ✓, or core's `screen-reader-text`.
- **The saved HTML holds what the attributes ask for.** A static block (group, paragraph, heading, image, columns) needs its classes and inline styles written out as the editor saves them: `"fontSize":"small"` and `class="has-small-font-size"`. Colours: `"textColor":"base"` is `has-base-color has-text-color`, `"backgroundColor":"accent"` is `has-accent-background-color has-background`, `"borderColor":"line"` is `has-border-color has-line-border-color`, a link colour under `style.elements.link` is `has-link-color`. A block that closes itself (`/-->`) needs none.
- Do not invent attributes. When unsure, read the block's `block.json` at `https://raw.githubusercontent.com/WordPress/gutenberg/trunk/packages/block-library/src/<block>/block.json`.
- A part that is deleted leaves `templateParts` in `theme.json` too, and one that is added goes in.
- `main` is a group with `"tagName":"main"`. One H1 per view. No skip link: core prints one.
- No `templates/front-page.html` ✓.

## theme.json

- The Tumblr theme's options become presets: its colours are the palette, its fonts the font families (`fontFace` entries are ready in `facts.json`), its sizes the font sizes.
- A value used once stays a value: presets are for what repeats.
- A colour, size or space used on more than one block is a preset, and blocks name it: `var:preset|spacing|40` in attributes, `var(--wp--preset--spacing--40)` in saved HTML and CSS.
- Never a palette slug `text`, `link` or `border`, or a font size `custom` ✓: they collide with core's classes.
- Colours in `style.elements`, `:hover` and `@mobile` are hex, eight digits for transparency. WordPress drops `rgba()` there.
- Pixels are whole ✓. Finer values use `em`. A size that the original sets in `em` can be whole pixels too: 1.2em of 13px is 16px.
- Form fields take their colours and borders from `styles.elements.textInput` and `select`, with no CSS.
- Buttons, the search button and the comment button take theirs from `styles.elements.button`.
- A font family's name cannot start with a digit ✓: the font then never loads.
- `contentSize` is the theme's real post width, edge to edge. Fluid sizes are `clamp()` values of the preset.

## Responsive

- There are two breakpoints. An original with more keeps the two that change its layout, and the summary names the rest. `settings.viewport` in `theme.json` sets them: `{"mobile":"600px","tablet":"900px"}`. `@mobile` is up to the first, `@tablet` between the two.
- A part that stands beside the posts by `position: fixed` may need a width of its own to stop at: a media query in its stylesheet, as in `layouts.md`.
- On a block, the state stands in `style`, and holds what `style` itself holds:

  ```json
  "style": {
  	"spacing": { "padding": { "left": "200px" } },
  	"@mobile": {
  		"spacing": { "padding": { "left": "0px" } },
  		"typography": { "fontSize": "14px" },
  		"layout": { "orientation": "vertical", "justifyContent": "stretch" }
  	}
  }
  ```

  It prints nothing in the saved HTML, and beats the inline style there.
- A block's own size in a row is `style.layout`, not `layout` ✓: `"style":{"layout":{"selfStretch":"fixedNoShrink","flexSize":"180px"}}`. The rest of the row is `"selfStretch":"fill"`. In a vertical group `flexSize` is a height.
- Attributes print inline, and a media query in a stylesheet cannot beat them. A value that steps at another width lives wholly in the stylesheet, with the attribute unset.

## CSS

- **One file per block type** ✓: `assets/css/blocks/core-<block>.css`, added to the list in `functions.php` ✓. It loads only with its block, and in the editor.
- **`style.css` holds no rule for a block** ✓, only the header, text wrapping and what belongs to no block.
- Select the block's own class (`.wp-block-quote`) or a registered style, on its own or under a post format class (`.format-quote .wp-block-quote`), `.wp-block-post-template` (in a list) or `.single` (on its own page). Never the Tumblr theme's class names.
- Values come from presets. No `!important`, and no comments beyond the header.
- Transitions sit under `@media (prefers-reduced-motion: no-preference)`. Never remove a focus outline.

## Traps

- WordPress puts `blockGap` between the children of every group. Set `"blockGap":"0"` where the theme's own margins do the spacing.
- A vertical flex group wraps unless it says `"flexWrap":"nowrap"`.
- Child blocks of a constrained group are centred, with margins that nothing beats: a side margin on one, or a negative margin on a photo, does nothing. `"justifyContent":"left"` in the layout keeps them left; on `main` that is the window's edge.
- `"blockGap":"0"` on a group also clears the top margin that `theme.json` gives its children. Put that space on the block itself. The starter's posts do this: the space between title, content and details is in their attributes, not in `theme.json`.
- WordPress also puts `blockGap` between the header, `main` and the footer, and after a hidden first child. The starter's `main` has a top margin of 0 for that reason.
- The menu that opens is no wider than `wideSize`. `check` pictures it as `menu-1200.png` and `menu-390.png` where there is a menu button. A small drop-down in the original becomes a full window here: for a short menu on a wide screen, showing the links is often better.
- A style on a paragraph or heading goes in the block's attributes as well as in its HTML. With the HTML alone the editor calls the block valid and then breaks it when it saves.
- Text set with `writing-mode: vertical-rl` turns its logical properties with it: `inset-inline-end` is then its bottom. Use `right` and `left`.
- The links of a menu take the colour of their text: `styles.blocks.core/navigation.color.text`. A link colour under `elements.link` there does nothing.
- Navigation collapses to a button below 600px unless it says `"overlayMenu":"never"`.
- `core/post-template` is a `ul`, and each post an `li` in it. A list in a post's content is then a nested one: the starter's `core-list.css` gives it its disc back.
- Every layout, flex, constrained or flow, sets the margins of its children, so `.wp-block-post-title { margin-bottom: … }` does nothing. A margin in a stylesheet needs two classes: `.wp-block-group > .wp-block-post-title`.
- Not every block takes a margin: Navigation does not. Put the space on its neighbour.
- The Previous and Next links of a list take no border or padding; those of a single post (`core/post-navigation-link`) do. `layouts.md` has the CSS for the first.
- A template part cannot be sticky, and a sticky group inside one only sticks within it.
- With `"inherit":true` a query ignores its other settings. Leave them out.
- In a constrained or flow group the first child loses its top margin and the last its bottom margin. Use the group's padding.
- `"borderColor"` beside `"border":{"top":…}` draws all four sides. Put the colour inside the side: `"border":{"top":{"width":"1px","style":"solid","color":"#ccc"}}`.
- `core/column` adds its padding to its width, and so does a paragraph in a constrained group. Pad a group around it.
- A font size preset in a block's attributes beats any stylesheet. Where a post format has another size, leave the preset out and set both sizes in the block's CSS.
- A gallery is cropped to equal tiles and drops to two columns on phones, unless its CSS says otherwise. The space between its photos is `styles.blocks.core/gallery.spacing.blockGap` in `theme.json`. `--wp--style--gallery-gap-default` alone changes the widths and not the gap, so the last photo wraps.
- WordPress gives lazy images `sizes="auto"`, and a browser then ignores how wide the picture is: with `width: auto` in the CSS, a small photo is stretched across its container. Where a theme shows photos at their own width, put `add_filter( 'wp_img_tag_add_auto_sizes', '__return_false' );` in `functions.php`.
- `var:custom|post|gutter` in a block's attributes prints nothing. Write `var(--wp--custom--post--gutter)`. Only presets have the short form.
- Core styles some blocks: `core/quote` gets a margin, `cite` a size, buttons a fill. Look before adding a rule, and undo it in `theme.json` where it has the property.
