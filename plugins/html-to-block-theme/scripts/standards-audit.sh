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
#   It also lists what a person has to decide, as REVIEW lines. They never fail the audit,
#   and each kind has a counter in the last line:
#     image_review            image blocks in templates and parts that point at a theme file
#                             and reserve no space (no width and height, no aspectRatio)
#     id_review               in templates, parts and patterns: a block with a numeric ref,
#                             a query block or a product collection that names a term,
#                             a post or an author by id, a media block with an id, and an
#                             attribute named …Id or …Ids that holds a number (a ref or
#                             such an attribute of 0 names nothing, and is not listed)
#     link_review             links with no target: href="#" and href="" in either kind of
#                             quotes, and "url":"#", but not a block whose url is bound,
#                             which stores "#" in its place
#     url_review              absolute addresses into wp-content/themes/, with a scheme or
#                             without one (//host/…), http:// addresses under wp-content/
#                             on a host that is not a local one, and in templates, parts
#                             and patterns any address under wp-content/uploads/
#     nav_review              in page content, a navigation block with no ref: one with no
#                             links of its own, and one whose links are written inline
#     unfiltered_html_review  a core/html block that holds an iframe or a form, and any block
#                             that saves inline svg
#     stack_wrap_review       vertical flex groups that name no flexWrap, on one line for
#                             the theme and one for the page content
#     lock_review             templateLock all or contentOnly on a core type that gives its
#                             inner blocks a template of its own
#     cover_review            a cover with text over its image or video and a dimRatio
#                             under 30
#     tablet_review           a block whose fixed pixel width @mobile overrides and @tablet
#                             does not
#     placeholder_review      outside a script, lines with Lorem ipsum, a [[ that opens no
#                             array, or a note in square brackets that says insert, tbd,
#                             to be provided or to be supplied
#     comment_review          template layout: comments in the Sass and JS sources after
#                             the one that opens a file; lint, TypeScript and webpack
#                             directives and translators: comments aside
#     screenshot_review       a theme with no screenshot file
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
# its own or an unreadable theme.json are found.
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
no block carries CSS of its own (style.css), and (standalone layout) that no stylesheet
carries a comment after its file header.
Prints a report. Exits 1 on any violation, 0 otherwise. REVIEW lines are for a person to
decide and never fail it: database ids in theme files, links with no target, absolute theme
addresses, a navigation in page content that names no post, markup a save can strip,
vertical flex groups that wrap, a lock that empties a block in the editor, text over a
cover's picture, a fixed width the tablet range keeps, placeholder text, comments in Sass
and JS sources, and a missing screenshot.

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
class_hooks = undeclared = css_comments = block_css = 0
id_review = link_review = url_review = nav_review = unfiltered_review = stack_review = lock_review = 0
cover_review = tablet_review = placeholder_review = comment_review = screenshot_review = 0
# So that a page of forty groups does not bury the rest of the report.
UNNAMED_SHOWN = 8
COMMENTS_SHOWN = 8
STACK_FILES_SHOWN = 8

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
TYPOGRAPHY_CLASS = re.compile(r'^has-(.+)-(font-family|font-size)$')
TYPOGRAPHY_ATTRIBUTE = {'font-family': 'fontFamily', 'font-size': 'fontSize'}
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
# Core types that read a stored templateLock and pass a template of their own (WordPress 7.1.4); a plugin's types cannot be known here.
TEMPLATED = ('accordion-panel',)
# The product collection's two keys were read in WooCommerce 11.2.1 (ProductCollection\QueryBuilder).
QUERY_BLOCKS = ('query', 'woocommerce/product-collection')
QUERY_ID_KEYS = ('taxQuery', 'include', 'exclude', 'parents', 'author', 'woocommerceHandPickedProducts', 'woocommerceAttributes')
# An instance number, not a row of the database.
NOT_DATABASE_IDS = ('queryId',)
# Core blocks whose id is an attachment's (WordPress 7.1.5).
MEDIA_BLOCKS = ('image', 'cover', 'video', 'audio', 'file')
UPLOADS_ADDRESS = re.compile(r'wp-content\\?/uploads\\?/', re.I)
# Text a block's own HTML does not hold: these print it at render, and PHP prints it in a pattern.
PRINTED_TEXT = ('post-title', 'query-title', 'site-title')
# Each runs to the end of the text when nothing closes it, so that a file of unclosed ones is read once.
PHP_TAG = re.compile(r'<\?.*?(?:\?>|\Z)', re.S)
SCRIPT = re.compile(r'<script\b.*?(?:</script>|\Z)', re.S | re.I)
HTML_TAG = re.compile(r'<[^>]*(?:>|\Z)')
# Under this dimRatio the picture, not the overlay, decides the contrast of the text over it. A cover that names none has 100 (WordPress 7.1.5).
THIN_OVERLAY = 30
# The widths a block keeps whatever the window's. A contentSize is a max-width, so it is not one.
TABLET_SIZES = (('layout', 'flexSize'), ('dimensions', 'minWidth'), ('dimensions', 'width'))
WHOLE_PX = re.compile(r'[1-9]\d*px')
# A [[ before a number, a quote, a bracket or a variable opens an array of arrays, not a note.
PLACEHOLDER = re.compile(r'lorem ipsum|\[\[(?!\s*[-\d\'"\[\]{$])|\[[^\[\]\n]*\b(?:to be provided|to be supplied|insert|tbd)\b[^\[\]\n]*\]', re.I)
KEPT_COMMENT = re.compile(r'stylelint-(?:disable|enable)|eslint-(?:disable|enable)|translators:')
# In a JS file. ESLint reads global, exported, eslint and eslint-env in a block comment only; TypeScript and webpack read theirs in either kind.
JS_DIRECTIVE = re.compile(r'/\*\s*(?:globals?|exported|eslint|eslint-env)\s|(?:/\*|//)\s*(?:@ts-[a-z]|webpack[A-Z]\w*\s*:)')
# A Sass file names its charset and loads its modules before its first rule, so its header may follow them.
OPENS_FILE = re.compile(r'\s*(?:@(?:use|forward|charset|import)\b[^;]*;\s*)*\Z')
# A script may open with a shebang line and a "use strict" directive before its header.
OPENS_SCRIPT = re.compile(r'(?:#![^\n]*\n)?\s*(?:([\'"])use strict\1\s*;?\s*)?\Z')
# A comment, or what holds // or /* and is none: a string, a template literal, an unquoted url( … ), a regular expression where JS can only mean one.
SOURCE_TOKEN = re.compile(
    r'"[^"\\\n]*(?:\\.[^"\\\n]*)*"'
    r"|'[^'\\\n]*(?:\\.[^'\\\n]*)*'"
    r'|`[^`\\]*(?:\\.[^`\\]*)*`'
    r'|\burl\([^)"\'\n]*\)'
    r'|(?:[(,=:\[!&|?{;>]|\breturn)\s*/(?![*/])[^/\\\n\[]*(?:(?:\\[^\n]|\[(?:[^\]\\\n]|\\[^\n]){0,80}\])[^/\\\n\[]*)*/'
    r'|(/\*.*?\*/|(?<![:\w"\'(])//[^\n]*)', re.S)
SCREENSHOTS = ('png', 'gif', 'jpg', 'jpeg', 'webp', 'avif')
# Classes that are not the theme's hooks even when its stylesheet selects them: a registered
# style, what core itself writes into className (an embed's aspect ratio), core's hidden text.
CORE_CLASS = ('is-style-', 'wp-', 'screen-reader-text')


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
    found, pending = [], [node]
    while pending:
        node = pending.pop()
        if isinstance(node, dict):
            node = list(node.values())
        if isinstance(node, list):
            pending.extend(reversed(node))
        elif isinstance(node, int) and not isinstance(node, bool):
            found.append(node)
        elif isinstance(node, str) and re.fullmatch(r'\s*\d+(\s*,\s*\d+)*\s*', node):
            for part in node.split(','):
                # \s takes a control character that int() refuses, and Python 3.11 refuses more than 4300 digits.
                if len(part.strip()) <= 4300:
                    try:
                        found.append(int(part))
                    except ValueError:
                        pass
    return found


def block_tree(text, breaks):
    """Every block of a file, with the pieces of HTML that are its own, each with its offset, the number of blocks inside it, and whether it holds text at any depth. Then the pieces outside any block."""
    blocks, stack, outside, last = [], [], [], 0
    for match in ANY_DELIMITER.finditer(text):
        piece = text[last:match.start()]
        (stack[-1]['html'] if stack else outside).append((last, piece))
        last = match.end()
        closing, name, raw, void = match.groups()
        name = name[5:] if name.startswith('core/') else name
        if HTML_TAG.sub('', PHP_TAG.sub('x', piece)).strip() or (not closing and name in PRINTED_TEXT):
            for holder in stack:
                holder['text'] = True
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
        block = {'name': name, 'attrs': attrs if isinstance(attrs, dict) else {}, 'raw': raw or '', 'line': line_of(breaks, match.start()), 'html': [], 'inner': 0, 'text': False}
        if stack:
            stack[-1]['inner'] += 1
        blocks.append(block)
        if not void:
            stack.append(block)
    (stack[-1]['html'] if stack else outside).append((last, text[last:]))
    return blocks, outside


def state_sets(style, state, group, key):
    """Whether a viewport state of a block's style sets a size, or the selfStretch a flexSize answers to."""
    held = style.get(state)
    held = held.get(group) if isinstance(held, dict) else None
    return isinstance(held, dict) and (key in held or 'selfStretch' in held)


def source_comments(text, script):
    """The line of each comment in a Sass or JS source after the one that opens the file. A run of whole // lines is one comment."""
    text = blanked(DATA_URI, text.lstrip('\ufeff'))
    found = [(match.start(1), match.group(1)) for match in SOURCE_TOKEN.finditer(text) if match.group(1)]
    lines, number, at, end, run = [], 1, 0, 0, -1
    for start, comment in found:
        opens = not end and (OPENS_SCRIPT if script else OPENS_FILE).match(text[:start])
        number += text.count('\n', at, start)
        at, end = start, start + len(comment)
        whole_line = comment.startswith('//') and not text[text.rfind('\n', 0, start) + 1:start].strip()
        continued = whole_line and number == run + 1
        run = number if whole_line else -1
        if not (continued or opens or KEPT_COMMENT.search(comment) or (script and JS_DIRECTIVE.match(comment))):
            lines.append(number)
    return lines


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
    """Yield string values under an element, state (:hover) or viewport (@mobile) key."""
    if isinstance(node, dict):
        for key, value in node.items():
            yield from server_compiled(value, path + [key], inside or key == 'elements' or key[:1] in (':', '@'))
    elif isinstance(node, list):
        for index, value in enumerate(node):
            yield from server_compiled(value, path + [str(index)], inside)
    elif isinstance(node, str) and inside and COLOR_FUNCTION.search(without_kept_functions(node)):
        yield '.'.join(path), node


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
    svg_lines, svg_names, stack_lines, cover_lines, tablet_lines = [], [], [], [], []
    breaks = line_breaks(text)
    blocks, outside = block_tree(text, breaks)
    no_target = [line_of(breaks, offset + match.start()) for offset, piece in outside for match in NO_TARGET_HREF.finditer(piece)]
    for block in blocks:
        name, attrs, line = block['name'], block['attrs'], block['line']
        own_html = ''.join(piece for _, piece in block['html'])
        # A block whose url is bound stores "#" where the address is printed at render. An image's url is its source, not its link.
        bindings = attrs['metadata'].get('bindings') if isinstance(attrs.get('metadata'), dict) else None
        if name == 'image' or not (isinstance(bindings, dict) and 'url' in bindings):
            no_target += [line_of(breaks, offset + match.start()) for offset, piece in block['html'] for match in NO_TARGET_HREF.finditer(piece)]
            no_target += [line for _ in NO_TARGET_URL.finditer(block['raw'])]
        style = attrs.get('style')
        if isinstance(style, dict) and isinstance(style.get('css'), str) and style['css'].strip():
            print('  BLOCK CSS   %s:%d %s has CSS of its own (style.css) — WordPress strips it when the content is saved by a user without edit_css, and on an import that forces filtered HTML; register a block style for it'
                  % (label, line, name))
            block_css += 1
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
            other = [(key, ids_in(value)) for key, value in attrs.items()
                     if key.endswith(('Id', 'Ids')) and key not in NOT_DATABASE_IDS or key == 'id' and name in MEDIA_BLOCKS]
            for where, ids in other:
                if any(found > 0 for found in ids):
                    # A key can hold half of a surrogate pair, which cannot be printed.
                    print('  REVIEW      %s:%d %s names a database id (%s: %s) — ids differ per environment; ship a media file in the theme and drop its id, and for any other id name in the report what it points to and what each environment must hold'
                          % (label, line, name, where.encode('utf-8', 'backslashreplace').decode('utf-8'), ', '.join(str(found) for found in ids)))
                    id_review += 1
        if name == 'navigation' and not ref and not in_theme:
            if not block['inner']:
                print('  REVIEW      %s:%d navigation names no navigation post and holds no links — it shows the newest navigation post of the site, or makes one; name that post in the report as content'
                      % (label, line))
                nav_review += 1
            else:
                print('  REVIEW      %s:%d navigation holds its links inline in page content — an editor\'s first change makes it a navigation post, which a header that names none then shows; write a page\'s own menu as a list with a registered style'
                      % (label, line))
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
        if attrs.get('templateLock') in ('all', 'contentOnly') and name in TEMPLATED:
            print('  REVIEW      %s:%d %s has "templateLock":"%s" and its type gives its inner blocks a template of its own — the editor replaces the stored children when it loads the block; use "insert" and give each child "lock":{"move":true,"remove":true}'
                  % (label, line, name, attrs['templateLock']))
            lock_review += 1
        dim = attrs.get('dimRatio', 100)
        if name == 'cover' and block['text'] and (attrs.get('url') or attrs.get('useFeaturedImage')) and type(dim) in (int, float) and dim < THIN_OVERLAY:
            cover_lines.append(line)
        for group, key in TABLET_SIZES if isinstance(style, dict) else ():
            size = style[group].get(key) if isinstance(style.get(group), dict) else None
            if isinstance(size, str) and WHOLE_PX.fullmatch(size) and state_sets(style, '@mobile', group, key) and not state_sets(style, '@tablet', group, key):
                tablet_lines.append(line)
                break
    if svg_lines:
        print('  REVIEW      %s: %s with inline svg in the saved markup (%s; line %s) — a save by a role without unfiltered_html removes it; name each in the report, and the roles that hold the capability'
              % (label, counted(len(svg_lines), 'block'), ', '.join(svg_names[:3]) + (', …' if len(svg_names) > 3 else ''), lines_shown(svg_lines)))
        unfiltered_review += len(svg_lines)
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
    into_uploads = [line_of(breaks, match.start()) for match in UPLOADS_ADDRESS.finditer(text)] if in_theme else []
    if into_uploads:
        print('  REVIEW      %s: %s under wp-content/uploads/ (line %s) — a theme file names a media-library file, which exists only where the upload does; ship the file in the theme, or name it in the report as content'
              % (label, counted(len(into_uploads), 'address'), lines_shown(into_uploads)))
    url_review += len(into_theme) + len(plain_http) + len(into_uploads)
    if cover_lines:
        print('  REVIEW      %s: %s with text over an image or a video and an overlay opacity (dimRatio) under %d (line %s) — the picture behind the text changes with the width, and a video with the frame; measure the text\'s contrast at each swept width, and raise the overlay where it fails'
              % (label, counted(len(cover_lines), 'cover'), THIN_OVERLAY, lines_shown(cover_lines)))
        cover_review += len(cover_lines)
    if tablet_lines:
        print('  REVIEW      %s: %s with a fixed pixel width that @mobile overrides and @tablet does not (line %s) — @tablet is the range between the two breakpoints, so the width still applies there; write the override in both states, or say in the report why the width fits the range'
              % (label, counted(len(tablet_lines), 'block'), lines_shown(tablet_lines)))
        tablet_review += len(tablet_lines)
    # Without the delimiters and scripts, so that an attribute, an array or a selector in one is not read as copy. A pattern's copy is in its PHP, which stays.
    copy = blanked(SCRIPT, blanked(ANY_DELIMITER, text))
    placeholder_lines = sorted({line_of(breaks, match.start()) for match in PLACEHOLDER.finditer(copy)})
    if placeholder_lines:
        print('  REVIEW      %s: %s of placeholder text (Lorem ipsum, or a note in square brackets; line %s) — copy still to come looks finished on the site; name each in the report, with who supplies it'
              % (label, counted(len(placeholder_lines), 'line'), lines_shown(placeholder_lines)))
        placeholder_review += len(placeholder_lines)

# Nearly every such group lays out the same either way, so a theme has one line for all of them, and so has the page content.
for where, files in (('the theme', stack_files[True]), (content_dir, stack_files[False])):
    if files:
        files.sort(key=lambda file: -file[1])
        more = len(files) - STACK_FILES_SHOWN
        print('  REVIEW      %s: %s with no flexWrap named (%s%s) — a vertical flex group wraps by default; write "flexWrap":"nowrap", or "wrap" where the design\'s own column wraps'
              % (where, counted(sum(count for _, count in files), 'vertical flex group'), ', '.join('%s %d' % file for file in files[:STACK_FILES_SHOWN]),
                 ', and %d more file%s' % (more, '' if more == 1 else 's') if more > 0 else ''))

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

# Template layout: no lint reads the sources for comments, and the built CSS has lost the Sass's.
if layout == 'template':
    for root, folders, names in os.walk(os.path.join(theme_dir, 'assets')):
        folders[:] = sorted(folder for folder in folders if folder not in ('node_modules', 'build', 'vendor'))
        for name in sorted(names):
            if not name.endswith(('.scss', '.js')):
                continue
            full = os.path.join(root, name)
            try:
                with open(full, encoding='utf-8', errors='replace') as handle:
                    lines = source_comments(handle.read(), name.endswith('.js'))
            except OSError:
                continue
            if lines:
                print('  REVIEW      %s: %s after the one that opens the file (line %s) — Sass and JS carry no explanatory comment; the reason for a rule goes in the report'
                      % (os.path.relpath(full, theme_dir), counted(len(lines), 'comment'), lines_shown(lines)))
                comment_review += len(lines)

if not any(os.path.isfile(os.path.join(theme_dir, 'screenshot.' + extension)) for extension in SCREENSHOTS):
    print('  REVIEW      the theme has no screenshot.png — its tile under Appearance > Themes is blank; make it with theme-screenshot.sh (the first 1200 by 900 of the home page)')
    screenshot_review = 1

if class_hooks == 0:
    print('  OK — no setting written as a class, and no unregistered class hook')
if block_css == 0:
    print('  OK — no block carries CSS of its own')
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
print('COUNTS %d %d %d %d %d %d %d %d %d %d %d %d %d %d %d %d %d %d %d %d %d %d %d'
      % (reserved, dropped, review, subpixel, unconstrained, invalid, unnamed, class_hooks, undeclared, css_comments,
         block_css, id_review, link_review, url_review, nav_review, unfiltered_review, stack_review, lock_review,
         cover_review, tablet_review, placeholder_review, comment_review, screenshot_review))
PY
sed '$d' "$attr_report"
read -r _ reserved_slugs dropped_colors image_review subpixel_values post_content_layout theme_json unnamed_groups class_hooks template_parts css_comments \
	block_css id_review link_review url_review nav_review unfiltered_html_review stack_wrap_review lock_review \
	cover_review tablet_review placeholder_review comment_review screenshot_review < <(tail -1 "$attr_report")
rm -f "$attr_report"

# The counters this audit gained later come last, so that the earlier ones keep their places.
reviews="id_review=${id_review} link_review=${link_review} url_review=${url_review} nav_review=${nav_review} unfiltered_html_review=${unfiltered_html_review} stack_wrap_review=${stack_wrap_review} lock_review=${lock_review} cover_review=${cover_review} tablet_review=${tablet_review} placeholder_review=${placeholder_review} comment_review=${comment_review} screenshot_review=${screenshot_review}"

echo
if [[ "$violations" -gt 0 || "$css_org" -gt 0 || "$front_page" -gt 0 || "$theme_blocks" -gt 0 || "$reserved_slugs" -gt 0 || "$dropped_colors" -gt 0 || "$subpixel_values" -gt 0 || "$post_content_layout" -gt 0 || "$theme_json" -gt 0 || "$unnamed_groups" -gt 0 || "$class_hooks" -gt 0 || "$template_parts" -gt 0 || "$css_comments" -gt 0 || "$block_css" -gt 0 ]]; then
	echo "H2BT_AUDIT_FAIL layout=${layout} stray_comments=${violations} css_org=${css_org} front_page=${front_page} theme_blocks=${theme_blocks} reserved_slugs=${reserved_slugs} dropped_colors=${dropped_colors} subpixel_values=${subpixel_values} post_content_layout=${post_content_layout} theme_json=${theme_json} unnamed_groups=${unnamed_groups} class_hooks=${class_hooks} template_parts=${template_parts} css_comments=${css_comments} image_review=${image_review} css_lines=${total} block_css=${block_css} ${reviews}"
	exit 1
fi
echo "H2BT_AUDIT_OK layout=${layout} stray_comments=0 css_org=0 front_page=0 theme_blocks=0 reserved_slugs=0 dropped_colors=0 subpixel_values=0 post_content_layout=0 theme_json=0 unnamed_groups=0 class_hooks=0 template_parts=0 css_comments=0 image_review=${image_review} css_lines=${total} block_css=0 ${reviews}"
