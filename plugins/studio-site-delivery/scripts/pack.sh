#!/usr/bin/env bash
#
# pack.sh — read a local WordPress Studio site's content into a pack, for deliver.sh.
#
#   pack.sh --site-path <studio site> --out <dir> [--add-post-type <type,type,...>]
#
# It reads only. It copies pack.php, lib.php and a job file into a folder of their own inside
# the site directory (Studio's PHP may see nothing outside it), runs them with
# `studio wp --skip-plugins --skip-themes eval-file`, moves the pack the PHP wrote to --out,
# and removes the folder, whatever happened. No plugin or theme code runs, so none can write
# to the database while the content is read.
#
# The last line is
#   PACK_OK pack=<id> page=<n> wp_block=<n> wp_navigation=<n> [<type>=<n>]... media=<n> \
#           defaults_skipped=<n> status_skipped=<n> unresolved=<n> dir=<dir>
# or PACK_FAIL reason=<why>, and the exit code follows it.
#
set -euo pipefail

usage() {
	cat <<'EOF'
Usage:
  pack.sh --site-path <studio site> --out <dir> [--add-post-type <type,type,...>]

Reads the pages, patterns (wp_block) and navigation menus (wp_navigation) of a local Studio
site, published and draft, with the media they use, the site logo and icon, the front page
settings and the list of active plugins, into the directory --out. --out must not exist, or
be empty, and must be outside the site. --add-post-type adds other post types, as in
--add-post-type post.

It writes nothing to the site's database. Then deliver the pack with deliver.sh.

Last line: PACK_OK ... dir=<dir>, or PACK_FAIL reason=<why>. Exits non-zero on failure.
EOF
}

# A flag that takes a value must be followed by one.
need_value() { [[ $# -ge 2 ]] || { echo "$1 needs a value" >&2; exit 2; }; }

fail() { echo "PACK_FAIL reason=$1${2:+ $2}"; exit 1; }

site_path=""
out=""
extra_types=""

while [[ $# -gt 0 ]]; do
	case "$1" in
		--site-path) need_value "$@"; site_path="$2"; shift 2 ;;
		--out) need_value "$@"; out="$2"; shift 2 ;;
		--add-post-type) need_value "$@"; extra_types="$2"; shift 2 ;;
		-h|--help) usage; exit 0 ;;
		*) echo "Unknown argument: $1" >&2; usage >&2; exit 2 ;;
	esac
done

[[ -n "$site_path" && -n "$out" ]] || { usage >&2; exit 2; }
# The list is written into the job file, and a post type's key holds only these characters.
if [[ -n "$extra_types" && ! "$extra_types" =~ ^[a-z0-9_-]+(,[a-z0-9_-]+)*$ ]]; then
	echo "--add-post-type takes post type keys separated by commas: $extra_types" >&2
	exit 2
fi
[[ -d "$site_path" ]] || fail site-path-not-found "$site_path"
[[ -f "$site_path/wp-load.php" ]] || fail not-a-wordpress-site "$site_path has no wp-load.php"
command -v studio >/dev/null 2>&1 || fail studio-cli-not-found

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
for file in lib.php pack.php; do
	[[ -r "$script_dir/$file" ]] || fail script-missing "$script_dir/$file"
done

site_path="$(cd "$site_path" && pwd -P)"
out_parent="$(dirname "$out")"
[[ -d "$out_parent" ]] || fail out-parent-not-found "$out_parent"
out="$(cd "$out_parent" && pwd -P)/$(basename "$out")"
case "$out/" in
	"$site_path"/*) fail out-inside-site "a pack inside the site could end up in its repository: $out" ;;
esac
if [[ -e "$out" ]]; then
	[[ -d "$out" && -z "$(ls -A "$out")" ]] || fail out-not-empty "$out"
fi

stage_name=".studio-site-delivery-pack-$$"
stage="$site_path/$stage_name"
[[ ! -e "$stage" ]] || fail stage-exists "$stage"
cleanup() { rm -rf "$stage"; }
trap cleanup EXIT
mkdir "$stage"
cp "$script_dir/lib.php" "$script_dir/pack.php" "$stage/"

types="page,wp_block,wp_navigation${extra_types:+,$extra_types}"
printf '{"post_types":["%s"]}\n' "$(printf '%s' "$types" | sed 's/,/","/g')" > "$stage/job.json"

output="$(cd "$site_path" && studio wp --skip-plugins --skip-themes eval-file "$stage_name/pack.php" --path="$site_path" 2>&1)" || true

# Studio can print notices around the script's output.
sentinel="$(grep -E '^PACK_(OK|FAIL)' <<<"$output" | tail -1 || true)"
if [[ "$sentinel" != PACK_OK* ]]; then
	printf '%s\n' "$output"
	[[ -n "$sentinel" ]] || fail no-sentinel "the pack script did not finish"
	exit 1
fi

# The files on disk have to be the ones the counts name.
expected_posts=0
expected_media=0
for counter in $sentinel; do
	case "$counter" in
		media=*) expected_media="${counter#*=}" ;;
		pack=*|defaults_skipped=*|status_skipped=*|unresolved=*) ;;
		*=*) expected_posts=$(( expected_posts + ${counter#*=} )) ;;
	esac
done
posts_written="$(find "$stage/pack/posts" -maxdepth 1 -type f -name '*.html' | wc -l | tr -d ' ')"
media_written="$(find "$stage/pack/media" -maxdepth 1 -type f -name '*.json' | wc -l | tr -d ' ')"
if [[ "$posts_written" -ne "$expected_posts" || "$media_written" -ne "$expected_media" ]]; then
	printf '%s\n' "$output"
	fail file-count "posts=$posts_written/$expected_posts media=$media_written/$expected_media"
fi

[[ ! -d "$out" ]] || rmdir "$out"
mv "$stage/pack" "$out" || fail move-failed "$out"

grep -E '^(SKIPPED|NOT_PACKED|UNRESOLVED) ' <<<"$output" || true
printf '%s dir=%s\n' "$sentinel" "$out"
