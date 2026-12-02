#!/usr/bin/env bash
#
# kosh-status.sh — say whether the kosh QA plugin is installed, from Claude Code's own list.
#
# Last line: H2BT_KOSH status=<enabled|disabled> id=<id> version=<version>, H2BT_KOSH status=absent,
# or H2BT_KOSH_FAIL reason=<no-claude-cli|list-failed|not-json> (exit 1).
#
set -euo pipefail

usage() {
	cat <<'EOF'
Usage:
  kosh-status.sh [--json-file <file>]

Reads `claude plugin list --json` and prints what it says about a plugin named kosh, from
any marketplace. With --json-file it reads a saved copy of that list instead.

It does not say whether the session that runs it has kosh loaded: a plugin installed after
a session started is in this list and not in that session. The session's skill list says
that (references/kosh-guide.md).
EOF
}

need_value() { [[ $# -ge 2 ]] || { echo "$1 needs a value" >&2; exit 2; }; }

json_file=""
while [[ $# -gt 0 ]]; do
	case "$1" in
		--json-file) need_value "$@"; json_file="$2"; shift 2 ;;
		-h|--help) usage; exit 0 ;;
		*) echo "Unknown argument: $1" >&2; usage >&2; exit 2 ;;
	esac
done

command -v python3 >/dev/null 2>&1 || { echo "python3 not found" >&2; exit 2; }

if [[ -n "$json_file" ]]; then
	[[ -f "$json_file" ]] || { echo "--json-file must name a file" >&2; exit 2; }
	list="$(cat "$json_file")"
else
	command -v claude >/dev/null 2>&1 || { echo "claude CLI not found" >&2; echo "H2BT_KOSH_FAIL reason=no-claude-cli"; exit 1; }
	list="$(claude plugin list --json 2>/dev/null)" || { echo "claude plugin list --json failed" >&2; echo "H2BT_KOSH_FAIL reason=list-failed"; exit 1; }
fi

printf '%s' "$list" | python3 -c '
import json
import sys

raw = sys.stdin.read()
decoder = json.JSONDecoder()
plugins = None
# The CLI can print notices around the list: it is the first array of objects that is not empty.
for start, char in enumerate(raw):
    if char != "[":
        continue
    try:
        value, _ = decoder.raw_decode(raw, start)
    except ValueError:
        continue
    if isinstance(value, list) and all(isinstance(item, dict) for item in value):
        plugins = value
        if value:
            break
if not isinstance(plugins, list):
    print("H2BT_KOSH_FAIL reason=not-json")
    sys.exit(1)

found = [p for p in plugins if isinstance(p, dict) and str(p.get("id", "")).split("@")[0] == "kosh"]
if not found:
    print("H2BT_KOSH status=absent")
    sys.exit(0)

# One plugin can be listed once per scope: it is there when any of them is enabled.
found.sort(key=lambda p: not p.get("enabled"))
plugin = found[0]
status = "enabled" if plugin.get("enabled") else "disabled"
print("H2BT_KOSH status=%s id=%s version=%s" % (status, plugin.get("id"), plugin.get("version") or "unknown"))
'
