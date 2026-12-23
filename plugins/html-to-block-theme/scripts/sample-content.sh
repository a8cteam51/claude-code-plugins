#!/usr/bin/env bash
#
# sample-content.sh — entries that show what the design does not draw, for one check.
#
# A design shows its content at its best: short titles, a picture for each entry, a full list.
# This adds the rest to a local site, and takes it away again:
#
#   posts      a long title, no featured image, no excerpt; a category with one entry, one with none
#   products   (with WooCommerce active) a long name with six images and a long description, on
#              sale, out of stock, no image, external, grouped, three attributes; a product
#              category with one product, one with none; one guest order for its confirmation page
#
#   sample-content.sh add    --site-path <site>   removes earlier samples, then adds a set
#   sample-content.sh remove --site-path <site>   removes every sample, and says what is left
#
# add prints one line per address to look at, VIEW <name> <url>. The samples are marked, so
# remove also finds those of a run that was interrupted. No mail, webhook or outside request is
# sent, and nothing is scheduled that would send one later. The samples are on every list of the site until they are removed: record them under
# `temporary` in run.json before calling add.
#
# Last line: H2BT_SAMPLES_OK posts=<n> products=<n> orders=<n> views=<n>,
# H2BT_SAMPLES_REMOVED removed=<n> left=0, or H2BT_SAMPLES_FAIL reason=<why> (exit 1).
#
set -euo pipefail

usage() {
	cat <<'USAGE'
Usage:
  sample-content.sh add    --site-path <site>
  sample-content.sh remove --site-path <site>

add      Adds sample posts, and products when WooCommerce is active, and prints their addresses.
remove   Removes every sample.
USAGE
}

# A flag that takes a value must be followed by one.
need_value() { [[ $# -ge 2 ]] || { echo "$1 needs a value" >&2; exit 2; }; }

action="${1:-}"
[[ $# -gt 0 ]] && shift
site_path=""
while [[ $# -gt 0 ]]; do
	case "$1" in
		--site-path) need_value "$@"; site_path="$2"; shift 2 ;;
		-h|--help) usage; exit 0 ;;
		*) echo "Unknown argument: $1" >&2; usage >&2; exit 2 ;;
	esac
done

case "$action" in
	add|remove) ;;
	-h|--help) usage; exit 0 ;;
	*) usage >&2; exit 2 ;;
esac
[[ -n "$site_path" && -d "$site_path" ]] || { echo "--site-path must name the Studio site directory" >&2; exit 2; }
command -v studio >/dev/null 2>&1 || { echo "studio CLI not found" >&2; echo "H2BT_SAMPLES_FAIL reason=no-studio"; exit 1; }

site_path="$(cd "$site_path" && pwd)"
template="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/sample-content.php.tmpl"
staged="write-samples-$$.php"
mkdir -p "$site_path/.h2bt"
trap 'rm -f "$site_path/.h2bt/$staged"' EXIT
sed "s/__ACTION__/$action/g" "$template" >"$site_path/.h2bt/$staged"

out="$(cd "$site_path" && studio wp eval-file ".h2bt/$staged" --path="$site_path" 2>&1)" || true

want="H2BT_SAMPLES_OK"
[[ "$action" == "remove" ]] && want="H2BT_SAMPLES_REMOVED"
if grep -q "^$want " <<<"$out"; then
	# Studio can print PHP notices around the script's own lines.
	grep -E '^(VIEW|H2BT_SAMPLES_)' <<<"$out"
	exit 0
fi
printf '%s\n' "$out"
grep -q '^H2BT_SAMPLES_FAIL' <<<"$out" || echo "H2BT_SAMPLES_FAIL reason=no-sentinel"
exit 1
