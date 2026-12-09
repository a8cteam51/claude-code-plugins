#!/usr/bin/env bash
#
# contract-checks.sh — do the plugins in this marketplace agree with the manifest and with each other?
#
# It checks only what a machine can decide: the manifest against the files, each plugin's
# versions, the references between plugins and to each plugin's own files, the symlinks to
# files that plugins share, the syntax of every script, and html-to-block-theme's eval check.
# It needs no secrets, changes nothing, and is what CI runs on every pull request.
#
#   bash scripts/contract-checks.sh [root]
#
# root is the repository to check, by default the one this script is in.
#
# Each line is one check: ok | FAIL | skip, then what was checked, or for a FAIL the file and
# what to change. Last line: CONTRACT_CHECKS_OK, or CONTRACT_CHECKS_FAIL failed=<n> (exit 1).
#
set -u

ROOT="${1:-$(cd "$(dirname "$0")/.." && pwd)}"
if [ ! -d "$ROOT" ]; then
	echo "contract-checks.sh: $ROOT is not a directory" >&2
	exit 2
fi
ROOT="$(cd "$ROOT" && pwd)"
failed=0

ok()   { printf '  ok       %s\n' "$1"; }
bad()  { printf '  FAIL     %s -> %s\n' "$1" "$2"; failed=$((failed + 1)); }
skip() { printf '  skip     %s\n' "$1"; }
have() { command -v "$1" >/dev/null 2>&1; }

tmp="$(mktemp -d "${TMPDIR:-/tmp}/contract-checks.XXXXXX")" || exit 2
trap 'rm -rf "$tmp"' EXIT

# Files under <dir> named <pattern>, without dependencies; one path per line, sorted.
files() {
	[ -d "$1" ] || return 0
	find "$1" -name node_modules -prune -o -name .git -prune -o -type f -name "$2" -print | LC_ALL=C sort
}

# 1-4: the manifest, versions, references and shared files, in one Python program.
if have python3; then
	python3 -I - "$ROOT" >"$tmp/structure.txt" 2>"$tmp/structure.err" <<'PY'
import json
import os
import re
import sys

root = sys.argv[1]


def ok(message):
    print("  ok       " + message)


def fail(message, fix):
    print("  FAIL     %s -> %s" % (message, fix))


def skip(message):
    print("  skip     " + message)


def rel(path):
    return os.path.relpath(path, root)


def read(path):
    with open(path, encoding="utf-8", errors="replace") as handle:
        return handle.read()


def frontmatter(path):
    """Top-level keys of a file's YAML frontmatter, folded to one line each; None without one."""
    lines = read(path).splitlines()
    if not lines or lines[0].strip() != "---":
        return None
    fields, key = {}, None
    for line in lines[1:]:
        if line.strip() == "---":
            return fields
        match = re.match(r"^([A-Za-z0-9_-]+):(.*)$", line)
        if match:
            key, value = match.group(1), match.group(2).strip()
            if value in (">", "|", ">-", "|-", ">+", "|+"):
                value = ""
            if len(value) >= 2 and value[0] == value[-1] and value[0] in "'\"":
                value = value[1:-1]
            fields[key] = value
        elif key and line[:1] in (" ", "\t"):
            fields[key] = (fields[key] + " " + line.strip()).strip()
    return None


def markdown(directory):
    """The markdown that says how things are now. A changelog says how they were, and names files since renamed."""
    found = []
    for base, dirs, names in os.walk(directory):
        dirs[:] = sorted(d for d in dirs if d not in ("node_modules", ".git"))
        found.extend(os.path.join(base, name) for name in sorted(names) if name.endswith(".md") and name != "CHANGELOG.md")
    return found


# 1. The manifest and the files it lists.
print("Manifest")
manifest_file = os.path.join(root, ".claude-plugin", "marketplace.json")
try:
    plugins = json.loads(read(manifest_file))["plugins"]
    if not isinstance(plugins, list) or not all(isinstance(entry, dict) for entry in plugins):
        raise ValueError("plugins is not a list of objects")
except (OSError, ValueError, KeyError, TypeError) as error:
    fail(".claude-plugin/marketplace.json does not parse (%s)" % error, "make it valid JSON with a plugins list")
    sys.exit(0)
ok(".claude-plugin/marketplace.json parses: %d plugins" % len(plugins))

local = {}  # plugin name -> its directory, for every plugin whose source is in this repository
for entry in plugins:
    name, source = entry.get("name"), entry.get("source")
    if not isinstance(name, str) or not name:
        fail(".claude-plugin/marketplace.json: an entry has no name", "give every entry in plugins a name")
        continue
    if name in local:
        fail(".claude-plugin/marketplace.json: %s is listed twice" % name, "remove one of the entries")
        continue
    if not isinstance(source, str):
        skip("%s: its source is not a directory in this repository" % name)
        continue
    directory = os.path.normpath(os.path.join(root, source))
    if not os.path.isdir(directory):
        fail(".claude-plugin/marketplace.json: %s's source %s is not a directory" % (name, source), "correct source, or add the plugin")
        continue
    local[name] = directory

for directory in sorted(os.path.join(root, "plugins", d) for d in os.listdir(os.path.join(root, "plugins"))):
    if os.path.isdir(directory) and directory not in local.values():
        fail("%s is not in .claude-plugin/marketplace.json" % rel(directory), "add an entry for it, or remove the directory")

for entry in plugins:
    name = entry.get("name")
    if name not in local:
        continue
    directory, problems = local[name], 0
    local_manifest = os.path.join(directory, ".claude-plugin", "plugin.json")
    lists = [(".claude-plugin/marketplace.json", entry)]
    if os.path.isfile(local_manifest):
        try:
            plugin_json = json.loads(read(local_manifest))
            if not isinstance(plugin_json, dict):
                raise ValueError("not an object")
        except ValueError as error:
            fail("%s does not parse (%s)" % (rel(local_manifest), error), "make it valid JSON")
            problems += 1
            plugin_json = {}
        if plugin_json and plugin_json.get("name") != name:
            fail("%s: name is %r, marketplace.json has %r" % (rel(local_manifest), plugin_json.get("name"), name), "make the names the same")
            problems += 1
        lists.append((rel(local_manifest), plugin_json))
    listed_skills, listed_commands = set(), set()
    for where, data in lists:
        for kind in ("skills", "commands"):
            paths = data.get(kind, [])
            if isinstance(paths, str):
                paths = [paths]
            for path in paths:
                target = os.path.normpath(os.path.join(directory, path))
                (listed_skills if kind == "skills" else listed_commands).add(target)
                if kind == "commands":
                    if not os.path.isfile(target):
                        fail("%s: %s's command %s does not exist" % (where, name, path), "correct the path, or add %s" % rel(target))
                        problems += 1
                    continue
                skill_file = os.path.join(target, "SKILL.md")
                if not os.path.isfile(skill_file):
                    fail("%s: %s's skill %s has no SKILL.md" % (where, name, path), "correct the path, or add %s" % rel(skill_file))
                    problems += 1
    for target in sorted(listed_skills):
        skill_file = os.path.join(target, "SKILL.md")
        if not os.path.isfile(skill_file):
            continue
        fields = frontmatter(skill_file)
        if fields is None:
            fail("%s has no frontmatter" % rel(skill_file), "start it with --- name and description ---")
            problems += 1
            continue
        for key in ("name", "description"):
            if not fields.get(key):
                fail("%s: frontmatter has no %s" % (rel(skill_file), key), "add %s: to its frontmatter" % key)
                problems += 1
        if fields.get("name") and fields["name"] != os.path.basename(target):
            fail("%s: name is %s, its directory is %s" % (rel(skill_file), fields["name"], os.path.basename(target)), "make them the same")
            problems += 1
    unlisted = []
    skills_dir = os.path.join(directory, "skills")
    if os.path.isdir(skills_dir):
        for child in sorted(os.listdir(skills_dir)):
            target = os.path.join(skills_dir, child)
            if os.path.isfile(os.path.join(target, "SKILL.md")) and target not in listed_skills:
                unlisted.append((target, '"./skills/%s"' % child, "skills"))
    commands_dir = os.path.join(directory, "commands")
    if os.path.isdir(commands_dir):
        for child in sorted(os.listdir(commands_dir)):
            target = os.path.join(commands_dir, child)
            if child.endswith(".md") and os.path.isfile(target) and target not in listed_commands:
                unlisted.append((target, '"./commands/%s"' % child, "commands"))
    for target, path, kind in unlisted:
        fail("%s is not listed in .claude-plugin/marketplace.json" % rel(target), "add %s to %s's %s" % (path, name, kind))
        problems += 1
    if not problems:
        skills = sum(1 for target in listed_skills if os.path.isdir(target))
        commands = sum(1 for target in listed_commands if os.path.isfile(target))
        ok("%s: source, %d skill%s, %d command%s" % (name, skills, "" if skills == 1 else "s", commands, "" if commands == 1 else "s"))

# 2. Every place a plugin states its version, and the two places it is described.
print("Versions and descriptions")
SEMVER = r"v?(\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.+-]+)?)"
for entry in plugins:
    name = entry.get("name")
    if name not in local:
        continue
    directory, want = local[name], entry.get("version")
    if not isinstance(want, str) or not want:
        fail(".claude-plugin/marketplace.json: %s has no version" % name, "add one")
        continue
    seen, problems, same_description = ["marketplace.json"], 0, None
    plugin_json = os.path.join(directory, ".claude-plugin", "plugin.json")
    if os.path.isfile(plugin_json):
        try:
            manifest = json.loads(read(plugin_json))
            have = manifest.get("version")
        except (ValueError, AttributeError):
            manifest, have = {}, None  # reported under Manifest
        # The marketplace shows one description and the installed plugin the other.
        described = manifest.get("description")
        if described is not None and "description" in entry:
            same_description = described == entry["description"]
            if not same_description:
                fail("%s: its description is not the one marketplace.json has for %s" % (rel(plugin_json), name), "make the two the same text")
                problems += 1
        if have is not None:
            seen.append("plugin.json")
            if have != want:
                fail("%s: version %s, marketplace.json has %s" % (rel(plugin_json), have, want), "make the two the same")
                problems += 1
    changelog = os.path.join(directory, "CHANGELOG.md")
    if not os.path.isfile(changelog):
        fail("%s does not exist" % rel(changelog), "add it, with a ## [%s] - YYYY-MM-DD heading" % want)
        problems += 1
    else:
        heading = re.search(r"^##\s+\[?" + SEMVER + r"\]?", read(changelog), re.M)
        seen.append("CHANGELOG.md")
        if not heading:
            fail("%s has no version heading" % rel(changelog), "add ## [%s] - YYYY-MM-DD" % want)
            problems += 1
        elif heading.group(1) != want:
            fail("%s: newest heading is %s, marketplace.json has %s" % (rel(changelog), heading.group(1), want), "add the ## [%s] entry, or correct marketplace.json" % want)
            problems += 1
    status = os.path.join(directory, "STATUS.md")
    if os.path.isfile(status):
        current = re.search(r"\*\*Current version:\*\*\s*`?" + SEMVER, read(status))
        if current:
            seen.append("STATUS.md")
            if current.group(1) != want:
                fail("%s: Current version is %s, marketplace.json has %s" % (rel(status), current.group(1), want), "change it to %s" % want)
                problems += 1
    if not problems:
        ok("%s %s: %s%s" % (name, want, ", ".join(seen), "; one description" if same_description else ""))

# 3. References between plugins, and to a plugin's own files.
print("References")
CHAIN = ("studio-repo-clone", "fig-to-html", "sp-site-design-harness", "html-to-block-theme", "studio-site-delivery")
# Left of the colon, these are not plugins: npm script names in the project template.
NOT_PLUGINS = {"wp-env"}


def components(directory):
    """Names a plugin answers to after its colon: its skills, commands and agents."""
    names = set()
    for kind in ("skills", "commands", "agents"):
        folder = os.path.join(directory, kind)
        if not os.path.isdir(folder):
            continue
        for child in os.listdir(folder):
            path = os.path.join(folder, child)
            if kind == "skills" and os.path.isfile(os.path.join(path, "SKILL.md")):
                names.add(child)
            elif kind != "skills" and child.endswith(".md") and os.path.isfile(path):
                names.add(child[:-3])
                fields = frontmatter(path) or {}
                if fields.get("name"):
                    names.add(fields["name"])
    return names


known = {name: components(directory) for name, directory in local.items()}
reference = re.compile(
    r"(?<![A-Za-z0-9_.@-])([a-z][a-z0-9]*(?:-[a-z0-9]+)+|%s):([A-Za-z0-9][A-Za-z0-9_-]*)"
    % ("|".join(re.escape(name) for name in sorted(local, key=len, reverse=True)) or "(?!)")
)
for plugin in CHAIN:
    if plugin not in local:
        fail("%s is not in .claude-plugin/marketplace.json" % plugin, "correct CHAIN in scripts/contract-checks.sh if it was renamed")
for plugin, folder in [(plugin, local[plugin]) for plugin in CHAIN if plugin in local] + [("the root README", None)]:
    files = markdown(folder) if folder else [os.path.join(root, "README.md")]
    count, problems = 0, 0
    for path in files:
        if not os.path.isfile(path):
            continue
        for number, line in enumerate(read(path).splitlines(), 1):
            for match in reference.finditer(line):
                left, right = match.group(1), match.group(2)
                if left in NOT_PLUGINS:
                    continue
                count += 1
                if left not in known:
                    fail("%s:%d names %s:%s, and there is no plugin %s in marketplace.json" % (rel(path), number, left, right, left), "correct the plugin name")
                    problems += 1
                elif right not in known[left]:
                    fail("%s:%d names %s:%s, and %s has no skill, command or agent %s" % (rel(path), number, left, right, left, right), "correct the name")
                    problems += 1
    if not problems:
        ok("%s: plugin:skill references resolve (%d)" % (plugin, count))

# Paths into the plugin's own directory, in all of its markdown. <plugin-root> is the
# spelling the html-to-block-theme guides use for the same directory.
plugin_path = re.compile(r"(\$\{CLAUDE_PLUGIN_ROOT\}|\$CLAUDE_PLUGIN_ROOT(?![A-Za-z0-9_])|<plugin-root>)(/[A-Za-z0-9._/-]*)?")
continuation = re.compile(r"\s*([A-Za-z0-9._/-]+)")
for name in sorted(local):
    directory, count, problems = local[name], 0, 0
    for path in markdown(directory):
        lines = read(path).splitlines()
        fenced, ticks = False, 0  # in a ``` block; backticks so far in this paragraph
        for index, line in enumerate(lines):
            if line.lstrip().startswith(("```", "~~~")):
                fenced, ticks = not fenced, 0
                continue
            if not line.strip():
                ticks = 0
            for match in plugin_path.finditer(line):
                target, after = match.group(2) or "", line[match.end():match.end() + 1]
                # A path hard-wrapped inside inline code goes on at the start of the next line.
                in_code = not fenced and (ticks + line[:match.start()].count("`")) % 2 == 1
                if target.endswith("/") and not after and index + 1 < len(lines) and in_code:
                    more = continuation.match(lines[index + 1])
                    if more:
                        target += more.group(1)
                        after = lines[index + 1][more.end():more.end() + 1]
                # Up to a placeholder or a glob (<file>, *.md, {a,b}) only the directory is a path.
                if after and after in "<*{[$":
                    target = target[:target.rfind("/") + 1]
                target = target.rstrip(".")
                if target in ("", "/"):
                    continue
                count += 1
                full = os.path.join(directory, target.lstrip("/"))
                exists = os.path.isdir(full) if target.endswith("/") else os.path.exists(full)
                if not exists:
                    fail("%s:%d names %s%s, which is not in %s" % (rel(path), index + 1, match.group(1), target, rel(directory)), "correct the path, or add the file")
                    problems += 1
            if not fenced:
                ticks += line.count("`")
    if count and not problems:
        ok("%s: ${CLAUDE_PLUGIN_ROOT} paths exist (%d)" % (name, count))

# 4. Files that plugins share: one file under shared/, and a symlink to it in each plugin that
# ships it. Installing a plugin copies the file into the symlink's place, but only when the
# symlink is relative and stays inside this repository.
print("Shared files")
plugins_dir = os.path.join(root, "plugins")
shared_dir = os.path.join(root, "shared")
real_root = os.path.realpath(root)
used = {}
links = 0
for plugin in sorted(os.listdir(plugins_dir)):
    plugin_dir = os.path.join(plugins_dir, plugin)
    if not os.path.isdir(plugin_dir):
        continue
    for base, dirs, names in os.walk(plugin_dir):
        dirs[:] = sorted(d for d in dirs if d not in ("node_modules", ".git"))
        for name in sorted(dirs + names):
            path = os.path.join(base, name)
            if not os.path.islink(path):
                continue
            links += 1
            target = os.readlink(path)
            resolved = os.path.realpath(path)
            if os.path.isabs(target):
                fail("%s is a symlink to an absolute path, %s" % (rel(path), target), "make it relative, so that it holds on every machine")
            elif not os.path.exists(resolved):
                fail("%s is a symlink to %s, which is not there" % (rel(path), target), "correct the symlink, or add the file under shared/")
            elif os.path.commonpath([resolved, os.path.realpath(shared_dir)]) == os.path.realpath(shared_dir):
                used.setdefault(resolved, []).append(plugin)
            elif os.path.commonpath([resolved, os.path.realpath(plugin_dir)]) == os.path.realpath(plugin_dir):
                pass  # Inside its own plugin: kept as a symlink when the plugin is installed.
            elif os.path.commonpath([resolved, real_root]) == real_root:
                fail("%s is a symlink into %s" % (rel(path), os.path.relpath(resolved, real_root)), "a file two plugins share goes under shared/, with a symlink in each")
            else:
                fail("%s is a symlink to %s, outside this repository" % (rel(path), target), "installing the plugin leaves such a file out: put it under shared/")
if os.path.isdir(shared_dir):
    for base, dirs, names in os.walk(shared_dir):
        dirs[:] = sorted(dirs)
        for name in sorted(names):
            path = os.path.realpath(os.path.join(base, name))
            # A symlinked folder shares every file in it.
            owners = sorted(set(plugin for target, plugins in used.items() for plugin in plugins if path == target or path.startswith(target + os.sep)))
            if not owners:
                fail("%s is in shared/ and no plugin has a symlink to it" % os.path.relpath(path, real_root), "add the symlink in each plugin that needs it, or remove the file")
            else:
                ok("%s: in %s" % (os.path.relpath(path, real_root), ", ".join(owners)))
if not links and not os.path.isdir(shared_dir):
    ok("no plugin shares a file")
PY
	status=$?
	cat "$tmp/structure.txt"
	count="$(grep -c '^  FAIL ' "$tmp/structure.txt")"
	failed=$((failed + count))
	if [ "$status" -ne 0 ]; then
		bad "the manifest, version, reference and shared-file checks stopped: $(tail -1 "$tmp/structure.err")" "fix scripts/contract-checks.sh, or the file it names"
	fi
else
	bad "python3 is not installed, so the manifest, version, reference and shared-file checks cannot run" "install python3"
fi

# 5. Syntax.
echo "Syntax"
# syntax <label> <list of files> <command...>: run the command on each file, one FAIL per file it rejects.
syntax() {
	local label="$1" list="$2" file n=0 bad_here=0 where error
	shift 2
	while IFS= read -r file; do
		[ -n "$file" ] || continue
		n=$((n + 1))
		if ! "$@" "$file" >"$tmp/syntax.out" 2>&1; then
			# Paths relative to the root. The first line usually holds the line number, the first
			# one that says "error" the reason.
			awk -v root="$ROOT/" '{ while ((i = index($0, root)) > 0) $0 = substr($0, 1, i - 1) substr($0, i + length(root)); print }' \
				"$tmp/syntax.out" >"$tmp/syntax.txt"
			where="$(grep -v '^[[:space:]]*$' "$tmp/syntax.txt" | head -1 | sed 's/^[[:space:]]*//')"
			error="$(grep -i -m 1 'error' "$tmp/syntax.txt" | sed 's/^[[:space:]]*//')"
			[ "$error" = "$where" ] && error=""
			bad "${file#"$ROOT/"}: $label: $where${error:+ $error}" "fix the syntax error"
			bad_here=$((bad_here + 1))
		fi
	done <"$list"
	[ "$bad_here" -eq 0 ] && ok "$label: $n files"
	return 0
}
{ files "$ROOT/plugins" '*.sh'; files "$ROOT/scripts" '*.sh'; files "$ROOT/shared" '*.sh'; } >"$tmp/sh.txt"
syntax "bash -n" "$tmp/sh.txt" "$BASH" -n

: >"$tmp/js.txt"
for dir in "$ROOT"/plugins/*/scripts "$ROOT/shared"; do
	files "$dir" '*.mjs' >>"$tmp/js.txt"
	files "$dir" '*.js' >>"$tmp/js.txt"
done
if have node; then
	syntax "node --check" "$tmp/js.txt" node --check
else
	skip "node --check: node is not installed"
fi

{ files "$ROOT/plugins" '*.py'; files "$ROOT/scripts" '*.py'; files "$ROOT/shared" '*.py'; } >"$tmp/py.txt"
if have python3; then
	# The compiled files go to the temporary folder, not beside the sources.
	syntax "py_compile" "$tmp/py.txt" python3 -I -X pycache_prefix="$tmp/pycache" -m py_compile
fi

{ files "$ROOT/plugins" '*.php'; files "$ROOT/plugins" '*.php.tmpl'; } >"$tmp/php.txt"
if have php; then
	syntax "php -l" "$tmp/php.txt" php -l
else
	skip "php -l: php is not installed ($(grep -c . "$tmp/php.txt") files not checked)"
fi

# 6. html-to-block-theme's eval check, which needs no model and no site.
echo "html-to-block-theme evals"
evals="$ROOT/plugins/html-to-block-theme/evals"
if [ ! -f "$evals/scripts/check.mjs" ]; then
	skip "plugins/html-to-block-theme/evals/scripts/check.mjs does not exist"
elif [ ! -d "$evals/node_modules" ]; then
	skip "node scripts/check.mjs: its dependencies are not installed (npm install in plugins/html-to-block-theme/evals)"
elif ! have node; then
	skip "node scripts/check.mjs: node is not installed"
else
	(cd "$evals" && node scripts/check.mjs) >"$tmp/evals.out" 2>&1
	if [ "$(grep -v '^[[:space:]]*$' "$tmp/evals.out" | tail -1)" = "H2BT_EVAL_CHECK_OK" ]; then
		ok "node scripts/check.mjs: H2BT_EVAL_CHECK_OK"
	else
		bad "plugins/html-to-block-theme/evals: node scripts/check.mjs did not end H2BT_EVAL_CHECK_OK" "run it there and fix what it reports, below"
		sed 's/^/           | /' "$tmp/evals.out"
	fi
fi

echo
if [ "$failed" -eq 0 ]; then
	echo "CONTRACT_CHECKS_OK"
else
	echo "CONTRACT_CHECKS_FAIL failed=$failed"
	exit 1
fi
