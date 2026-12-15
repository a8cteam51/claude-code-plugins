#!/usr/bin/env bash
#
# fold-site-editor.sh — moves Site Editor changes from a Studio site's database into its active
# theme's files, with Create Block Theme's save route.
#
#   fold-site-editor.sh --site-path <studio site> [--write]
#
# Without --write it changes nothing and lists what the database holds: templates and parts
# made or edited in the Site Editor, global styles, and fonts activated in the editor. With
# --write it installs and activates Create Block Theme when it is not (and puts it back as it
# was afterwards), saves those changes into the theme's files, checks that the database no
# longer holds them, and scans the files it wrote for what does not travel: a local address,
# a query that names terms by id, a menu that names no menu.
#
# The theme has to be in a git repository with nothing uncommitted under it, so that the diff
# afterwards is the fold's alone. The last line is
#   FOLD_NONE                                   nothing to fold
#   FOLD_DRY_RUN templates=<n> parts=<n> styles=<0|1> fonts=<n>
#   FOLD_OK templates=<n> parts=<n> styles=<0|1> fonts=<n> files=<n> warnings=<n>
#   FOLD_FAIL reason=<why>
#
set -euo pipefail

usage() {
	cat <<'EOF'
Usage: fold-site-editor.sh --site-path <studio site> [--write]

Lists the Site Editor changes a Studio site's database holds for its active theme. With
--write, writes them into the theme's files with Create Block Theme and removes them from
the database. Last line: FOLD_NONE, FOLD_DRY_RUN ..., FOLD_OK ... or FOLD_FAIL reason=<why>.
EOF
}

need_value() { [[ $# -ge 2 ]] || { echo "$1 needs a value" >&2; exit 2; }; }
fail() { echo "FOLD_FAIL reason=$1${2:+ $2}"; exit 1; }

site_path=""
write=false
while [[ $# -gt 0 ]]; do
	case "$1" in
		--site-path) need_value "$@"; site_path="$2"; shift 2 ;;
		--write) write=true; shift ;;
		-h|--help) usage; exit 0 ;;
		*) echo "Unknown argument: $1" >&2; usage >&2; exit 2 ;;
	esac
done
[[ -n "$site_path" ]] || { echo "--site-path is required." >&2; usage >&2; exit 2; }
[[ -d "$site_path/wp-content" ]] || fail site-path-not-found "$site_path"
site_path="$(cd "$site_path" && pwd -P)"

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
stage_name=".studio-site-delivery-fold-$$"
stage="$site_path/$stage_name"
[[ ! -e "$stage" ]] || fail stage-exists "$stage"

cbt_before=""
restore_cbt() {
	case "$cbt_before" in
		absent)
			studio wp plugin deactivate create-block-theme --path="$site_path" >/dev/null 2>&1 || true
			studio wp plugin delete create-block-theme --path="$site_path" >/dev/null 2>&1 || echo "WARN create-block-theme could not be deleted again: delete it by hand"
			;;
		inactive)
			studio wp plugin deactivate create-block-theme --path="$site_path" >/dev/null 2>&1 || echo "WARN create-block-theme could not be deactivated again: deactivate it by hand"
			;;
	esac
	cbt_before=""
}
cleanup() { restore_cbt; rm -rf "$stage"; }
trap cleanup EXIT
mkdir "$stage"
cp "$script_dir/lib.php" "$script_dir/fold-site-editor.php" "$stage/"

# Runs the PHP in one mode and prints its lines; plugins load, since Create Block Theme is one.
run_php() {
	printf '{"mode":"%s"}\n' "$1" > "$stage/job.json"
	(cd "$site_path" && studio wp eval-file "$stage_name/fold-site-editor.php" --path="$site_path" 2>&1) || true
}

output="$(run_php inspect)"
state="$(grep -E '^FOLD_STATE ' <<<"$output" | tail -1 || true)"
if [[ -z "$state" ]]; then
	printf '%s\n' "$output"
	grep -qE '^FOLD_FAIL ' <<<"$output" && exit 1
	fail no-sentinel "the inspection did not finish; see the output above"
fi
items="$(grep -E '^FOLD_ITEM ' <<<"$output" || true)"
field() { sed -E "s/.*[[:space:]]$1=([^[:space:]]*).*/\1/" <<<"$state"; }
counts="templates=$(field templates) parts=$(field parts) styles=$(field styles) fonts=$(field fonts)"
theme_dir="$(field theme_dir)"

if [[ -z "$items" ]]; then
	echo "FOLD_NONE theme=$(field theme)"
	exit 0
fi
printf '%s\n' "$items"
if [[ "$write" != true ]]; then
	echo "FOLD_DRY_RUN theme=$(field theme) $counts"
	exit 0
fi

# The theme's files have to be committed, so that what the fold changes is all the diff shows.
[[ -d "$theme_dir" ]] || fail theme-dir-not-found "$theme_dir"
git -C "$theme_dir" rev-parse --is-inside-work-tree >/dev/null 2>&1 || fail theme-not-in-git "$theme_dir is not in a git repository"
[[ -z "$(git -C "$theme_dir" status --porcelain -- .)" ]] || fail theme-not-clean "$theme_dir has uncommitted changes: commit or discard them first"

cbt_before="$(field cbt)"
case "$cbt_before" in
	absent) studio wp plugin install create-block-theme --activate --path="$site_path" >/dev/null 2>&1 || fail cbt-install-failed "studio wp plugin install create-block-theme" ;;
	inactive) studio wp plugin activate create-block-theme --path="$site_path" >/dev/null 2>&1 || fail cbt-activate-failed ;;
	active) cbt_before="" ;; # Active before, active after.
esac

output="$(run_php save)"
saved="$(grep -E '^FOLD_SAVED ' <<<"$output" | tail -1 || true)"
grep -E '^FOLD_NOTE ' <<<"$output" || true
if [[ -z "$saved" ]]; then
	grep -E '^FOLD_FAIL ' <<<"$output" | tail -1 || { printf '%s\n' "$output"; echo "FOLD_FAIL reason=no-sentinel the save did not finish; see the output above"; }
	exit 1
fi
restore_cbt

# What the fold wrote, and what in it does not travel to another site.
files="$( (git -C "$theme_dir" diff --name-only --relative -- . ; git -C "$theme_dir" ls-files --others --exclude-standard -- .) | sort -u)"
warnings=0
warn() { echo "WARN $1"; warnings=$((warnings + 1)); }
while IFS= read -r file; do
	[[ -n "$file" && -f "$theme_dir/$file" ]] || continue
	case "$file" in *.html|*.php|*.json) ;; *) continue ;; esac
	if grep -qE 'https?://(localhost|127\.0\.0\.1|[a-z0-9-]+\.local)(:[0-9]+)?' "$theme_dir/$file"; then
		warn "local-address $file holds an address of this local site; it will not answer elsewhere"
	fi
	if grep -qE '/wp-content/uploads/' "$theme_dir/$file"; then
		warn "upload-address $file names a file of the media library by its address"
	fi
	if grep -qE '"taxQuery":\{[^}]*\[[0-9]' "$theme_dir/$file"; then
		warn "term-ids $file has a query that names terms by id; the ids differ on another site"
	fi
	if grep -E '<!-- wp:navigation ' "$theme_dir/$file" | grep -vqE '"menuSlug"|"ref"'; then
		warn "menu-unnamed $file has a navigation block that names no menu; it shows the site's first menu"
	fi
done <<<"$files"
echo "FOLD_FILES"
git -C "$theme_dir" diff --stat --relative -- . | sed 's/^/  /'
git -C "$theme_dir" ls-files --others --exclude-standard -- . | sed 's/^/  new: /'
echo "FOLD_OK ${saved#FOLD_SAVED } files=$(grep -c . <<<"$files" || true) warnings=$warnings"
