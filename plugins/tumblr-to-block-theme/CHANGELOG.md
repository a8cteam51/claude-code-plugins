# Changelog

## [0.1.4] - 2026-12-17

### Fixed
- The sample avatar has the size that the theme asks for. `{PortraitURL-128}` got a picture of 256 pixels, which covered what stands beside it.
- The sample audio player is at least 250 pixels wide. In a box that fits its contents it had no width.
- `check` sees that an original has no phone layout when the page squeezes its posts into a narrow strip, not only when it runs out of the window.
- `check` no longer counts the space taken by a post that the original shows nothing of against the text below it.
- The block rules name `has-link-color`, which a block with its own link colour needs.

## [0.1.3] - 2026-12-17

### Fixed
- `prepare`, `measure` and `try` end when their work is done. A leftover timer held them open for up to 30 seconds more.

## [0.1.2] - 2026-12-17

### Added
- `add page-count`: "Page 1 of 2" in place of the page numbers.
- CSS for quotation marks around the lines of a chat, and for photosets that show each photo at its own width.
- How to lay out photos that are wider than the column of text.
- The skill asks for Opus 5.5 at medium effort. Claude Code applies the model when you type the skill's name; otherwise the session keeps its own.

### Fixed
- `tags.md` lists the tags inside Tumblr's translated strings, such as `{lang:Page CurrentPage of TotalPages}`.
- The render of the original loads fonts, stylesheets and pictures whose address starts with `//`. Their fonts were missing from it, so `check` compared with the wrong type.
- The render gives a caption to photos, photosets, audio and video alone, as Tumblr does. Some themes showed text posts twice.
- `check` leaves out the text of Tumblr's list of notes, and reports a page that moved sideways as one difference.

### Changed
- The starter's text wraps as the original's does, without `text-wrap-style: pretty`.

## [0.1.1] - 2026-12-17

### Added
- `check` says when a picture stops short of the window's edge and the original's runs up to it, and when the search field of `404.html` is wider than the text of the theme's pages.

### Fixed
- The sample site has a logo where the Tumblr theme draws the avatar from its CSS.
- `check` loads every picture before it measures. A photoset far down the page was measured with one photo of three.

### Changed
- The search field of the starter's `404.html` has no button, so it looks like the one in the header.

## [0.1.0] - 2026-12-16

### Added
- Initial release.
- `tumblr-to-block-theme` skill: one Tumblr theme HTML file in, one block theme out, in a single pass with one round of fixes.
- `scripts/tumblr.mjs`: `prepare` renders the Tumblr theme with sample posts of every type, running its own scripts, downloads its fonts, pictures and scripts, and copies the starter theme with the colours, fonts, sizes and post box it measured already written in, `add` puts a behaviour or a block style into the theme, `sidebar` sets every template up with a sidebar, at the side of the page or the window, at its top, middle or bottom, `serve` runs the block theme in WordPress Playground with the same posts, `measure` prints what the CSS of the original or the theme computes to, `check` compares the two, names what the theme is missing, ends with what a person would notice in pixels and the largest first (text, players, pictures and the search field), fails a theme that hides what a post says, and validates the blocks, `try` clicks, types, hovers, drags, scrolls and presses keys on the built theme, and `crop` cuts a piece out of a sprite. Downloads and the start of WordPress are tried again when the connection drops.
- `prepare` also writes `tags.md`, the tag map cut to the tags the theme uses, and gives its dates as PHP formats.
- A small starter theme, after the one in `a8csp-project-template`, without a build step. The look of a post is one block style that every template uses.
- `references/layouts.md`: tested markup and CSS for the layouts Tumblr themes use most, which are sidebars, bands, grids, tiles, masonry and details beside the post.
- `references/plugins.md`: which plugin to recommend for likes, share buttons, forms, load more, slideshows, pop-ups and the like, Jetpack first. The theme leaves a place for each and works without it. `prepare` finds which ones the theme has a use for, `serve` installs them switched off, and `check` looks at the theme without them and with them in one run. `block` prints a block's markup as the editor saves it.
- Three small scripts behind block styles: masonry, photosets cropped to the shortest photo of a row, and J/K keys. `references/scripts.md` says how to port the rest.
- The block rules of `html-to-block-theme` that matter most here, and a map of every tag and block that Automattic's Tumblr Theme Garden knows to WordPress 7.2 blocks.
