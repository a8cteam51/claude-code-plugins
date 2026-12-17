# Layouts

How the starter theme is built, and the arrangements Tumblr themes use most. All of it was run on WordPress 7.2. Take the parts the theme needs and change the values.

## The post

Every post, page, comment area and "nothing found" message is a group with the block style **Post**, and `styles/blocks/post.json` is the one place for its look. A card is this file and nothing else, with no CSS and nothing to repeat in the templates:

```json
"styles": {
	"color": { "background": "var:preset|color|card" },
	"border": { "radius": "3px", "width": "1px", "style": "solid", "color": "#00000014" },
	"shadow": "0 1px 3px #00000040",
	"spacing": { "padding": { "top": "20px", "bottom": "20px" } }
}
```

- **Photos that run to the post's edges, text that does not:** the space beside the text is `settings.custom.post.gutter` in `theme.json`, and the post has no side padding. The post, its content and its media all read the gutter: text keeps it, and the first photo, gallery, player or video of those post types ignores it. Where they run to the window's edge on a phone, the root padding in `theme.json` is `0` and the gutter alone keeps the text off it. It is one value for both sides. One that shrinks on phones is a `clamp()`: `clamp(16px, 5vw, 50px)`.
- **Photos wider than a narrow column of text**, as in many photo themes: `settings.layout.contentSize` is the width of the photos, and the gutter what is left beside the text. With text of 600px: `"gutter": "max(0px, calc((100% - 600px) / 2))"`. It is `0px` on phones by itself. A post type that stays as wide as the text, such as photosets, comes out of the list in `core-post-content.css`. No negative margins and no `transform`.
- **Photos that line up with the text:** the gutter stays `0px`, as the starter has it, and any space around the two is padding in `post.json`, as on any box.
- `settings.layout.contentSize` is the width of the post, edge to edge, not of its text.
- Text narrower than its post and at its left: padding in `post.json`, and on the post `"contentSize":"700px","justifyContent":"left"` in place of the starter's `contentSize`. Its post content then loses `"align":"full"` and its own `contentSize`.
- A photo that touches the top edge too: top padding `0` in `post.json`, and the space above the text on the title's top margin.
- Posts with a line between them: a bottom border in `post.json`.
- One box around all the posts: the colour and the padding go on `main` in each template, and `post.json` keeps only the space between posts. Beside a sidebar, the colour goes on the posts' `core/column` instead, which is as tall as the sidebar.

## A sidebar

Most Tumblr themes have one. Run this **before** editing the templates, with the widths `measure` gives:

```bash
<tool> sidebar --out <dir> left --width 300px --gap 20px
<tool> sidebar --out <dir> right --width 300px --gap 40px --band
<tool> sidebar --out <dir> left --width 300px --gap 0px --edge
<tool> sidebar --out <dir> left --width 120px --gap 40px --edge --inset 40px --at middle
<tool> sidebar --out <dir> right --width 220px --gap 20px --band --only single
```

It puts every template in columns. Without `--band` the header part is the sidebar (title, avatar, description and menu in one box, the usual case), and the footer comes under the posts. With `--band` the header stays across the top, and a new `parts/sidebar.html` is the sidebar.

- `--edge`: the sidebar stands at the edge of the window, and the posts start beside it. Without it, sidebar and posts are centred together. `--inset` is the space between the window's edge and the sidebar: the root padding of `theme.json` does not reach it.
- `--at middle` or `--at bottom`: where the sidebar stands in the window. Without it, at the top. For one that ends a little above the bottom, pad the group in the part.
- `--static`: the sidebar scrolls away with the page. Without it, it stays in view, as `position: fixed` or `sticky` does.
- `--only`: the templates that get it, for a theme with a sidebar on some views. With `--band`, so that the header stays where it is.
- `parts/sidebar.html` starts with a tagline, a menu and a search. Replace them with what the original's sidebar holds.
- A sidebar on each side: run it for one, then add a third `core/column` to each template.
- A credit or other footer line that the original has in its sidebar goes at the end of the header part. The footer part then goes, with its line in every template and its entry in `theme.json`.
- The header part keeps the padding of a header: take it out.
- The columns stack below 782px. `sidebar` sets the theme's phone width to that, so that `@mobile` starts there too.
- On phones the columns stack in order: a left sidebar comes above the posts, a right one below.
- `core/column` adds its padding to its width. Padding goes on a group inside the column.
- For a box around the sidebar, add `"className":"is-style-post"` to the group in the part, or give it its own colours.

A menu set as rows, the usual look in a sidebar, is a block style on Navigation. Register `rows` for `core/navigation`, and in `core-navigation.css`:

```css
.wp-block-navigation.is-style-rows :is(.wp-block-navigation__container, .wp-block-page-list) {
	flex-direction: column;
	align-items: stretch;
	gap: 0;
	width: 100%;
}

.wp-block-navigation.is-style-rows .wp-block-navigation-item__content {
	display: block;
	padding: 0.5em 1em;
	border-bottom: 1px solid var(--wp--preset--color--line);
}
```

## A band across the top

```html
<!-- wp:group {"metadata":{"name":"Site header"},"align":"full","style":{"dimensions":{"minHeight":"130px"},"spacing":{"padding":{"top":"var:preset|spacing|40","bottom":"var:preset|spacing|40"}}},"backgroundColor":"contrast","textColor":"base","layout":{"type":"constrained"}} -->
<div class="wp-block-group alignfull has-base-color has-contrast-background-color has-text-color has-background" style="min-height:130px;padding-top:var(--wp--preset--spacing--40);padding-bottom:var(--wp--preset--spacing--40)">
	<!-- wp:group {"metadata":{"name":"Title and menu"},"layout":{"type":"flex","justifyContent":"space-between"}} -->
	<div class="wp-block-group">
		<!-- wp:site-title {"level":0} /-->

		<!-- wp:navigation {"overlayMenu":"never"} -->
			<!-- wp:page-list /-->
		<!-- /wp:navigation -->
	</div>
	<!-- /wp:group -->
</div>
<!-- /wp:group -->
```

A header that stays in view takes one rule, in `core-template-part.css`:

```css
header.wp-block-template-part {
	position: sticky;
	top: 0;
	z-index: 1;
}
```

## A grid

Posts in rows, each row as tall as its tallest post. `prepare` sets this up where the original has a grid. The columns drop in number where one would be narrower than the minimum:

```html
<!-- wp:post-template {"style":{"spacing":{"blockGap":"20px"}},"layout":{"type":"grid","columnCount":3,"minimumColumnWidth":"260px"}} -->
```

`settings.layout.contentSize` is then the width of the whole grid. `single.html` and `page.html` want one post's width: put `"contentSize"` in the layout of their `main`.

A grid with columns of one fixed width, as many as fit, is `"layout":{"type":"grid","minimumColumnWidth":"400px"}` with this in `core-post-template.css`:

```css
.wp-block-post-template.is-layout-grid {
	grid-template-columns: repeat(auto-fill, min(100%, 400px));
}
```

**Masonry**, where posts of different heights close up, is the same grid with a behaviour: `<tool> add --out <dir> masonry`, and `"className":"is-style-masonry"` on the post template. Each post goes to the shortest column, in order, as the Masonry library does it. Without its script the rows do not close up, and nothing else changes.

A post two columns wide, in either, is `core-post-template.css`:

```css
@media (width > 600px) {
	.wp-block-post-template.is-layout-grid > .wp-block-post:nth-child(5n+1) {
		grid-column: span 2;
	}
}
```

**Tiles**, a grid of equal squares that show a photo or a title and open the post: a second file in `styles/blocks/`, `tile.json`, for the look, the class `is-style-tile` on the post in `parts/posts.html`, its post content with a plain `{"layout":{"type":"constrained"}}`, and this CSS in `core-group.css` and `core-post-content.css`:

```css
.wp-block-group.is-style-tile {
	aspect-ratio: 1;
	overflow: hidden;
}

.wp-block-post:not(.format-image, .format-gallery) .is-style-tile .wp-block-post-content {
	display: none;
}

.is-style-tile .wp-block-post-content,
.is-style-tile .wp-block-post-content > :first-child,
.is-style-tile .wp-block-post-content > :first-child :is(figure, img) {
	width: 100%;
	max-width: none;
	height: 100%;
	margin: 0;
	object-fit: cover;
}

.is-style-tile .wp-block-post-content > .wp-block-gallery > :not(:first-child) {
	display: none;
}
```

## Details beside the post

A date or a type icon in the margin: a row in the post, which stacks on phones. Use it where posts have no box of their own. In a card the row does not read the gutter: give the two groups side padding.

```html
<!-- wp:group {"tagName":"article","metadata":{"name":"Post"},"className":"is-style-post","style":{"spacing":{"blockGap":"0"},"@mobile":{"layout":{"orientation":"vertical","justifyContent":"stretch"}}},"layout":{"type":"flex","flexWrap":"nowrap","verticalAlignment":"top"}} -->
<article class="wp-block-group is-style-post">
	<!-- wp:group {"metadata":{"name":"Post date"},"style":{"layout":{"selfStretch":"fixedNoShrink","flexSize":"180px"},"@mobile":{"layout":{"selfStretch":"fit"}}},"fontSize":"small","layout":{"type":"default"}} -->
	<div class="wp-block-group has-small-font-size">
		<!-- wp:post-date {"isLink":true} /-->
	</div>
	<!-- /wp:group -->

	<!-- wp:group {"metadata":{"name":"Post body"},"style":{"layout":{"selfStretch":"fill"}},"layout":{"type":"default"}} -->
	<div class="wp-block-group">
		<!-- wp:post-title {"isLink":true} /-->

		<!-- wp:post-content {"layout":{"type":"constrained","contentSize":"100%"}} /-->
	</div>
	<!-- /wp:group -->
</article>
<!-- /wp:group -->
```

## Menus and panels that open

A drop-down, a pop-up or a tab that shows text or links is `core/details`, which opens in place. A long menu behind a button is Navigation with `"overlayMenu":"always"`. A menu of links alone, which opens on hover, is Navigation with `core/navigation-submenu` in it.

**A row of drop-downs**, such as a menu bar, is a flex group of Details blocks. Give them the same `"name"`, and one closes another. What is in each goes in **one** group, which hangs below. Register `menu` for `core/details` (`add menu --block core/details --style`), and in `core-details.css`:

```css
.wp-block-details.is-style-menu {
	position: relative;
}

.wp-block-details.is-style-menu > summary {
	list-style: none;
}

.wp-block-details.is-style-menu > .wp-block-group {
	position: absolute;
	z-index: 2;
	top: 100%;
	left: 0;
	width: max-content;
	margin-block: 0;
}
```

Details does not close on Escape or on a press beside it. Where the original's menus do, that is a small script.

**Links that show one type of post** are WordPress's own lists by post format: `/?post_format=image`, with `gallery`, `quote`, `link`, `chat`, `audio` and `video`. Text posts have no such list, and neither have asks. The list covers the whole blog, where the original's script hid posts on one page.

## Fixed parts beside the posts

A menu bar, an icon column or a box that stays where it is while the posts scroll. Each is a group with a block style (`add desktop-icons --block core/group --style`), and its place is CSS:

```css
.wp-block-group.is-style-desktop-icons {
	margin-block: 0;
}

@media (width > 1000px) {
	.wp-block-group.is-style-desktop-icons {
		position: fixed;
		top: 60px;
		right: 36px;
	}
}
```

- The group that holds them says `"blockGap":"0"`: the gap moves fixed children too.
- Below the width where they would cover the posts, they stand in the page, above the posts. An original without a phone layout has no such width: take that of the posts and the parts together.
- A bar at the top that is fixed needs the same space above `main`, and `scroll-margin-top` on the posts if keys jump to them.

## CSS most themes need

None of these has a setting. Copy what applies, into the stylesheet of the block it names. `line` is a colour for borders that the starter does not have: add it to the palette where the theme has one.

```css
/* core-quote.css: a quote post, set larger than a quote in a text post. The quotation marks and the dash only where the original has them */
:is(.format-quote, .single-format-quote) .wp-block-post-content > .wp-block-quote {
	border: 0;
	padding: 0;
	font-size: var(--wp--preset--font-size--large);
}

:is(.format-quote, .single-format-quote) .wp-block-post-content > .wp-block-quote > p:first-of-type::before {
	content: open-quote;
}

:is(.format-quote, .single-format-quote) .wp-block-post-content > .wp-block-quote > p:last-of-type::after {
	content: close-quote;
}

:is(.format-quote, .single-format-quote) .wp-block-quote cite::before {
	content: "\2014\00a0";
}

/* core-paragraph.css: the lines of a chat */
:is(.format-chat, .single-format-chat) .wp-block-post-content > p {
	margin-block: 0;
	padding-block: 0.5em;
	border-bottom: 1px solid var(--wp--preset--color--line);
}

/* core-paragraph.css: quotation marks around what is said in a chat, where the original has them. The margin takes back the space after the name: -0.6em in a monospaced font */
:is(.format-chat, .single-format-chat) .wp-block-post-content > p > strong:first-child::after {
	content: "\00a0\201c";
	margin-inline-end: -0.25em;
	font-weight: 400;
}

:is(.format-chat, .single-format-chat) .wp-block-post-content > p:has(> strong:first-child)::after {
	content: "\201d";
}

/* core-post-content.css: photos, players and videos without their captions in a list. Only where the original hides them */
.wp-block-post:is(.format-image, .format-gallery, .format-audio, .format-video) .wp-block-post-content > :not(:first-child) {
	display: none;
}

/* core-gallery.css: a photoset as one photo under the other */
:is(.format-gallery, .single-format-gallery) .wp-block-post-content > .wp-block-gallery.has-nested-images .wp-block-image:not(#individual-image):nth-child(n) {
	width: 100%;
}

/* Rows cropped to their shortest photo, where core takes the tallest: no CSS, but the photosets behaviour in scripts.md */

/* core-gallery.css: photos in their own shape, not cropped to equal tiles */
.wp-block-post-content .wp-block-gallery.has-nested-images.is-cropped .wp-block-image:not(#individual-image) {
	align-self: flex-start;
}

.wp-block-post-content .wp-block-gallery.has-nested-images.is-cropped .wp-block-image:not(#individual-image) img {
	height: auto;
	object-fit: contain;
}

/* core-gallery.css: photos at their own width, centred, one under the other. Needs the filter for `sizes` in block-rules.md too */
.wp-block-post-content > .wp-block-gallery.has-nested-images .wp-block-image:not(#individual-image):nth-child(n) {
	width: 100%;
	align-items: center;
}

.wp-block-post-content > .wp-block-gallery.has-nested-images.is-cropped .wp-block-image:not(#individual-image) img {
	flex: none;
	width: auto;
	height: auto;
	object-fit: contain;
}

/* core-gallery.css: a set of three photos that stays in one row on phones. Core makes two rows of it there, and needs no help with other numbers */
@media (width < 600px) {
	.wp-block-post-content .wp-block-gallery.has-nested-images .wp-block-image:not(#individual-image):first-child:nth-last-child(3),
	.wp-block-post-content .wp-block-gallery.has-nested-images .wp-block-image:not(#individual-image):first-child:nth-last-child(3) ~ .wp-block-image {
		width: calc((100% - 2 * var(--wp--style--unstable-gallery-gap, 16px)) / 3);
	}
}

/* core-navigation.css: links as buttons, with "buttons" registered for core/navigation */
.wp-block-navigation.is-style-buttons .wp-block-navigation-item__content {
	padding: 0.5em 1em;
	border: 1px solid;
	border-radius: 3px;
}

/* core-query-pagination.css: Previous and Next as buttons, Next at the right on the first page too */
.wp-block-query-pagination > :is(.wp-block-query-pagination-previous, .wp-block-query-pagination-next) {
	padding: 0.5em 1em;
	border: 1px solid;
	border-radius: 3px;
	text-decoration: none;
}

.wp-block-query-pagination > .wp-block-query-pagination-next {
	margin-inline-start: auto;
}

/* core-separator.css: a short line, with "short" registered for core/separator */
.wp-block-separator.is-style-short {
	width: 120px;
	height: 4px;
	border: 0;
	background: currentColor;
	opacity: 1;
}

/* core-query-pagination-numbers.css: the current page in a box */
.wp-block-query-pagination-numbers .page-numbers.current {
	padding: 0.25em 0.5em;
	background: var(--wp--preset--color--accent);
	color: var(--wp--preset--color--base);
}
```

(The comments are for this page: the theme's stylesheets hold none.) Check first that the original really shows a detail: a rule in its CSS may match nothing.
