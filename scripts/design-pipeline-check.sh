#!/usr/bin/env bash
#
# design-pipeline-check.sh — is this computer ready to take a design to a block theme?
#
# fig-to-html, sp-site-design-harness, html-to-block-theme and Kosh each check what they need
# when they start, which is hours apart in a real run. This checks all of it at once, before
# the first one starts, and prints the command that puts right each thing that is missing.
# It changes nothing.
#
#   bash design-pipeline-check.sh
#
# Run it from a clone of this repository, or from the copy Claude Code keeps of the marketplace:
#   bash ~/.claude/plugins/marketplaces/a8cteam51-claude-code-plugins/scripts/design-pipeline-check.sh
#
# Each line is one check:  ok | MISSING | OLD | BY HAND, then what was found and what to run.
# Last line: PIPELINE_CHECK_OK, or PIPELINE_CHECK_FAIL missing=<n> (exit 1).
#
set -u

MARKET="a8cteam51-claude-code-plugins"
HERE="$(cd "$(dirname "$0")/.." && pwd)"
MANIFEST="$HERE/.claude-plugin/marketplace.json"
missing=0

ok()      { printf '  ok       %s\n' "$1"; }
bad()     { printf '  MISSING  %s\n           -> %s\n' "$1" "$2"; missing=$((missing + 1)); }
old()     { printf '  OLD      %s\n           -> %s\n' "$1" "$2"; missing=$((missing + 1)); }
note()    { printf '  note     %s\n' "$1"; }
by_hand() { printf '  BY HAND  %s\n' "$1"; }

# at_least <have> <want>: true when version <have> is <want> or later.
at_least() {
	local IFS=.
	local have=($1) want=($2) i h w
	for i in 0 1 2; do
		h=${have[$i]:-0}; w=${want[$i]:-0}
		h=${h%%[!0-9]*}; w=${w%%[!0-9]*}
		[ "${h:-0}" -gt "${w:-0}" ] && return 0
		[ "${h:-0}" -lt "${w:-0}" ] && return 1
	done
	return 0
}

have() { command -v "$1" >/dev/null 2>&1; }

echo "Claude Code"
if have claude; then
	version="$(claude --version 2>/dev/null | awk '{print $1; exit}')"
	if at_least "$version" 2.1.275; then ok "claude $version"; else old "claude $version (the plugins need 2.1.275 or later)" "claude update"; fi
else
	bad "the claude command" "https://claude.com/claude-code"
fi

echo "Plugins"
installed=""
have claude && installed="$(claude plugin list 2>/dev/null | awk '
	{ for (i = 1; i <= NF; i++) if ($i ~ /@/) id = $i }
	$1 == "Version:" { print id " " $2 }')"
# The version the marketplace has now, from this copy of it.
wanted() {
	[ -f "$MANIFEST" ] && have python3 || return 0
	python3 -I -c '
import json, sys
for plugin in json.load(open(sys.argv[1]))["plugins"]:
    if plugin["name"] == sys.argv[2]:
        print(plugin.get("version", ""))' "$MANIFEST" "$1" 2>/dev/null
}
plugin() { # plugin <name> <marketplace, or "any" for a plugin with a marketplace of its own> <needed|optional> <what it is for>
	local id="$1@$2" got want
	if [ "$2" = "any" ]; then
		got="$(printf '%s\n' "$installed" | awk -v name="$1@" 'index($1, name) == 1 { print $2; exit }')"
	else
		got="$(printf '%s\n' "$installed" | awk -v id="$id" '$1 == id { print $2; exit }')"
	fi
	want=""; [ "$2" = "$MARKET" ] && want="$(wanted "$1")"
	if [ -z "$got" ]; then
		local how="claude plugin install $id"
		[ "$2" = "any" ] && how="claude plugin install $1 --marketplace a8cteam51/$1"
		if [ "$3" = "optional" ]; then note "$1 is not installed ($4) -> $how"; else bad "$1 ($4)" "$how"; fi
	elif [ -n "$want" ] && ! at_least "$got" "$want"; then
		old "$1 $got (the marketplace has $want)" "claude plugin update $id"
	else
		ok "$1 $got"
	fi
}
if have git && { [ -d "$HERE/.git" ] || [ -f "$HERE/.git" ]; }; then
	local_head="$(git -C "$HERE" rev-parse HEAD 2>/dev/null)"
	remote_head="$(git -C "$HERE" ls-remote origin HEAD 2>/dev/null | awk '{print $1; exit}')"
	if [ -n "$remote_head" ] && [ "$local_head" != "$remote_head" ] && ! git -C "$HERE" merge-base --is-ancestor "$remote_head" HEAD 2>/dev/null; then
		old "this copy of the marketplace is behind GitHub, so the versions below may be old too" "claude plugin marketplace update $MARKET"
	fi
fi
plugin studio-repo-clone "$MARKET" needed "puts a repository in a Studio site as its wp-content"
plugin fig-to-html "$MARKET" needed "a Figma .fig file to HTML"
plugin html-to-block-theme "$MARKET" needed "HTML to a block theme"
plugin sp-site-design-harness "$MARKET" optional "only to design a site from a brief, with no Figma file"
plugin studio-site-delivery "$MARKET" optional "only to move the built site's content to a new, empty site afterwards"
plugin kosh any optional "fig-to-html and sp-site-design-harness test and fix their pages with it, and html-to-block-theme its build; without it each ends at its report, untested"

# A run starts Kosh's tests by itself, and Claude Code asks before it may, unless a rule allows it.
if printf '%s\n' "$installed" | grep -q '^kosh@'; then
	# permissions.allow of every settings file together; a deny or ask rule for the same skill wins.
	rules=0
	have python3 && python3 -I -c '
import json, sys
allow, held = set(), set()
for path in sys.argv[1:]:
    try:
        permissions = json.load(open(path)).get("permissions") or {}
    except (OSError, ValueError, AttributeError):
        continue
    if not isinstance(permissions, dict):
        continue
    allow.update(rule for rule in permissions.get("allow") or [] if isinstance(rule, str))
    for key in ("deny", "ask"):
        held.update(rule for rule in permissions.get(key) or [] if isinstance(rule, str))
def covered(rules, skill):
    return bool(rules & {"Skill", "Skill(kosh:*)", "Skill(%s)" % skill})
skills = ("kosh:functional-design", "kosh:a11y")
sys.exit(0 if all(covered(allow, skill) and not covered(held, skill) for skill in skills) else 1)
' "$HOME/.claude/settings.json" "$HOME/.claude/settings.local.json" .claude/settings.json .claude/settings.local.json && rules=1
	if [ "$rules" -eq 1 ]; then
		ok "a rule lets a run start Kosh's tests without asking"
	else
		note 'no rule lets a run start Kosh'"'"'s tests without asking. In auto mode none is needed. Otherwise answer the prompt at the start of a run so it does not ask again, or add "Skill(kosh:functional-design)" and "Skill(kosh:a11y)" to permissions.allow in ~/.claude/settings.json'
	fi
fi

echo "Tools"
if have studio; then ok "studio $(studio --version 2>/dev/null | tail -1)"; else bad "the studio command (WordPress Studio)" "https://developer.wordpress.com/studio/"; fi
if have claude && claude mcp get wordpress-studio >/dev/null 2>&1; then ok "Studio's MCP server is registered"; else bad "Studio's MCP server" "claude mcp add --scope user wordpress-studio -- studio mcp"; fi
if have node; then
	version="$(node --version | sed 's/^v//')"
	if at_least "$version" 22.15.0; then ok "node $version"; else old "node $version (fig-to-html needs 22.15 or later)" "install Node 22.15 or later"; fi
else
	bad "node" "install Node 22.15 or later"
fi
for tool in python3 unzip git; do
	if have "$tool"; then ok "$tool"; else bad "$tool" "install $tool"; fi
done
if have gh; then ok "gh"; else note "gh is not installed (html-to-block-theme then reads GitHub's public API)"; fi

browser=""
for candidate in "${CHROME_PATH:-}" \
	"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
	"/Applications/Chromium.app/Contents/MacOS/Chromium" \
	"/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge" \
	"/Applications/Brave Browser.app/Contents/MacOS/Brave Browser"; do
	[ -n "$candidate" ] && [ -x "$candidate" ] && { browser="$candidate"; break; }
done
if [ -z "$browser" ]; then
	for name in google-chrome google-chrome-stable chromium chromium-browser microsoft-edge microsoft-edge-stable brave-browser; do
		have "$name" && { browser="$(command -v "$name")"; break; }
	done
fi
if [ -n "$browser" ]; then ok "a browser fig-to-html can draw frames with: $browser"; else bad "Chrome, Chromium, Edge or Brave (fig-to-html draws each frame's picture with one)" "install one, or set CHROME_PATH"; fi
if [ -x "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" ] || have google-chrome || have google-chrome-stable; then
	ok "Google Chrome, for the Claude in Chrome extension"
else
	bad "Google Chrome (html-to-block-theme compares in it, through the Claude in Chrome extension)" "install Google Chrome"
fi

echo "What only you can check"
by_hand "The Claude in Chrome extension is installed, connected to the session, and allowed on localhost and 127.0.0.1."
by_hand "The session that runs html-to-block-theme is on the model its README names (/model)."
by_hand "A repository made before December 2026 has no rule keeping design/ out of a deploy. The plugins add it on first use: commit it."

echo
if [ "$missing" -eq 0 ]; then
	echo "PIPELINE_CHECK_OK"
else
	echo "PIPELINE_CHECK_FAIL missing=$missing"
	exit 1
fi
