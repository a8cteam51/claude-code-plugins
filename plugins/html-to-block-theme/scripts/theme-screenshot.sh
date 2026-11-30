#!/usr/bin/env bash
#
# theme-screenshot.sh — save the first screen of a built site as the theme's screenshot.png.
#
# WordPress shows <theme>/screenshot.png as the theme's tile under Appearance > Themes, at
# four wide by three high. This loads the page in headless Chrome at 1200 by 900 and scale 1,
# signed out (a new profile, so no admin bar) and with reduced motion asked for, and writes
# what it draws to <theme-dir>/screenshot.png. It replaces a screenshot that is there only
# once the new one has been written and measured.
#
#   theme-screenshot.sh --url <home-url> --theme-dir <theme-dir> [--wait <seconds>]
#
# --wait is how long Chrome waits for the page to finish loading before it draws it anyway
# (default 10). Chrome is $H2BT_CHROME, or Google Chrome or Chromium where they usually are.
#
# It does not judge the picture: open the file and look at it.
#
# Last line: H2BT_SCREENSHOT_OK path=<file> size=1200x900, or H2BT_SCREENSHOT_FAIL reason=... (exit 1).
#
set -euo pipefail

usage() {
	cat <<'EOF'
Usage:
  theme-screenshot.sh --url <home-url> --theme-dir <theme-dir> [--wait <seconds>]

Writes <theme-dir>/screenshot.png: the first 1200 by 900 of the page, signed out, at scale 1.
EOF
}

need_value() { [[ $# -ge 2 ]] || { echo "$1 needs a value" >&2; exit 2; }; }

url=""
theme_dir=""
wait_seconds=10
while [[ $# -gt 0 ]]; do
	case "$1" in
		--url) need_value "$@"; url="$2"; shift 2 ;;
		--theme-dir) need_value "$@"; theme_dir="$2"; shift 2 ;;
		--wait) need_value "$@"; wait_seconds="$2"; shift 2 ;;
		-h|--help) usage; exit 0 ;;
		*) echo "Unknown argument: $1" >&2; usage >&2; exit 2 ;;
	esac
done

fail() { # fail <reason, no spaces> <message>
	echo "$2" >&2
	echo "H2BT_SCREENSHOT_FAIL reason=$1"
	exit 1
}

[[ "$url" =~ ^https?:// ]] || { echo "--url must be the site's address, starting http:// or https://" >&2; usage >&2; exit 2; }
[[ -n "$theme_dir" && -f "$theme_dir/style.css" ]] || { echo "--theme-dir must name the theme's directory, the one that holds style.css" >&2; exit 2; }
[[ "$wait_seconds" =~ ^[1-9][0-9]*$ ]] || { echo "--wait must be a whole number of seconds" >&2; exit 2; }
# Without this, set -e ends the script at a command that fails with no last line.
trap 'fail command-failed "theme-screenshot.sh: a command failed at line $LINENO"' ERR
command -v python3 >/dev/null 2>&1 || fail no-python3 "python3 is needed to measure the image"
command -v curl >/dev/null 2>&1 || fail no-curl "curl is needed to check the page before drawing it"

chrome="${H2BT_CHROME:-}"
if [[ -z "$chrome" ]]; then
	for candidate in \
		"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
		"/Applications/Chromium.app/Contents/MacOS/Chromium" \
		"$(command -v google-chrome 2>/dev/null || true)" \
		"$(command -v chromium 2>/dev/null || true)"; do
		if [[ -n "$candidate" && -x "$candidate" ]]; then
			chrome="$candidate"
			break
		fi
	done
fi
[[ -n "$chrome" && -x "$chrome" ]] || fail no-chrome "no Chrome found: set H2BT_CHROME to its executable"

# ./ keeps cd from reading a leading dash as an option, and from looking in CDPATH.
[[ "$theme_dir" == /* ]] || theme_dir="./$theme_dir"
theme_dir="$(cd "$theme_dir" && pwd)"

chrome_pid=""
stop_chrome() {
	[[ -n "$chrome_pid" ]] || return 0
	kill "$chrome_pid" 2>/dev/null || true
	local spent=0
	while kill -0 "$chrome_pid" 2>/dev/null && [[ "$spent" -lt 2 ]]; do
		sleep 1 || true
		spent=$((spent + 1))
	done
	kill -9 "$chrome_pid" 2>/dev/null || true
	wait "$chrome_pid" 2>/dev/null || true
	chrome_pid=""
}

work="$(mktemp -d)"
cleanup() {
	trap '' INT TERM HUP
	stop_chrome
	rm -rf "$work" || true
}
trap cleanup EXIT
trap 'fail interrupted "stopped by a signal before the screenshot was written"' INT TERM HUP

site_of() { # the scheme://host:port of an address, in lower case, without a login or a default port
	local address scheme host
	address="$(printf '%s' "$1" | tr '[:upper:]' '[:lower:]')"
	scheme="${address%%://*}"
	host="${address#*://}"
	host="${host%%[/?#]*}"
	host="${host##*@}"
	case "$scheme:$host" in
		http:*:80) host="${host%:80}" ;;
		https:*:443) host="${host%:443}" ;;
	esac
	printf '%s://%s' "$scheme" "$host"
}

# Only a pre-check of a local page: -k so a site whose certificate only the keychain trusts still answers, -g so [] and {} in a query are sent as written.
answer="$(curl -gksS -L --max-time 60 -o "$work/page.html" -w '%{http_code} %{url_effective}' "$url" 2>"$work/curl.err" || true)"
status="${answer%% *}"
final="${answer#* }"
asked_site="$(site_of "$url")"
final_site="$(site_of "$final")"
if [[ "$final" == *://* && "$final_site" != "$asked_site" ]]; then
	if [[ "${final_site#*://}" == "${asked_site#*://}" ]]; then
		fail redirected "the site answers at $final, under another scheme: pass that address"
	fi
	fail redirected "the page redirects to another site, $final: a screenshot of it would not show the theme; pass the address the site itself answers at"
fi
[[ "$status" =~ ^2 ]] || fail page-status "the page answered ${status:-nothing} ($(tr -d '\n' < "$work/curl.err")): a screenshot of it would not show the theme"
grep -q '[^[:space:]]' "$work/page.html" 2>/dev/null || fail empty-page "the page answered $status with nothing in it: fix the site, then take the screenshot"
if grep -q -E '<b>(Fatal|Parse) error</b>|<b>(Warning|Notice|Deprecated)</b>:|There has been a critical error' "$work/page.html"; then
	fail page-error "the page prints a PHP error, warning or notice: fix the site, then take the screenshot"
fi

"$chrome" --headless=new --disable-gpu --hide-scrollbars --no-first-run --no-default-browser-check \
	--user-data-dir="$work/profile" --force-device-scale-factor=1 --force-prefers-reduced-motion \
	--window-size=1200,900 --timeout="$((wait_seconds * 1000))" \
	--screenshot="$work/screenshot.png" "$url" >"$work/chrome.log" 2>&1 &
chrome_pid=$!
limit=$((wait_seconds + 30))
elapsed=0
while kill -0 "$chrome_pid" 2>/dev/null && [[ "$elapsed" -lt "$limit" ]]; do
	sleep 1 || true
	elapsed=$((elapsed + 1))
done
if kill -0 "$chrome_pid" 2>/dev/null; then
	stop_chrome
	fail chrome-timeout "Chrome had not drawn the page after ${limit}s"
fi
wait "$chrome_pid" 2>/dev/null || true
chrome_pid=""
[[ -s "$work/screenshot.png" ]] || fail no-image "Chrome wrote no image: $(tail -3 "$work/chrome.log" | tr '\n' ' ')"

size="$(python3 -I - "$work/screenshot.png" <<'PY'
import struct, sys
with open(sys.argv[1], 'rb') as handle:
    image = handle.read()
if image[:8] != b'\x89PNG\r\n\x1a\n' or image[12:16] != b'IHDR':
    print('not-png')
elif image[-12:] != b'\x00\x00\x00\x00IEND\xaeB\x60\x82':
    print('cut-short')
else:
    print('%dx%d' % struct.unpack('>II', image[16:24]))
PY
)"
[[ "$size" != "cut-short" ]] || fail incomplete-image "Chrome stopped before the image was whole: $(tail -3 "$work/chrome.log" | tr '\n' ' ')"
[[ "$size" == "1200x900" ]] || fail wrong-size "Chrome drew ${size}, not 1200x900"

mv "$work/screenshot.png" "$theme_dir/screenshot.png" || fail not-written "could not write $theme_dir/screenshot.png"
echo "H2BT_SCREENSHOT_OK path=$theme_dir/screenshot.png size=$size"
