#!/usr/bin/env bash
#
# store-inventory.sh — what a live store's extensions print through WooCommerce's classic
# templates, on a Studio site that holds a copy of the store.
#
# A block cart and checkout run none of the classic cart and checkout templates' hooks, and
# block product pages run some of the others. What an extension or the old theme prints there
# goes without a word when the theme is replaced. This lists it before that.
#
#   store-inventory.sh --site-path <site>
#
# It reads, and changes nothing on the site. With no copy of the store, whoever has access to
# the host runs the PHP file beside this script there, as it is:
#   wp eval-file store-inventory.php
#
# The lines it prints are explained at the top of store-inventory.php. The last one is
# H2BT_STORE_OK woocommerce=<v> compatible=<n> incompatible=<n> uncertain=<n> gone=<n> runs=<n>
# kept=<n> depends=<n> fields=<n>, or H2BT_STORE_FAIL reason=<why> (exit 1).
#
set -euo pipefail

usage() { echo "Usage: store-inventory.sh --site-path <site>"; }

# A flag that takes a value must be followed by one.
need_value() { [[ $# -ge 2 ]] || { echo "$1 needs a value" >&2; exit 2; }; }

site_path=""
while [[ $# -gt 0 ]]; do
	case "$1" in
		--site-path) need_value "$@"; site_path="$2"; shift 2 ;;
		-h|--help) usage; exit 0 ;;
		*) echo "Unknown argument: $1" >&2; usage >&2; exit 2 ;;
	esac
done
[[ -n "$site_path" && -d "$site_path" ]] || { echo "--site-path must name the Studio site directory" >&2; exit 2; }
command -v studio >/dev/null 2>&1 || { echo "studio CLI not found" >&2; echo "H2BT_STORE_FAIL reason=no-studio"; exit 1; }

site_path="$(cd "$site_path" && pwd)"
staged="read-store-$$.php"
made_dir=""
[[ -d "$site_path/.h2bt" ]] || { mkdir "$site_path/.h2bt"; made_dir=1; }
trap 'rm -f "$site_path/.h2bt/$staged"; [[ -z "$made_dir" ]] || rmdir "$site_path/.h2bt" 2>/dev/null || true' EXIT
cp "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/store-inventory.php" "$site_path/.h2bt/$staged"

out="$(cd "$site_path" && studio wp eval-file ".h2bt/$staged" --path="$site_path" 2>&1)" || true

if grep -q '^H2BT_STORE_OK ' <<<"$out"; then
	# Studio can print PHP notices around the script's own lines.
	grep -E '^(PAGE|PLUGIN|HOOK|FIELDS|H2BT_STORE_OK) ' <<<"$out"
	exit 0
fi
printf '%s\n' "$out"
grep -q '^H2BT_STORE_FAIL' <<<"$out" || echo "H2BT_STORE_FAIL reason=no-sentinel"
exit 1
