# Scripts, icons and pictures

## What a script does, and where that goes

Read the theme's own scripts (`<dir>/original/scripts/`, listed in `facts.json` with what replaces each library), and list what a visitor would miss. Then take the first that does it:

1. **Core.** A lightbox is the image block's `"lightbox":{"enabled":true}`, a menu button is Navigation, a drop-down or toggle is Details (give a set of them the same `"name"` and one closes another), tabs are Tabs. Fades and hovers are CSS transitions. Video sizing is the embed block's own.
2. **PHP**, where a script rewrites text the server could have written: a filter in `functions.php`, such as `render_block_core/post-date`.
3. **A plugin**, where `plugins.md` names one.
4. **A behaviour of this skill**, tested and wired in by one command:

   ```bash
   <tool> add --out <dir> masonry photosets keys page-count
   ```

   | Name | Class to give | Does |
   |---|---|---|
   | `masonry` | `is-style-masonry` on a `core/post-template` with a grid layout | closes up the rows: each post goes to the shortest column, in order. Holds posts that span two columns |
   | `photosets` | `is-style-photosets` on `core/post-content`, in `parts/posts.html` and `single.html` | crops each row of a gallery to its shortest photo, as Tumblr and the photoset-grid libraries do |
   | `keys` | `is-style-keys` on `core/query`, in its attributes and its HTML | J goes to the next post, K to the one before |
   | `page-count` | `is-style-page-count` on `core/query-pagination-numbers`, in the pagination | says "Page 1 of 2" in place of the numbers. A filter in `functions.php`, no script: change its wording there |

5. **A script of the theme**, for what is left: a clock, windows that drag, a full-screen button, a custom cursor.

   ```bash
   <tool> add --out <dir> clock --block core/paragraph --label "Clock"
   ```

   This registers the block style, loads `assets/js/clock.js` on pages that use it, and puts an empty rule in the block's stylesheet. You write both. With `--style` there is no script: that is how to register any block style with CSS.

A button that runs a script is `core/button` as a real button: `<!-- wp:button {"tagName":"button","className":"is-style-drag"} --><div class="wp-block-button is-style-drag"><button type="button" class="wp-block-button__link wp-element-button">Allow dragging</button></div><!-- /wp:button -->`. The class is on the wrapper. A script that works on several elements finds each by its own block style: register the others with `--style`.

One file can hold several scripts, and a copy of a library or two before them. A script in `failed` is gone: say so, and do not guess what it did.

Name in the summary what was ported, with what, and what was not.

## Rules for a script

- **Written anew from what it does, never copied.** No jQuery and no library. The original's timing, distances and colours are worth keeping.
- **The page is whole without it.** Content is in the blocks, never made by the script, and nothing waits hidden for it.
- It finds its block by the block style, and works on each one it finds. Elements it adds are for decoration (`aria-hidden="true"`) or real buttons with a name.
- What moves by itself stops for `prefers-reduced-motion: reduce`, and while the tab is hidden: draw with `requestAnimationFrame`.
- What a pointer can do, a keyboard can too. Keys that jump between posts leave alone a key pressed in a field or with a modifier.
- Words that a person reads come from PHP through the filter `script_module_data_<slug>-<name>`, so that they can be translated. The script reads them as JSON from the element `#wp-script-module-data-<slug>-<name>`.
- No `innerHTML`, no `eval`, no request to another site ✓.
- Try it with `try`, at both widths. `check` sees still pages only. Full screen cannot be tried without a window: say so.

**Left out:** what `facts.json` calls a service, such as trackers and share buttons from another company. They need somebody's account, or send visitors' data away. `plugins.md` has what to recommend instead.

## Icons

An icon font is downloaded with the other fonts, and `prepare` prints each icon in view: its code, font, size, colour and what it stands on. Keep them: they are much of a theme's look. Use the font as the original does, in `::before` on the block it decorates, with `font-family: FontAwesome` and the same code. Icons by post type go under the post format class:

```css
.format-quote .wp-block-post-date::before {
	content: "\f10d" / "";
	font-family: FontAwesome;
}
```

The `/ ""` keeps screen readers from reading the glyph. Declare the font in `theme.json` as any other, so that it loads. An icon that stands on its own is `core/icon` where core has one like it.

## Pictures

`facts.json` lists the downloaded pictures under `images`, by their old address. Look at each: one may be a picture of an error. Name those the theme uses as `assets/images/<name>`, and `check` copies them into the theme.

- In CSS: `url(../../images/name.png)`. Never in `styles/blocks/`, where WordPress does not resolve the address ✓.
- A sprite is one picture of many. At a fixed size, show a part of it with `background-position`, as the original's CSS does. For a piece that must stretch or stand alone, cut it out:

  ```bash
  <tool> crop <dir>/images/sprite.png --out <dir> --box 0,36,536,22 --to title-bar.png
  ```

- **A window or frame drawn with pictures** has a fixed width in the original, and must shrink on a phone. One picture of the whole frame is `border-image` on the post: `border: 22px solid; border-image: url(../../images/frame.png) 22 fill / 22px stretch`, where the numbers are the width of its edges. `crop` writes the piece into the theme's `assets/images/`. A title bar with buttons at its ends is three backgrounds on one box, each from its own piece: the left end, the right end, and the middle with `repeat-x` behind them. Words that are part of the picture are a piece of their own, centred on top: better real text, where the font allows.
- In a template or part, which are plain HTML and cannot name a theme file: a pattern holds the block, and the template names the pattern, `<!-- wp:pattern {"slug":"<slug>/slides"} /-->`. `patterns/slides.php`:

  ```php
  <?php
  /**
   * Title: Slides
   * Slug: <slug>/slides
   * Inserter: no
   *
   * @package <slug>
   */

  ?>
  <!-- wp:image {"sizeSlug":"full","linkDestination":"none"} -->
  <figure class="wp-block-image size-full"><img src="<?php echo esc_url( get_theme_file_uri( 'assets/images/slide.jpg' ) ); ?>" alt=""/></figure>
  <!-- /wp:image -->
  ```

- A logo that stands in for the blog's own is `core/site-logo`, not a theme file.
