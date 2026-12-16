# Plugins for what a theme should not hold

Likes, share buttons, forms and pop-ups belong to the site, and outlive its theme. Where the Tumblr theme has one of these, the block theme leaves a place for the plugin that does it, and works without it. An option of the Tumblr theme that is off by default gets no place: name the plugin in the summary. Look at the default in `options`: infinite scroll is on in some themes and off in others.

| The Tumblr theme has | Recommend | `serve --plugins` |
|---|---|---|
| Ask box, submissions, contact form | Jetpack: Form, on a page | `jetpack` |
| Share buttons | Jetpack: Sharing Buttons | `jetpack` |
| Likes, reblogs | Jetpack: Like, with `"showReblogButton":true`. Without a WordPress.com connection: Reactions | `jetpack`, `blocks/reactions` |
| Related posts | Jetpack: Related Posts. To lay them out as the theme's own posts: Related Posts for Query Loop, beside Jetpack | `jetpack`, `blocks/jp-related-posts-query-loop` |
| Disqus | WordPress's own comments, or Jetpack Comments | – |
| Analytics | Jetpack Stats | – |
| Instagram feed | Jetpack: Latest Instagram Posts | – |
| Slideshow of photos | Jetpack: Slideshow | `jetpack` |
| Slideshow or row of posts | Carousel | `blocks/a8csp-carousel` |
| Infinite scroll, load more | Query Loop Load More | `query-loop-load-more` |
| Pop-up, about box | Modal | `blocks/modal` |
| Back to top | Scroll to Top | `blocks/scroll-to-top` |
| Filtering posts without a new page. First see the links by post type in `layouts.md`, which need no plugin | Query Loop Filters, from `github.com/humanmade/query-filter` (the one on WordPress.org is another) | – |
| Scrolling text (`marquee`) | Marquee | `blocks/marquee` |
| Light and dark switch | Light/Dark Toggle | `blocks/light-dark-toggle` |
| Falling snow | Interactive Holiday Snow: it has its own settings, and snows in season unless set to always | `a8cteam51/a8csp-holiday-snow` |

Use no other plugin without asking. Coloured code gets none: it keeps the theme's code style. Background music is a `core/audio` player, without autoplay, that stops when the page changes. A link to a random post is `/random/`, which WordPress 7.2 has itself.

**Say in the summary** which plugins to install, for what, and where from:

- Jetpack and Query Loop Load More are on WordPress.org. Jetpack offers none of its blocks until the site is connected to WordPress.com.
- What `serve` calls `blocks/…` is a zip from the releases of `github.com/a8cteam51/special-projects-blocks-monorepo`, and Holiday Snow one from `github.com/a8cteam51/a8csp-holiday-snow`. These do not update themselves.

## How a theme leaves a place

**Load more** is two attributes of the pagination, which WordPress ignores without the plugin. `"infiniteScroll":true` beside them makes it load by itself. It works with masonry.

```html
<!-- wp:query-pagination {"loadMore":true,"loadMoreText":"More posts", …the starter's own attributes…} -->
```

With the plugin, a button stands in place of the pagination, and takes the colours, type and padding of its attributes. Put the space around the pagination in `core-query-pagination.css` and not in its attributes, and centre the button there:

```css
.wp-block-query > .wp-block-buttons {
	justify-content: center;
}
```

`check` presses the button and takes a picture, `with-plugins/more-1200.png`.

**Any other block** goes in a pattern that asks if the block is there. The template names the pattern: `<!-- wp:pattern {"slug":"<slug>/like"} /-->`. `patterns/like.php`:

```php
<?php
/**
 * Title: Like
 * Slug: <slug>/like
 * Inserter: no
 *
 * @package <slug>
 */

?>
<?php if ( WP_Block_Type_Registry::get_instance()->is_registered( 'jetpack/like' ) ) : ?>
<!-- wp:jetpack/like {"showReblogButton":true} /-->
<?php endif; ?>
```

An `else` holds what core can do instead: a link to `#` for back to top, Details for a pop-up.

Some blocks save HTML that nobody should write by hand, such as Sharing Buttons and Scroll to Top. Switch its plugin on in the sample site, and let the editor write it:

```bash
<tool> block '<!-- wp:jetpack/sharing-buttons {"styleType":"icon"} --><!-- wp:jetpack/sharing-button {"service":"tumblr","label":"Tumblr"} /--><!-- /wp:jetpack/sharing-buttons -->'
```

`check` looks at the theme without the plugins and then with them, and switches them off again: the site you hand over runs without them. The sample site runs Jetpack offline, so the blocks that need its connection, such as Like and Related Posts, do not show there. Say that they were not seen.

**Modal** takes its content from a template part: `parts/about.html`, listed in `theme.json` under `templateParts` with `"area":"modal"`. The button is `<!-- wp:a8csp/modal {"modalSlug":"about","label":"About"} /-->`. Without the plugin, a Details block holds the same part: `<!-- wp:template-part {"slug":"about"} /-->`. Ask for version 0.1.7 or later in the summary: 0.1.5 opens nothing from a template and locks the page.
