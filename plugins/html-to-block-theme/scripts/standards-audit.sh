#!/usr/bin/env bash
#
# standards-audit.sh — enforce the machine-checkable standards for a generated
# block theme:
#   1. Block markup (templates/, parts/, patterns/) contains ONLY <!-- wp ... -->
#      comments. Any other HTML comment is a violation.
#   2. Custom CSS is minimal — report the footprint so it can be reviewed.
#   3. Block CSS is one file per block type, each enqueued via wp_enqueue_block_style().
#      Standalone layout: assets/css/blocks/<block>.css, enqueued from functions.php.
#      Template layout (a8csp-project-template theme): assets/sass/blocks/<block>.scss,
#      built to assets/css/blocks/<block>.css and enqueued from functions.php or
#      includes/*.php. A theme built before that layout keeps the template's own
#      assets/css/src/blocks/ built to assets/css/build/blocks/, which is still accepted.
#      Stray, unbuilt, or unenqueued block stylesheets are violations.
#   4. No templates/front-page.html — the homepage must be a WordPress page set as
#      the static front page via Reading settings, not a template.
#   5. No blocks in the theme — no block.json anywhere under the theme. Blocks come from
#      the A8C Special Projects blocks monorepo, or (template mode, approved exclusions
#      only) the features mu-plugin.
#   6. No preset slug that collides with a class core uses as a flag: a palette entry named
#      text, link or border, or a font size named custom, restyles every block carrying
#      has-text-color, has-link-color, has-border-color or has-custom-font-size.
#   7. No colour function (rgb(), rgba(), hsl(), …) in a block's element, state or viewport
#      styles. WordPress compiles those on the server and drops such a declaration.
#   8. No fraction of a pixel: a value written in px is a whole number, in theme.json, in
#      block markup and in the theme's stylesheet sources. A breakpoint is the last whole
#      pixel of its range, and a finer value uses a relative unit.
#   9. Every core/post-content block in a template or part has a constrained layout, so a
#      block is as wide as the content column unless it is aligned wide or full, in the
#      editor as on the page.
#  10. Every core/group block has a name (metadata.name), in templates, parts, patterns and
#      page content, so that a person can read the tree in the markup and in the List View.
#  11. No setting written as a class. A has-* class in a block's className, a font family or
#      font size class with no fontFamily or fontSize attribute behind it, and a className
#      that the theme's own stylesheets select: each shows in the editor as an Additional
#      CSS class and in no control. A class hook is a registered block style (is-style-*).
#  12. Every file under parts/ is declared in theme.json templateParts with its area. Without
#      the area a header or footer part renders as a <div>, not as a landmark.
#  13. Standalone layout: no comment in style.css or a block stylesheet after the file's
#      header comment.
#  14. No block with CSS of its own (style.css in its attributes, the editor's Additional
#      CSS). WordPress strips it when the content is saved by a user without edit_css, and
#      on an import that forces filtered HTML (force_filtered_html_on_import: multisite,
#      and hosts that set it).
#  15. The root stylesheet holds no block CSS: no rule of style.css selects a block
#      (.wp-block-<name>, .is-style-<slug>), whatever it is scoped to. Such a rule goes in
#      that block's stylesheet, which the editor loads as well. The site wrapper placing its
#      own parts (.wp-site-blocks > header.wp-block-template-part + *) is not block CSS.
#      Template layout: style-editor.css is read too, where a rule may select a block only
#      if it matches the editor's own markup (.is-root-container, .editor-styles-wrapper),
#      and no rule of style.css matches only that markup.
#   It also lists what a person has to decide, as REVIEW lines. They never fail the audit,
#   and each kind has a counter in the last line:
#     image_review            image blocks in templates and parts that point at a theme file
#                             and reserve no space (no width and height, no aspectRatio)
#     id_review               in templates, parts and patterns: a block with a numeric ref
#                             (a ref of 0 names nothing, and is not listed), and a query
#                             block or a product collection that names a term, a post or an
#                             author by id
#     link_review             links with no target: href="#" and href="" in either kind of
#                             quotes, and "url":"#", but not a block whose url is bound,
#                             which stores "#" in its place
#     url_review              absolute addresses into wp-content/themes/, with a scheme or
#                             without one (//host/…), and http:// addresses under
#                             wp-content/ on a host that is not a local one
#     nav_review              a navigation block with no ref: in a template or a part, one
#                             that names no menu by slug (menuSlug), one that names one while
#                             no PHP file of the theme reads menuSlug, and one that names one
#                             and holds links of its own; in a pattern or page content, one
#                             that names a menu by slug, one with no links of its own, and
#                             one whose links are written inline
#     unfiltered_html_review  a core/html block that holds an iframe or a form, and any block
#                             that saves inline svg
#     stack_wrap_review       vertical flex groups that name no flexWrap, on one line for
#                             the theme and one for the page content
#     lock_review             templateLock all or contentOnly on a core type that gives its
#                             inner blocks a template of its own
#     value_review            a colour, font size, padding, margin or block gap on a block that
#                             is neither a preset nor zero, one line for each distinct value
#                             with the blocks that carry it; a padding, margin or gap in em is
#                             relative to the text and is not listed
#     filter_review           a filter on a block's output in the theme's PHP (render_block,
#                             render_block_<block>, render_block_data, render_block_context,
#                             pre_render_block), but not the two of the plugin's menu file
#     text_review             what a visitor reads that is plain markup in templates/*.html and
#                             parts/*.html: text, and a label, placeholder or button text in a
#                             block's attributes. No translation reaches it
#     header_review           a field the theme header in style.css lacks: Theme Name, Version,
#                             Text Domain, Requires at least, Tested up to, Requires PHP
#     saved_review            a core block whose attributes ask for a typography preset, a
#                             text shadow or a minimum size that its saved HTML does not hold
#   A theme.json that is missing or does not parse is a failure of its own: checks 6 and 8
#   cannot read it, and WordPress ignores it.
#
# Usage: standards-audit.sh --theme-dir <dir> [--layout auto|standalone|template]
#                           [--content-dir <dir>]
# --content-dir adds a directory of page-content markup files (*.html) to checks 1, 7, 8, 10,
# 11 and 14 and to the review lists, since page content lives in the database and not in the
# theme.
# Exits non-zero if stray comments, block-CSS organization violations, a front-page.html
# template, a block inside the theme, a reserved preset slug, a dropped colour, a fraction
# of a pixel, post content without a constrained layout, a group without a name, a setting
# written as a class, an undeclared template part, a stylesheet comment, a block with CSS of
# its own, block CSS in the root stylesheet or an unreadable theme.json are found.
#
# Last line: H2BT_AUDIT_OK ... or H2BT_AUDIT_FAIL ..., on every exit path but a usage error.
#
set -euo pipefail

usage() {
	cat <<'EOF'
Usage: standards-audit.sh --theme-dir <dir> [--layout auto|standalone|template]
                          [--content-dir <dir>]

Scans <dir>/templates, <dir>/parts, <dir>/patterns for HTML comments that are not
Gutenberg block delimiters, measures the custom-CSS footprint, checks that block CSS is
one file per block type enqueued via wp_enqueue_block_style(), checks that the theme
ships no templates/front-page.html and no block.json, that no preset slug in theme.json
collides with a core flag class, that no element, state or viewport style holds a
colour function WordPress drops, that no value is a fraction of a pixel, that every
template gives post content a constrained layout, that every group block has a name, that
no setting is written as a class, that every template part is declared in theme.json, that
no block carries CSS of its own (style.css), that the root stylesheet holds no block CSS,
and (standalone layout) that no stylesheet carries a comment after its file header.
Prints a report. Exits 1 on any violation, 0 otherwise. REVIEW lines are for a person to
decide and never fail it: database ids in theme files, links with no target, absolute theme
addresses, a navigation that names no menu, markup a save can strip,
vertical flex groups that wrap, a lock that empties a block in the editor, values on
blocks that are no preset, filters on a block's output, template text no translation
reaches, and a theme header field that is missing.

--layout auto (default) picks "template" when the theme has assets/sass/style.scss,
includes/, and .phpcs.xml (an a8csp-project-template theme), else "standalone".

--content-dir names a directory of page-content markup files (*.html), such as
<site-path>/.h2bt/pages. They get the comment, colour-function, whole-pixel, group-name,
class and block-CSS checks too, and the review lists.
EOF
}

# A flag that takes a value must be followed by one.
need_value() { [[ $# -ge 2 ]] || { echo "$1 needs a value" >&2; exit 2; }; }

# A run that cannot audit ends with the sentinel too, so that its last line is never read as a pass.
cannot_audit() { # cannot_audit <reason, no spaces> <message>
	echo "$2" >&2
	echo "H2BT_AUDIT_FAIL reason=$1"
	exit 1
}

theme_dir=""
layout="auto"
content_dir=""
while [[ $# -gt 0 ]]; do
	case "$1" in
		--theme-dir) need_value "$@"; theme_dir="$2"; shift 2 ;;
		--layout) need_value "$@"; layout="$2"; shift 2 ;;
		--content-dir) need_value "$@"; content_dir="$2"; shift 2 ;;
		-h|--help) usage; exit 0 ;;
		*) echo "Unknown argument: $1" >&2; usage >&2; exit 2 ;;
	esac
done

[[ -n "$theme_dir" ]] || { echo "--theme-dir is required" >&2; exit 2; }
# Paths are reported, and matched, relative to the theme: a trailing slash would defeat both.
while [[ "$theme_dir" == */ && "$theme_dir" != "/" ]]; do theme_dir="${theme_dir%/}"; done
[[ -d "$theme_dir" ]] || cannot_audit theme-dir-not-found "Theme directory not found: $theme_dir"
[[ -z "$content_dir" || -d "$content_dir" ]] || cannot_audit content-dir-not-found "Content directory not found: $content_dir"
# Every check below passes on a directory that holds nothing to check, so make sure this is a theme.
[[ -f "$theme_dir/theme.json" || -f "$theme_dir/style.css" ]] || cannot_audit not-a-theme "Not a theme directory (no theme.json and no style.css): $theme_dir"
if [[ "$layout" == "auto" ]]; then
	if [[ -f "$theme_dir/assets/sass/style.scss" && -d "$theme_dir/includes" && -f "$theme_dir/.phpcs.xml" ]]; then
		layout="template"
	else
		layout="standalone"
	fi
fi
[[ "$layout" == "standalone" || "$layout" == "template" ]] || { echo "--layout must be auto, standalone, or template" >&2; exit 2; }
echo "Layout: $layout"
echo

echo "== Comment audit (block markup) =="
command -v perl >/dev/null 2>&1 || cannot_audit no-perl "perl is required for the comment audit"
violations=0
while IFS= read -r -d '' file; do
	# Strip wp block delimiters first, then flag any HTML comment that remains —
	# this catches stray comments that share a line with a wp delimiter. A delimiter whose
	# attributes wrap over several lines is one delimiter: the file is read whole, and each
	# delimiter is replaced by the line breaks it held so that line numbers stay true.
	matches="$(perl -0777 -ne 's{<!--\s*/?wp:.*?-->}{ my $kept = $&; $kept =~ tr/\n//cd; $kept }gse; my $number = 0; for my $line ( split /\n/, $_, -1 ) { $number++; print "$number\n" if $line =~ /<!--/; }' "$file" || true)"
	if [[ -n "$matches" ]]; then
		while IFS= read -r lineno; do
			[[ -z "$lineno" ]] && continue
			echo "  STRAY COMMENT  ${file#$theme_dir/}:${lineno}"
			violations=$((violations + 1))
		done <<<"$matches"
	fi
done < <(find "$theme_dir/templates" "$theme_dir/parts" "$theme_dir/patterns" ${content_dir:+"$content_dir"} \
	-type f \( -name '*.html' -o -name '*.php' \) -print0 2>/dev/null)

if [[ "$violations" -eq 0 ]]; then
	echo "  OK — no stray comments in block markup"
fi

echo
echo "== Custom CSS footprint =="
# Lines of CSS a reviewer reads: comments (/* */, and // in SCSS) and blank lines excluded, so
# the theme-header comment in style.css does not count.
css_lines() {
	perl -0777 -ne 's{/\*.*?\*/}{}gs; s{^\s*//.*$}{}mg; print scalar( grep { /\S/ } split /\n/ ), "\n";' "$1"
}
total=0
found_css=0
if [[ "$layout" == "template" ]]; then
	footprint_find=( "$theme_dir/assets/sass" -type f \( -name '*.scss' -o -name '*.css' \) )
	if [[ -d "$theme_dir/assets/css/src" ]]; then
		footprint_find=( "$theme_dir/assets/sass" "$theme_dir/assets/css/src" -type f \( -name '*.scss' -o -name '*.css' \) )
	fi
else
	footprint_find=( "$theme_dir" -type f -name '*.css' )
fi
while IFS= read -r -d '' css; do
	found_css=1
	count="$(css_lines "$css")"
	total=$((total + count))
	echo "  ${css#$theme_dir/}: ${count} CSS lines"
done < <(find "${footprint_find[@]}" -print0 2>/dev/null | sort -z)

if [[ "$found_css" -eq 0 ]]; then
	echo "  (no stylesheet sources found)"
fi
echo "  TOTAL custom CSS lines: ${total}"
if [[ "$layout" == "template" ]]; then
	echo "  NOTE: counts the Sass/SCSS sources (built CSS is generated from them); lower is better."
else
	echo "  NOTE: comments and blank lines excluded; lower is better. Review each rule against the report."
fi

echo
echo "== Block CSS organization =="
css_org=0
functions_php="$theme_dir/functions.php"

if [[ "$layout" == "template" ]]; then
	# Sources under assets/sass/blocks/, built into assets/css/blocks/, enqueued from functions.php
	# or includes/*.php (the template loads every includes/*.php file). A theme that still has the
	# template's own assets/css/src/blocks/ and no assets/sass/blocks/ is read in that layout.
	block_src="assets/sass/blocks"
	block_build="assets/css/blocks"
	if [[ ! -d "$theme_dir/$block_src" && -d "$theme_dir/assets/css/src/blocks" ]]; then
		block_src="assets/css/src/blocks"
		block_build="assets/css/build/blocks"
	fi
	echo "  Block stylesheets: $block_src/<block>.scss, built to $block_build/<block>.css"
	php_sources=( "$functions_php" )
	while IFS= read -r -d '' inc; do php_sources+=( "$inc" ); done < <(find "$theme_dir/includes" -maxdepth 1 -type f -name '*.php' -print0 2>/dev/null)
	if [[ -d "$theme_dir/$block_src" ]] && ! grep -qs "wp_enqueue_block_style" "${php_sources[@]}"; then
		echo "  MISSING     no theme PHP file calls wp_enqueue_block_style()"
		css_org=$((css_org + 1))
	fi
	while IFS= read -r -d '' src; do
		base="$(basename "$src" .scss)"
		built="$theme_dir/$block_build/$base.css"
		if [[ ! -f "$built" ]]; then
			echo "  UNBUILT     ${src#$theme_dir/} — no $block_build/$base.css (run the build)"
			css_org=$((css_org + 1))
		elif grep -qsF "$block_build/$base.css" "${php_sources[@]}"; then
			echo "  OK          ${src#$theme_dir/} -> $block_build/$base.css (enqueued)"
		else
			echo "  UNENQUEUED  ${src#$theme_dir/} — $base.css is not referenced in functions.php or includes/*.php"
			css_org=$((css_org + 1))
		fi
	done < <(find "$theme_dir/$block_src" -type f -name '*.scss' -print0 2>/dev/null | sort -z)

	while IFS= read -r -d '' css; do
		rel="${css#$theme_dir/}"
		case "$rel" in
			style.css|style-rtl.css|style-editor.css) ;;
			"$block_src"/*.scss) ;;
			assets/sass/*.scss|assets/sass/*/*.scss) ;;
			"$block_build"/*.css)
				[[ -f "$theme_dir/$block_src/$(basename "$css" .css).scss" ]] || {
					echo "  ORPHAN      ${rel} — built block CSS with no $block_src/ source"
					css_org=$((css_org + 1))
				}
				;;
			assets/css/src/*.scss|assets/css/build/*.css|assets/css/*.css)
				echo "  PER-PURPOSE ${rel} — not block CSS; allowed, list it in the report with what enqueues it"
				;;
			*)
				echo "  STRAY       ${rel} — block CSS goes in $block_src/<block>.scss; root styles in assets/sass/"
				css_org=$((css_org + 1))
				;;
		esac
	done < <(find "$theme_dir" -path "$theme_dir/node_modules" -prune -o -type f \( -name '*.css' -o -name '*.scss' \) -print0 2>/dev/null)

	if [[ "$css_org" -eq 0 ]]; then
		echo "  OK — block CSS is one Sass source per block type, built and enqueued via wp_enqueue_block_style()"
	fi
else
	blocks_css_dir="$theme_dir/assets/css/blocks"

	# 1. Every per-block stylesheet must be enqueued via wp_enqueue_block_style() in functions.php.
	if [[ -d "$blocks_css_dir" && -n "$(find "$blocks_css_dir" -type f -name '*.css' -print 2>/dev/null | head -1)" ]]; then
		if [[ ! -f "$functions_php" ]]; then
			echo "  MISSING     functions.php — block CSS files exist but cannot be enqueued"
			css_org=$((css_org + 1))
		elif ! grep -q "wp_enqueue_block_style" "$functions_php"; then
			echo "  MISSING     functions.php never calls wp_enqueue_block_style()"
			css_org=$((css_org + 1))
		fi
		while IFS= read -r -d '' bcss; do
			base="$(basename "$bcss")"
			if [[ -f "$functions_php" ]] && grep -qF "$base" "$functions_php"; then
				echo "  OK          ${bcss#$theme_dir/} (enqueued)"
			else
				echo "  UNENQUEUED  ${bcss#$theme_dir/} — not referenced in functions.php"
				css_org=$((css_org + 1))
			fi
		done < <(find "$blocks_css_dir" -type f -name '*.css' -print0 2>/dev/null)
	fi

	# 2. Block CSS must be one file per block type under assets/css/blocks/. Flag strays.
	#    Allowed elsewhere: only the theme-header style.css. Themes contain no blocks, so no
	#    block-bundled CSS either (see the theme blocks check).
	while IFS= read -r -d '' css; do
		rel="${css#$theme_dir/}"
		case "$rel" in
			style.css) ;;
			assets/css/blocks/*.css) ;;
			*)
				echo "  STRAY       ${rel} — block CSS must be one file per block type under assets/css/blocks/"
				css_org=$((css_org + 1))
				;;
		esac
	done < <(find "$theme_dir" -type f -name '*.css' -print0 2>/dev/null)

	if [[ "$css_org" -eq 0 ]]; then
		echo "  OK — block CSS is one file per block type, each enqueued via wp_enqueue_block_style()"
	fi
fi

echo
echo "== Front-page template check =="
front_page=0
if [[ -f "$theme_dir/templates/front-page.html" ]]; then
	echo "  FORBIDDEN   templates/front-page.html — set a page as the front page via Reading settings instead"
	front_page=1
else
	echo "  OK — no templates/front-page.html"
fi

echo
echo "== Theme blocks check =="
theme_blocks=0
while IFS= read -r -d '' block_json; do
	echo "  FORBIDDEN   ${block_json#$theme_dir/} — blocks never live in a theme; reuse or build them in the blocks monorepo"
	theme_blocks=$((theme_blocks + 1))
done < <(find "$theme_dir" -name node_modules -prune -o -name block.json -type f -print0)
if [[ "$theme_blocks" -eq 0 ]]; then
	echo "  OK — no block.json in the theme"
fi

echo
echo "== Preset slugs, block attributes and pixel values =="
command -v python3 >/dev/null 2>&1 || cannot_audit no-python3 "python3 is required for the theme.json and block attribute checks"
# The report goes through a file: bash 3.2 misparses a here-document inside $( ).
attr_report="$(mktemp "${TMPDIR:-/tmp}/h2bt-audit.XXXXXX")"
python3 - "$theme_dir" "$content_dir" "$layout" >"$attr_report" <<'PY' || { rm -f "$attr_report"; cannot_audit attribute-checks-crashed "The theme.json and block attribute checks failed to run."; }
import bisect
import json
import os
import re
import sys

theme_dir, content_dir, layout = sys.argv[1], sys.argv[2], sys.argv[3]
reserved = dropped = review = subpixel = unconstrained = invalid = unnamed = 0
class_hooks = undeclared = css_comments = block_css = root_css = 0
id_review = link_review = url_review = nav_review = unfiltered_review = stack_review = lock_review = 0
value_review = filter_review = text_review = header_review = 0
saved_review = 0
# So that a page of forty groups does not bury the rest of the report.
UNNAMED_SHOWN = 8
COMMENTS_SHOWN = 8
STACK_FILES_SHOWN = 8
VALUES_SHOWN = 12
TEXT_FILES_SHOWN = 6

# A value written in pixels is a whole number of pixels: 767.98px, 0.5px and -.75px are not.
# 1.0px is: its fraction is nothing.
SUBPIXEL = re.compile(r'(?<![\w.])-?\d*\.\d+px\b')
POST_CONTENT = re.compile(r'<!--\s+wp:(?:core/)?post-content(?:\s+(\{.*?\}))?\s+/?-->', re.S)

# What a pixel rule does not speak about: a comment, the geometry of a drawing, an embedded file.
CSS_COMMENT = re.compile(r'/\*.*?\*/', re.S)
SCSS_LINE_COMMENT = re.compile(r'(?<![:\w"\'(])//[^\n]*')
INLINE_SVG = re.compile(r'<svg\b.*?</svg>', re.S | re.I)
DATA_URI = re.compile(r'url\(\s*["\']?data:.*?\)', re.S | re.I)

# A class a stylesheet selects, the class attributes of a block's own HTML, and the two
# typography preset classes, whose attribute has the same name on every block.
CLASS_SELECTOR = re.compile(r'\.(-?[_a-zA-Z][\w-]*)')
CLASS_ATTRIBUTE = re.compile(r'\bclass="([^"]*)"')
NEXT_DELIMITER = re.compile(r'<!--\s+/?wp:')
TYPOGRAPHY_CLASS = re.compile(r'^has-(.+)-(font-family|font-size|text-shadow)$')
TYPOGRAPHY_ATTRIBUTE = {'font-family': 'fontFamily', 'font-size': 'fontSize', 'text-shadow': 'textShadow'}
# What a block that saves its own HTML must hold there, since WordPress adds neither when it prints one.
SAVED_STYLE = (('typography', 'textShadow', 'text-shadow'), ('dimensions', 'minWidth', 'min-width'), ('dimensions', 'minHeight', 'min-height'))
# Core blocks whose typography or dimensions WordPress prints itself (block.json, __experimentalSkipSerialization, WordPress 7.2).
SERVER_PRINTED = ('search', 'video', 'post-navigation-link', 'icon')
# Closing delimiters too: they say which block a piece of HTML belongs to, and whether a block holds others.
ANY_DELIMITER = re.compile(r'<!--\s+(/)?wp:([a-z][a-z0-9-]*(?:/[a-z][a-z0-9-]*)?)(?:\s+(\{.*?\}))?\s+(/)?-->', re.S)
NO_TARGET_HREF = re.compile(r'href=(["\'])#?\1')
NO_TARGET_URL = re.compile(r'"url":\s*"#"')
# The scheme may be missing: //host/wp-content/… names a host as well.
CONTENT_ADDRESS = re.compile(r'(?<![\w:/\\])(?:(https?):)?(?:\\?/){2}([^\s"\'<>()/\\]+)[^\s"\'<>()]*?\\?/wp-content\\?/(themes\\?/)?', re.I)
# An address is one run of these characters, fifteen at the least, and ends where such a run last ends as an address does.
UNBROKEN = re.compile(r'[^\s"\'<>()]{15,}')
ADDRESS_END = re.compile(r'(?=(\\?/wp-content\\?/(?:themes\\?/)?))', re.I)
# A local site is http by nature: its own addresses say nothing about another environment.
LOCAL_HOST = re.compile(r'^(?:localhost|127\.0\.0\.1|\[::1\]|[a-z0-9.-]+\.(?:localhost|local|test))(?::\d+)?$', re.I)
UNFILTERED = re.compile(r'<(iframe|form)\b', re.I)
SAVED_SVG = re.compile(r'<svg\b', re.I)
# Core types that take a templateLock and declare a template of their own (seen in WordPress 7.2's editor); a plugin's types cannot be known here.
TEMPLATED = ('accordion-panel',)
# The product collection's two keys were read in WooCommerce 11.2.1 (ProductCollection\QueryBuilder).
QUERY_BLOCKS = ('query', 'woocommerce/product-collection')
QUERY_ID_KEYS = ('taxQuery', 'include', 'exclude', 'parents', 'author', 'woocommerceHandPickedProducts', 'woocommerceAttributes')
# Classes that are not the theme's hooks even when its stylesheet selects them: a registered
# style, what core itself writes into className (an embed's aspect ratio), core's hidden text.
CORE_CLASS = ('is-style-', 'wp-', 'screen-reader-text')
# The values a preset exists for, wherever they sit in a block's style: at its root, under an
# element, a state or a viewport.
VALUE_PATH = re.compile(r'(?:^|\.)(?:(color)\.(?:text|background)|typography\.(fontSize)|spacing\.(padding|margin|blockGap)(?:\.\w+)?)$')
VALUE_KIND = {'color': 'colour', 'fontSize': 'font size', 'padding': 'padding', 'margin': 'margin', 'blockGap': 'block gap'}
# A preset, a custom property of theme.json, or one core computes (the root padding).
TOKEN = re.compile(r'var:preset\||var\(\s*--wp--')
ZERO = re.compile(r'^-?0(?:\.0+)?[a-z%]*$', re.I)
# A keyword that names no value of its own. A named colour (white) is a fixed colour.
KEYWORD = re.compile(r'^(?:inherit|initial|unset|revert|revert-layer|currentcolor|transparent|auto|none)$', re.I)
TEXT_RELATIVE = re.compile(r'^-?(?:\d+\.?\d*|\.\d+)em$', re.I)
# One pixel is a hairline, pulled over a border or left beside one: no scale holds it.
HAIRLINE = re.compile(r'^-?1px$', re.I)
# What a block's attributes say to a visitor: a search field's label, placeholder and button, a link's label.
TEXT_ATTRIBUTES = ('label', 'placeholder', 'buttonText', 'ariaLabel')
UNREAD_HTML = re.compile(r'<(script|style)\b.*?</\1>', re.S | re.I)
# Markup inside a sentence does not make it two.
INLINE_TAG = re.compile(r'</?(?:a|abbr|b|bdo|cite|code|em|i|kbd|mark|q|s|small|span|strong|sub|sup|time|u)\b[^>]*>', re.I)
HTML_TAG = re.compile(r'<[^>]*>')
WORD = re.compile(r'[^\W\d_]{2}')
BLOCK_FILTER = re.compile(r'add_filter\(\s*([\'"])(pre_render_block|render_block(?:_data|_context)?|render_block_[^\'"]+)\1')
HEADER_FIELDS = ('Theme Name', 'Version', 'Text Domain', 'Requires at least', 'Tested up to', 'Requires PHP')


def blanked(pattern, text):
    """Blank out what a pattern matches, keeping its line breaks so that line numbers stay true."""
    return pattern.sub(lambda match: re.sub(r'[^\n]', ' ', match.group(0)), text)


def lines_shown(lines):
    return ', '.join(str(number) for number in lines[:6]) + (', …' if len(lines) > 6 else '')


def counted(number, noun):
    return '%d %s%s' % (number, noun, '' if number == 1 else ('es' if noun.endswith('s') else 's'))


def line_breaks(text):
    return [match.start() for match in re.finditer('\n', text)]


def line_of(breaks, position):
    """The line of an offset, from the offsets of the text's line breaks: counting the breaks anew for every match is quadratic."""
    return bisect.bisect_left(breaks, position) + 1


def content_addresses(text):
    """What CONTENT_ADDRESS finds in a text. Left to itself it reads a long run that holds no address again from each // in the run."""
    for run in UNBROKEN.finditer(text):
        ends = [match.end(1) for match in ADDRESS_END.finditer(text, run.start(), run.end())]
        if ends:
            yield from CONTENT_ADDRESS.finditer(text, run.start(), max(ends))


def ids_in(node):
    """The database ids in a query attribute: numbers, and strings of digits such as "3" or "3,7"."""
    if isinstance(node, bool):
        return []
    if isinstance(node, int):
        return [node]
    if isinstance(node, str):
        found = []
        for part in node.split(',') if re.fullmatch(r'\s*\d+(\s*,\s*\d+)*\s*', node) else []:
            # \s takes a control character that int() refuses, and Python 3.11 refuses more than 4300 digits.
            if len(part.strip()) <= 4300:
                try:
                    found.append(int(part))
                except ValueError:
                    pass
        return found
    if isinstance(node, dict):
        node = list(node.values())
    return [found for value in node for found in ids_in(value)] if isinstance(node, list) else []


def style_values(node, path):
    """Yield (path, value) for each string or number in a block's style, but not its own CSS."""
    if isinstance(node, dict):
        for key, value in node.items():
            if key != 'css':
                yield from style_values(value, path + [key])
    elif isinstance(node, (str, int, float)) and not isinstance(node, bool):
        yield '.'.join(path), str(node).strip()


def read_text(html):
    """How many pieces of text a visitor reads in a piece of a block's HTML."""
    return sum(1 for piece in HTML_TAG.sub('\n', INLINE_TAG.sub('', UNREAD_HTML.sub('', html))).split('\n') if WORD.search(piece))


def block_tree(text, breaks):
    """Every block of a file, with the pieces of HTML that are its own, each with its offset, and the number of blocks inside it. Then the pieces outside any block."""
    blocks, stack, outside, last = [], [], [], 0
    for match in ANY_DELIMITER.finditer(text):
        (stack[-1]['html'] if stack else outside).append((last, text[last:match.start()]))
        last = match.end()
        closing, name, raw, void = match.groups()
        name = name[5:] if name.startswith('core/') else name
        if closing:
            for depth in range(len(stack) - 1, -1, -1):
                if stack[depth]['name'] == name:
                    del stack[depth:]
                    break
            continue
        try:
            attrs = json.loads(raw) if raw else {}
        except ValueError:
            attrs = {}
        block = {'name': name, 'attrs': attrs if isinstance(attrs, dict) else {}, 'raw': raw or '', 'line': line_of(breaks, match.start()), 'html': [], 'inner': 0}
        if stack:
            stack[-1]['inner'] += 1
        blocks.append(block)
        if not void:
            stack.append(block)
    (stack[-1]['html'] if stack else outside).append((last, text[last:]))
    return blocks, outside


def report_subpixel(label, text):
    """Print each fraction of a pixel in a file, with the lines it is on, and return how many."""
    text = blanked(DATA_URI, text)
    if label.endswith(('.css', '.scss')):
        text = blanked(CSS_COMMENT, text)
        if label.endswith('.scss'):
            text = blanked(SCSS_LINE_COMMENT, text)
    elif label.endswith(('.html', '.php')):
        text = blanked(INLINE_SVG, text)
    found = {}
    for number, line in enumerate(text.split('\n'), 1):
        for value in SUBPIXEL.findall(line):
            if float(value[:-2]) == int(float(value[:-2])):
                continue
            found.setdefault(value, []).append(number)
    for value, lines in sorted(found.items()):
        shown = ', '.join(str(number) for number in lines[:6]) + (', …' if len(lines) > 6 else '')
        print('  SUBPIXEL    %s: %s (line %s) — write a whole number of pixels, or a relative unit' % (label, value, shown))
    return sum(len(lines) for lines in found.values())

# A preset's class is .has-<slug>-color (or -font-size), printed with !important. These slugs
# produce the class core itself adds as a flag to any block with a text colour, a link colour,
# a border colour or a custom font size, so the preset would restyle every such block.
RESERVED = (
    (('settings', 'color', 'palette'), {'text': 'has-text-color', 'link': 'has-link-color', 'border': 'has-border-color'}),
    (('settings', 'typography', 'fontSizes'), {'custom': 'has-custom-font-size'}),
)

try:
    with open(os.path.join(theme_dir, 'theme.json'), encoding='utf-8') as handle:
        theme_json = json.load(handle)
except (OSError, ValueError) as error:
    theme_json = None
    invalid = 1
    print('  INVALID     theme.json could not be read (%s) — WordPress ignores a theme.json that does not parse, and the preset slugs and its pixel values were not checked' % error)

if theme_json is not None:
    for path, slugs in RESERVED:
        node = theme_json
        for key in path:
            node = node.get(key, {}) if isinstance(node, dict) else {}
        for preset in node if isinstance(node, list) else []:
            slug = preset.get('slug') if isinstance(preset, dict) else None
            if slug in slugs:
                print('  RESERVED    theme.json %s slug "%s" — its class .%s is a flag core adds to blocks; name the preset by role'
                      % ('.'.join(path), slug, slugs[slug]))
                reserved += 1
    if reserved == 0:
        print('  OK — no preset slug collides with a core flag class')
    with open(os.path.join(theme_dir, 'theme.json'), encoding='utf-8') as handle:
        subpixel += report_subpixel('theme.json', handle.read())

    # WordPress takes a part's area from theme.json, by the part's slug, and its tag from the area.
    listed = theme_json.get('templateParts')
    declared = {part.get('name') for part in (listed if isinstance(listed, list) else [])
                if isinstance(part, dict) and isinstance(part.get('area'), str)}
    parts_dir = os.path.join(theme_dir, 'parts')
    for root, _, names in os.walk(parts_dir):
        for name in sorted(names):
            if not name.endswith('.html'):
                continue
            slug = os.path.relpath(os.path.join(root, name), parts_dir)[:-5].replace(os.sep, '/')
            if slug not in declared:
                print('  UNDECLARED  parts/%s.html is not in theme.json templateParts — without its area a header or footer part renders as a <div>; add {"name":"%s","title":"<its name in the editor>","area":"header | footer | uncategorized"}'
                      % (slug, slug))
                undeclared += 1
    if undeclared == 0:
        print('  OK — every template part is declared in theme.json with its area')

DELIMITER = re.compile(r'<!--\s+wp:([a-z][a-z0-9-]*(?:/[a-z][a-z0-9-]*)?)(?:\s+(\{.*?\}))?\s+/?-->', re.S)
COLOR_FUNCTION = re.compile(r'\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\(', re.I)
KEPT_FUNCTION = re.compile(r'(?:\b(?:var|calc|min|max|minmax|clamp)|-gradient)\($', re.I)


def without_kept_functions(value):
    """Drop var(), calc() and the like, and gradients, with whatever they contain: WordPress keeps those."""
    out, index = [], 0
    while index < len(value):
        if value[index] == '(' and KEPT_FUNCTION.search(value[:index + 1]):
            depth, index = 1, index + 1
            while index < len(value) and depth:
                depth += {'(': 1, ')': -1}.get(value[index], 0)
                index += 1
            continue
        out.append(value[index])
        index += 1
    return ''.join(out)


def server_compiled(node, path, inside):
    """Yield string values under an element, state (:hover) or viewport (@mobile) key. A css key is custom CSS, which is not filtered this way."""
    if isinstance(node, dict):
        for key, value in node.items():
            if key == 'css':
                continue
            yield from server_compiled(value, path + [key], inside or key == 'elements' or key[:1] in (':', '@'))
    elif isinstance(node, list):
        for index, value in enumerate(node):
            yield from server_compiled(value, path + [str(index)], inside)
    elif isinstance(node, str) and inside and COLOR_FUNCTION.search(without_kept_functions(node)):
        yield '.'.join(path), node


def own_css(node, path):
    """Yield where a block carries CSS of its own: style.css, and the same key inside a state or a viewport."""
    if not isinstance(node, dict):
        return
    if isinstance(node.get('css'), str) and node['css'].strip():
        yield path + '.css'
    for key, value in node.items():
        if key[:1] in (':', '@'):
            yield from own_css(value, '%s["%s"]' % (path, key))


def unsaved(name, attrs, own_html):
    """Yield what a core block's attributes ask for and its saved HTML does not hold."""
    if '/' in name or name in SERVER_PRINTED or '<' not in own_html:
        return
    saved = [re.sub(r'[^a-z0-9]', '', token.lower()) for classes in CLASS_ATTRIBUTE.findall(own_html) for token in classes.split()]
    for css, attribute in TYPOGRAPHY_ATTRIBUTE.items():
        slug = attrs.get(attribute)
        if isinstance(slug, str) and slug and re.sub(r'[^a-z0-9]', '', ('has-%s-%s' % (slug, css)).lower()) not in saved:
            yield attribute, 'has-%s-%s class' % (slug, css)
    style = attrs.get('style') if isinstance(attrs.get('style'), dict) else {}
    for group, key, css in SAVED_STYLE:
        value = style[group].get(key) if isinstance(style.get(group), dict) else None
        if isinstance(value, str) and value and not re.search(r'(?<![\w-])%s\s*:' % css, own_html):
            yield 'style.%s.%s' % (group, key), 'inline %s' % css


def markup_files():
    for folder in ('templates', 'parts', 'patterns'):
        for root, _, names in os.walk(os.path.join(theme_dir, folder)):
            for name in sorted(names):
                if name.endswith(('.html', '.php')):
                    full = os.path.join(root, name)
                    yield full, os.path.relpath(full, theme_dir), folder != 'patterns', True
    if content_dir:
        for root, _, names in os.walk(content_dir):
            for name in sorted(names):
                if name.endswith('.html'):
                    full = os.path.join(root, name)
                    yield full, full, False, False


def stylesheet_sources():
    """The stylesheets a person edits: not node_modules, not build output, not Sass's root output."""
    generated = ('style.css', 'style-rtl.css', 'style-editor.css') if layout == 'template' else ()
    for root, folders, names in os.walk(theme_dir):
        folders[:] = [folder for folder in folders if folder not in ('node_modules', 'build', 'vendor')]
        for name in sorted(names):
            if name.endswith(('.css', '.scss')) and not (root == theme_dir and name in generated):
                yield os.path.join(root, name)


styled_classes = set()
for full in stylesheet_sources():
    try:
        with open(full, encoding='utf-8', errors='replace') as handle:
            sheet = blanked(CSS_COMMENT, blanked(DATA_URI, handle.read()))
    except OSError:
        continue
    if full.endswith('.scss'):
        sheet = blanked(SCSS_LINE_COMMENT, sheet)
    styled_classes.update(CLASS_SELECTOR.findall(sheet))

stack_files = {True: [], False: []}
fixed_values = {}
text_files = []
MENU_SLUG_READ = []


def reads_menu_slug():
    """Whether a PHP file of the theme, outside its patterns, reads the menuSlug attribute."""
    if not MENU_SLUG_READ:
        found = False
        for root, folders, names in os.walk(theme_dir):
            folders[:] = [folder for folder in folders if folder not in ('node_modules', 'vendor', 'patterns')]
            for name in names:
                if not name.endswith('.php'):
                    continue
                try:
                    with open(os.path.join(root, name), encoding='utf-8', errors='replace') as handle:
                        found = found or 'menuSlug' in handle.read()
                except OSError:
                    continue
        MENU_SLUG_READ.append(found)
    return MENU_SLUG_READ[0]


for full, label, theme_file, in_theme in markup_files():
    try:
        with open(full, encoding='utf-8', errors='replace') as handle:
            text = handle.read()
    except OSError:
        continue
    subpixel += report_subpixel(label, text)
    unnamed_here = 0
    if theme_file:
        for match in POST_CONTENT.finditer(text):
            try:
                attrs = json.loads(match.group(1)) if match.group(1) else {}
            except ValueError:
                attrs = {}
            block_layout = attrs.get('layout') if isinstance(attrs, dict) else None
            # "inherit": true is the older spelling of the constrained layout.
            if not isinstance(block_layout, dict) or not (block_layout.get('type') == 'constrained' or block_layout.get('inherit') is True):
                print('  FULL WIDTH  %s:%d post-content has no constrained layout — give it "layout":{"type":"constrained"} and align the wider sections of the content'
                      % (label, text.count('\n', 0, match.start()) + 1))
                unconstrained += 1
    for match in DELIMITER.finditer(text):
        try:
            attrs = json.loads(match.group(2)) if match.group(2) else {}
        except ValueError:
            continue
        if not isinstance(attrs, dict):
            continue
        name = match.group(1)[5:] if match.group(1).startswith('core/') else match.group(1)
        line = text.count('\n', 0, match.start()) + 1
        if name == 'group':
            metadata = attrs.get('metadata')
            group_name = metadata.get('name') if isinstance(metadata, dict) else None
            if not isinstance(group_name, str) or not group_name.strip():
                unnamed += 1
                unnamed_here += 1
                if unnamed_here <= UNNAMED_SHOWN:
                    print('  UNNAMED     %s:%d group has no name — add "metadata":{"name":"<what it is>"}, such as "Hero" or "Feature card"'
                          % (label, line))
        class_name = attrs.get('className') if isinstance(attrs.get('className'), str) else ''
        for token in class_name.split():
            if token.startswith('has-'):
                print('  CLASS HOOK  %s:%d %s className "%s" — a setting written as a class shows in no editor control; set the block\'s own attribute (fontFamily, fontSize, textColor, backgroundColor, style.typography.textAlign) and drop the class'
                      % (label, line, name, token))
                class_hooks += 1
            elif not token.startswith(CORE_CLASS) and token in styled_classes:
                print('  CLASS HOOK  %s:%d %s className "%s" is a hook for the theme\'s stylesheet — use the block\'s own attribute, or register it as a block style and apply is-style-<slug>'
                      % (label, line, name, token))
                class_hooks += 1
        # The block's own HTML runs to the next delimiter. A preset class there with no attribute
        # behind it validates, and the editor then reads it as an Additional CSS class.
        following = NEXT_DELIMITER.search(text, match.end())
        own_html = text[match.end():following.start() if following else len(text)]
        for classes in CLASS_ATTRIBUTE.findall(own_html):
            for token in classes.split():
                preset = TYPOGRAPHY_CLASS.match(token)
                if not preset or token == 'has-custom-font-size' or token in class_name.split():
                    continue
                attribute = TYPOGRAPHY_ATTRIBUTE[preset.group(2)]
                if attribute not in attrs:
                    print('  CLASS HOOK  %s:%d %s has the class "%s" and no %s attribute — the editor shows it as an Additional CSS class, not in the typography control; set "%s" to the preset\'s slug'
                          % (label, line, name, token, attribute, attribute))
                    class_hooks += 1
        for where, value in server_compiled(attrs.get('style'), ['style'], False):
            print('  DROPPED     %s:%d %s %s = %s — WordPress drops a colour function here; write eight-digit hex'
                  % (label, line, name, where, value))
            dropped += 1
        # An image block with no attributes at all is the plainest image that points at a theme file.
        if theme_file and name == 'image' and 'id' not in attrs:
            if not (('width' in attrs and 'height' in attrs) or 'aspectRatio' in attrs):
                print('  REVIEW      %s:%d image points at a theme file and has no width and height, and no aspectRatio — it reserves no space while it loads'
                      % (label, line))
                review += 1
    if unnamed_here > UNNAMED_SHOWN:
        print('  UNNAMED     %s: and %d more groups without a name' % (label, unnamed_here - UNNAMED_SHOWN))
    svg_lines, svg_names, stack_lines = [], [], []
    breaks = line_breaks(text)
    blocks, outside = block_tree(text, breaks)
    no_target = [line_of(breaks, offset + match.start()) for offset, piece in outside for match in NO_TARGET_HREF.finditer(piece)]
    text_here = sum(read_text(piece) for _, piece in outside) if in_theme and theme_file and label.endswith('.html') else 0
    for block in blocks:
        name, attrs, line = block['name'], block['attrs'], block['line']
        own_html = ''.join(piece for _, piece in block['html'])
        # A block whose url is bound stores "#" where the address is printed at render. An image's url is its source, not its link.
        bindings = attrs['metadata'].get('bindings') if isinstance(attrs.get('metadata'), dict) else None
        if name == 'image' or not (isinstance(bindings, dict) and 'url' in bindings):
            no_target += [line_of(breaks, offset + match.start()) for offset, piece in block['html'] for match in NO_TARGET_HREF.finditer(piece)]
            no_target += [line for _ in NO_TARGET_URL.finditer(block['raw'])]
        style = attrs.get('style')
        for where in own_css(style, 'style'):
            print('  BLOCK CSS   %s:%d %s has CSS of its own (%s) — WordPress strips it when the content is saved by a user without edit_css, and on an import that forces filtered HTML; register a block style for it'
                  % (label, line, name, where))
            block_css += 1
        for attribute, what in unsaved(name, attrs, own_html):
            print('  REVIEW      %s:%d %s has %s, and its saved HTML has no %s — the validator passes it and the front end prints nothing for it; save the block as the editor does'
                  % (label, line, name, attribute, what))
            saved_review += 1
        ref = ids_in(attrs.get('ref'))
        if in_theme:
            named = [('ref', ref)] if any(ref) else []
            query = attrs.get('query') if name in QUERY_BLOCKS else None
            if isinstance(query, dict):
                named += [('query.' + key, ids_in(query.get(key))) for key in QUERY_ID_KEYS if ids_in(query.get(key))]
            for where, ids in named:
                print('  REVIEW      %s:%d %s names a database id (%s: %s) — ids differ per environment, and a wrong one fails without a word; write the content inline or pick by a slug, or name the post or term in the report'
                      % (label, line, name, where, ', '.join(str(found) for found in ids)))
                id_review += 1
        if name == 'navigation' and not ref:
            slug = attrs.get('menuSlug')
            by_slug = isinstance(slug, str) and bool(slug.strip())
            where = 'page content' if not in_theme else 'a pattern' if not theme_file else 'a theme file'
            if by_slug and not theme_file:
                print('  REVIEW      %s:%d navigation names its menu by slug in %s — the editor does not load that through the theme\'s menu file, and shows the newest navigation post there; a menu named by slug belongs in a template part'
                      % (label, line, where))
                nav_review += 1
            elif by_slug and not reads_menu_slug():
                print('  REVIEW      %s:%d navigation names its menu by slug and no PHP file of the theme reads menuSlug — it shows the newest navigation post of the site; add the menu file (mapping-guide.md, core/navigation notes)'
                      % (label, line))
                nav_review += 1
            elif by_slug and block['inner']:
                print('  REVIEW      %s:%d navigation names its menu by slug and holds links of its own — the navigation post\'s links are shown and these are not; leave the block empty'
                      % (label, line))
                nav_review += 1
            elif not by_slug and not block['inner']:
                print('  REVIEW      %s:%d navigation names no menu and holds no links — it shows the newest navigation post of the site, or makes one; %s'
                      % (label, line, 'name its menu by slug (menuSlug)' if theme_file else 'name that post in the report as content'))
                nav_review += 1
            elif not by_slug:
                print('  REVIEW      %s:%d navigation holds its links inline in %s — an editor\'s first change makes it a navigation post, which a navigation that names none then shows; %s'
                      % (label, line, where, 'name its menu by slug (menuSlug)' if theme_file else 'write a page\'s own menu as a list with a registered style'))
                nav_review += 1
        if name == 'html':
            held = sorted({found.lower() for found in UNFILTERED.findall(own_html)})
            if held:
                print('  REVIEW      %s:%d html holds %s — a save by a role without unfiltered_html removes it; name the block in the report, and the roles that hold the capability'
                      % (label, line, ' and '.join('an iframe' if found == 'iframe' else 'a form' for found in held)))
                unfiltered_review += 1
        if SAVED_SVG.search(own_html):
            svg_lines.append(line)
            if name not in svg_names:
                svg_names.append(name)
        block_layout = attrs.get('layout')
        if name == 'group' and isinstance(block_layout, dict) and block_layout.get('type') == 'flex' and block_layout.get('orientation') == 'vertical' and block_layout.get('flexWrap') not in ('nowrap', 'wrap'):
            stack_lines.append(line)
        for where, value in style_values(style, []):
            found = VALUE_PATH.search(where)
            if not found or not value or TOKEN.search(value) or ZERO.match(value) or KEYWORD.match(value):
                continue
            kind = VALUE_KIND[found.group(1) or found.group(2) or found.group(3)]
            if kind in ('padding', 'margin', 'block gap') and (TEXT_RELATIVE.match(value) or HAIRLINE.match(value)):
                continue
            place = '%s:%d' % (label if in_theme else os.path.relpath(full, content_dir), line)
            if place not in fixed_values.setdefault((kind, value), []):
                fixed_values[(kind, value)].append(place)
        if in_theme and theme_file and label.endswith('.html'):
            bound = isinstance(bindings, dict) and 'content' in bindings
            text_here += (0 if bound else read_text(own_html)) + sum(1 for key in TEXT_ATTRIBUTES if isinstance(attrs.get(key), str) and WORD.search(attrs[key]))
        if attrs.get('templateLock') in ('all', 'contentOnly') and name in TEMPLATED:
            print('  REVIEW      %s:%d %s has "templateLock":"%s" and its type gives its inner blocks a template of its own — the editor replaces the stored children when it loads the block; use "insert" and give each child "lock":{"move":true,"remove":true}'
                  % (label, line, name, attrs['templateLock']))
            lock_review += 1
    if svg_lines:
        print('  REVIEW      %s: %s with inline svg in the saved markup (%s; line %s) — a save by a role without unfiltered_html removes it; name each in the report, and the roles that hold the capability'
              % (label, counted(len(svg_lines), 'block'), ', '.join(svg_names[:3]) + (', …' if len(svg_names) > 3 else ''), lines_shown(svg_lines)))
        unfiltered_review += len(svg_lines)
    if text_here:
        text_files.append((label, text_here))
        text_review += text_here
    if stack_lines:
        stack_files[in_theme].append((label if in_theme else os.path.relpath(full, content_dir), len(stack_lines)))
        stack_review += len(stack_lines)
    no_target.sort()
    if no_target:
        print('  REVIEW      %s: %s with no target (href="#", href="" or "url":"#"; line %s) — a placeholder for a page still to come, or a question for the owner of the site; name each in the report'
              % (label, counted(len(no_target), 'link'), lines_shown(no_target)))
        link_review += len(no_target)
    into_theme, plain_http = [], []
    for match in content_addresses(text):
        if match.group(3):
            into_theme.append(line_of(breaks, match.start()))
        elif (match.group(1) or '').lower() == 'http' and not LOCAL_HOST.match(match.group(2)):
            plain_http.append(line_of(breaks, match.start()))
    if into_theme:
        print('  REVIEW      %s: %s into wp-content/themes/ (line %s) — markup tied to one host and scheme; name a theme file by its root-relative path'
              % (label, counted(len(into_theme), 'absolute address'), lines_shown(into_theme)))
    if plain_http:
        print('  REVIEW      %s: %s under wp-content/ (line %s) — mixed content on an https site; find what built the address'
              % (label, counted(len(plain_http), 'http:// address'), lines_shown(plain_http)))
    url_review += len(into_theme) + len(plain_http)

# Nearly every such group lays out the same either way, so a theme has one line for all of them, and so has the page content.
for where, files in (('the theme', stack_files[True]), (content_dir, stack_files[False])):
    if files:
        files.sort(key=lambda file: -file[1])
        more = len(files) - STACK_FILES_SHOWN
        print('  REVIEW      %s: %s with no flexWrap named (%s%s) — a vertical flex group wraps by default; write "flexWrap":"nowrap", or "wrap" where the design\'s own column wraps'
              % (where, counted(sum(count for _, count in files), 'vertical flex group'), ', '.join('%s %d' % file for file in files[:STACK_FILES_SHOWN]),
                 ', and %d more file%s' % (more, '' if more == 1 else 's') if more > 0 else ''))

# One line for each distinct value: the same value on several blocks is one decision, not several.
ranked = sorted(fixed_values.items(), key=lambda item: (-len(item[1]), item[0]))
# A fixed value that a preset already has is that preset, written out.
PRESET_LISTS = {'colour': ('color', 'palette', 'color', 'color'), 'font size': ('typography', 'fontSizes', 'size', 'font-size'),
                'padding': ('spacing', 'spacingSizes', 'size', 'spacing'), 'margin': ('spacing', 'spacingSizes', 'size', 'spacing'), 'block gap': ('spacing', 'spacingSizes', 'size', 'spacing')}


def preset_for(kind, value):
    group, name, key, written = PRESET_LISTS[kind]
    settings = theme_json.get('settings') if isinstance(theme_json, dict) else None
    presets = settings.get(group, {}).get(name) if isinstance(settings, dict) and isinstance(settings.get(group), dict) else None
    presets = presets.get('theme') if isinstance(presets, dict) else presets
    for preset in presets if isinstance(presets, list) else []:
        if isinstance(preset, dict) and str(preset.get(key, '')).strip().lower() == value.lower() and preset.get('slug'):
            return 'var:preset|%s|%s' % (written, preset['slug'])
    return None


for (kind, value), places in ranked[:VALUES_SHOWN]:
    preset = preset_for(kind, value)
    print('  REVIEW      %s %s on %s (%s%s) — neither a preset nor zero: %s'
          % (kind, value, counted(len(places), 'block'), ', '.join(places[:3]), ', …' if len(places) > 3 else '',
             'theme.json has this value as %s' % preset if preset
             else 'a value on more than one block is a preset in theme.json' if len(places) > 1
             else 'use the preset it is closest to, or name it in the report with why it stands alone'))
if len(ranked) > VALUES_SHOWN:
    print('  REVIEW      and %s on %s' % (counted(len(ranked) - VALUES_SHOWN, 'more fixed value'), counted(sum(len(places) for _, places in ranked[VALUES_SHOWN:]), 'block')))
value_review = sum(len(places) for places in fixed_values.values())

if text_files:
    text_files.sort(key=lambda file: -file[1])
    more = len(text_files) - TEXT_FILES_SHOWN
    print('  REVIEW      the theme: %s a visitor reads %s plain markup in templates and parts (%s%s) — no translation reaches %s; give the number in the report beside the blueprint\'s decision on where content lives'
          % (counted(text_review, 'piece') + ' of text', 'is' if text_review == 1 else 'are', ', '.join('%s %d' % file for file in text_files[:TEXT_FILES_SHOWN]),
             ', and %d more file%s' % (more, '' if more == 1 else 's') if more > 0 else '', 'it' if text_review == 1 else 'them'))

# The plugin's menu file filters render_block_data and pre_render_block to name a menu by slug: that is the theme's plumbing, not a decision of this build.
for root, folders, names in os.walk(theme_dir):
    folders[:] = sorted(folder for folder in folders if folder not in ('node_modules', 'vendor'))
    for name in sorted(names):
        if not name.endswith('.php'):
            continue
        try:
            with open(os.path.join(root, name), encoding='utf-8', errors='replace') as handle:
                source = handle.read()
        except OSError:
            continue
        for match in BLOCK_FILTER.finditer(source):
            hook = match.group(2)
            if hook in ('render_block_data', 'pre_render_block') and 'menuSlug' in source:
                continue
            print('  REVIEW      %s:%d filters a block\'s output (%s) — name it in the report: what it is for, and why no lower rung does it'
                  % (os.path.relpath(os.path.join(root, name), theme_dir), source.count('\n', 0, match.start()) + 1, hook))
            filter_review += 1

try:
    with open(os.path.join(theme_dir, 'style.css'), encoding='utf-8', errors='replace') as handle:
        header = handle.read(8192)
except OSError:
    header = ''
missing = [field for field in HEADER_FIELDS if not re.search(r'^[ \t/*#@]*%s:[ \t]*\S' % re.escape(field), header, re.M | re.I)]
if missing:
    print('  REVIEW      style.css: the theme header has no %s — WordPress and a host read it there%s%s'
          % (', '.join(missing), '; Tested up to is the WordPress version the build ran on, as major.minor' if 'Tested up to' in missing else '',
             '; the header is written in assets/sass/style.scss' if layout == 'template' else ''))
header_review = len(missing)

for full in stylesheet_sources():
    try:
        with open(full, encoding='utf-8', errors='replace') as handle:
            subpixel += report_subpixel(os.path.relpath(full, theme_dir), handle.read())
    except OSError:
        continue

# Template layout: its CSS is built, ending in a source-map comment and without the Sass's // comments.
if layout == 'standalone':
    sheets = [os.path.join(theme_dir, 'style.css')]
    blocks_dir = os.path.join(theme_dir, 'assets', 'css', 'blocks')
    if os.path.isdir(blocks_dir):
        sheets += [os.path.join(blocks_dir, name) for name in sorted(os.listdir(blocks_dir)) if name.endswith('.css')]
    for full in sheets:
        try:
            with open(full, encoding='utf-8', errors='replace') as handle:
                sheet = blanked(DATA_URI, handle.read())
        except OSError:
            continue
        # The comment that opens a file is its header: the theme header, or a line that names the file.
        header = re.match(r'\s*/\*.*?\*/', sheet, re.S)
        lines = [sheet.count('\n', 0, match.start()) + 1 for match in CSS_COMMENT.finditer(sheet, header.end() if header else 0)]
        for number in lines[:COMMENTS_SHOWN]:
            print('  CSS COMMENT %s:%d — a stylesheet carries no comment after its file header; the reason for a rule goes in the report'
                  % (os.path.relpath(full, theme_dir), number))
        if len(lines) > COMMENTS_SHOWN:
            print('  CSS COMMENT %s: and %d more comments' % (os.path.relpath(full, theme_dir), len(lines) - COMMENTS_SHOWN))
        css_comments += len(lines)

# The root stylesheet is for what belongs to no block: token overrides, resets, the site
# wrapper. A rule there that selects a block is block CSS in the wrong file. The built files
# are read, since a Sass partial nests its selectors and takes some from variables.
BLOCK_CLASS = re.compile(r'\.(?:wp-block-|is-style-)[\w-]+')
EDITOR_CLASS = re.compile(r'\.(?:editor-styles-wrapper|is-root-container|editor-visual-editor|block-editor-|edit-post-|edit-site-)[\w-]*')
CSS_STRING = re.compile(r'"(?:\\.|[^"\\\n])*"|\'(?:\\.|[^\'\\\n])*\'')
NEGATED = re.compile(r':not\([^()]*\)')
# The site wrapper's own children are the parts, and placing them is the wrapper's layout.
WRAPPER_CHILD = re.compile(r'(?:header|footer|main)?\.wp-block-template-part')
WRAPPER = re.compile(r'\.wp-site-blocks\s*>')
GROUP_AT_RULES = ('@media', '@supports', '@layer', '@container', '@scope', '@starting-style')
ROOT_SHOWN = 8


def style_rules(sheet):
    """Yield (line, selector) for each style rule, a nested one with its parents' selectors."""
    stack = []
    start = 0
    for index, char in enumerate(sheet):
        if char == '{':
            prelude = sheet[start:index]
            line = sheet.count('\n', 0, index - len(prelude.lstrip())) + 1
            prelude = ' '.join(prelude.split())
            if any(kind == 'skip' for kind, _ in stack) or (prelude.startswith('@') and not prelude.startswith(GROUP_AT_RULES)):
                stack.append(('skip', ''))
            elif prelude.startswith('@'):
                stack.append(('group', ''))
            else:
                parents = [selector for kind, selector in stack if kind == 'rule']
                stack.append(('rule', prelude))
                yield line, ' '.join(parents + [prelude])
            start = index + 1
        elif char == '}':
            if stack:
                stack.pop()
            start = index + 1
        elif char == ';':
            start = index + 1


def selector_list(selector):
    """A selector list split at its top-level commas."""
    parts, depth, begin = [], 0, 0
    for index, char in enumerate(selector):
        if char in '([':
            depth += 1
        elif char in ')]':
            depth -= 1
        elif char == ',' and depth == 0:
            parts.append(selector[begin:index])
            begin = index + 1
    parts.append(selector[begin:])
    return [part.strip() for part in parts]


def root_fault(selector, front):
    """'block' or 'editor' for a rule the root stylesheet must not hold, else None."""
    parts = [WRAPPER_CHILD.sub('', part) if WRAPPER.match(part) else part for part in selector_list(selector)]
    if front:
        if any(BLOCK_CLASS.search(part) for part in parts):
            return 'block'
        return 'editor' if layout == 'template' and EDITOR_CLASS.search(NEGATED.sub('', selector)) else None
    for part in parts:
        if BLOCK_CLASS.search(part) and not EDITOR_CLASS.search(NEGATED.sub('', part)):
            return 'block'
    return None


root_sheets = [('style.css', True)] + ([('style-editor.css', False)] if layout == 'template' else [])
block_home = 'assets/sass/blocks/<block>.scss' if layout == 'template' else 'assets/css/blocks/<block>.css'
root_found = []
root_seen = set()
for name, front in root_sheets:
    try:
        with open(os.path.join(theme_dir, name), encoding='utf-8', errors='replace') as handle:
            sheet = blanked(CSS_STRING, blanked(CSS_COMMENT, blanked(DATA_URI, handle.read())))
    except OSError:
        continue
    for line, selector in style_rules(sheet):
        fault = root_fault(selector, front)
        if fault and selector not in root_seen:
            root_seen.add(selector)
            root_found.append((fault, name, line, selector))
for fault, name, line, selector in root_found[:ROOT_SHOWN]:
    shown = selector if len(selector) <= 110 else selector[:107] + '...'
    if fault == 'block':
        print('  ROOT BLOCK CSS  %s:%d %s — selects a block: the rule goes in %s, which the editor loads too%s'
              % (name, line, shown, block_home,
                 '; if it matches only the editor\'s markup, in a partial only style-editor.scss loads' if layout == 'template' else ''))
    else:
        print('  EDITOR RULE     %s:%d %s — matches only the editor\'s markup: put it in a partial only style-editor.scss loads'
              % (name, line, shown))
if len(root_found) > ROOT_SHOWN:
    print('  ROOT BLOCK CSS  and %d more rules' % (len(root_found) - ROOT_SHOWN))
root_css = len(root_found)


if class_hooks == 0:
    print('  OK — no setting written as a class, and no unregistered class hook')
if block_css == 0:
    print('  OK — no block carries CSS of its own')
if root_css == 0:
    print('  OK — the root stylesheet holds no block CSS')
if layout == 'standalone' and css_comments == 0:
    print('  OK — no stylesheet comment after a file header')
if dropped == 0:
    print('  OK — no colour function in element, state or viewport styles')
if subpixel == 0:
    print('  OK — every pixel value is a whole number of pixels')
if unconstrained == 0:
    print('  OK — every post-content block has a constrained layout')
if review == 0:
    print('  OK — every theme-file image in a template or part reserves its space')
if unnamed == 0:
    print('  OK — every group block has a name')
print('COUNTS %d %d %d %d %d %d %d %d %d %d %d %d %d %d %d %d %d %d %d %d %d %d %d %d'
      % (reserved, dropped, review, subpixel, unconstrained, invalid, unnamed, class_hooks, undeclared, css_comments,
         block_css, id_review, link_review, url_review, nav_review, unfiltered_review, stack_review, lock_review, root_css,
         value_review, filter_review, text_review, header_review, saved_review))
PY
sed '$d' "$attr_report"
read -r _ reserved_slugs dropped_colors image_review subpixel_values post_content_layout theme_json unnamed_groups class_hooks template_parts css_comments \
	block_css id_review link_review url_review nav_review unfiltered_html_review stack_wrap_review lock_review root_css \
	value_review filter_review text_review header_review saved_review < <(tail -1 "$attr_report")
rm -f "$attr_report"

# The counters this audit gained later come last, so that the earlier ones keep their places.
reviews="id_review=${id_review} link_review=${link_review} url_review=${url_review} nav_review=${nav_review} unfiltered_html_review=${unfiltered_html_review} stack_wrap_review=${stack_wrap_review} lock_review=${lock_review}"
later_reviews="value_review=${value_review} filter_review=${filter_review} text_review=${text_review} header_review=${header_review} saved_review=${saved_review}"

echo
if [[ "$violations" -gt 0 || "$css_org" -gt 0 || "$front_page" -gt 0 || "$theme_blocks" -gt 0 || "$reserved_slugs" -gt 0 || "$dropped_colors" -gt 0 || "$subpixel_values" -gt 0 || "$post_content_layout" -gt 0 || "$theme_json" -gt 0 || "$unnamed_groups" -gt 0 || "$class_hooks" -gt 0 || "$template_parts" -gt 0 || "$css_comments" -gt 0 || "$block_css" -gt 0 || "$root_css" -gt 0 ]]; then
	echo "H2BT_AUDIT_FAIL layout=${layout} stray_comments=${violations} css_org=${css_org} front_page=${front_page} theme_blocks=${theme_blocks} reserved_slugs=${reserved_slugs} dropped_colors=${dropped_colors} subpixel_values=${subpixel_values} post_content_layout=${post_content_layout} theme_json=${theme_json} unnamed_groups=${unnamed_groups} class_hooks=${class_hooks} template_parts=${template_parts} css_comments=${css_comments} image_review=${image_review} css_lines=${total} block_css=${block_css} ${reviews} root_css=${root_css} ${later_reviews}"
	exit 1
fi
echo "H2BT_AUDIT_OK layout=${layout} stray_comments=0 css_org=0 front_page=0 theme_blocks=0 reserved_slugs=0 dropped_colors=0 subpixel_values=0 post_content_layout=0 theme_json=0 unnamed_groups=0 class_hooks=0 template_parts=0 css_comments=0 image_review=${image_review} css_lines=${total} block_css=0 ${reviews} root_css=0 ${later_reviews}"
