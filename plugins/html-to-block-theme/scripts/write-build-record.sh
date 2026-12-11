#!/usr/bin/env bash
#
# write-build-record.sh — put a run's record in the project repository.
#
# A run keeps its records in <site>/.h2bt/, which is on one machine and in no repository. Whoever
# takes the build over on another machine has the theme and none of them. This copies what that
# person reads to <repo>/design/build/, for the run to commit:
#
#   build.json        the run's facts: the plugin's version, the design and the commit it was at,
#                     the theme, the branch and commit the build was at, WordPress's version, each
#                     view's status, whether Kosh's tests ran, and the build's measure when
#                     measure-build.py has written one (<site>/.h2bt/measure.json)
#   report.md         the run's report
#   blueprint.md      the build contract: the target table and the decisions
#   lessons.md        what a later run against this site should know
#   kosh-findings.md  Kosh's findings and what the run did with each
#
# A file the run does not have is left out, and removed from the folder when an earlier record
# held it. Paths in the copies are written from where a reader has them: <repository>/…, <site>/…
# for the Studio site, and ~/… for anything else under the home folder. A path outside all three
# (a temporary folder, say) is copied as it is.
#
#   write-build-record.sh --site-path <site> [--repo <repo>]
#
# --repo is the repository the record goes to. Left out, it is the one the run recorded
# (template.repo in run.json). design/ is not deployed (.deployignore), so the record is not either.
#
# Nothing is committed here. Last line:
#   H2BT_RECORD_OK dir=<repo>/design/build files=<n> built_at=<commit>
#   H2BT_RECORD_FAIL reason=<why>          (exit 1)
#
set -euo pipefail

fail() { echo "H2BT_RECORD_FAIL reason=$1"; exit 1; }

site_path=""
repo=""
while [[ $# -gt 0 ]]; do
	case "$1" in
		--site-path) [[ $# -ge 2 ]] || fail missing-value; site_path="$2"; shift 2 ;;
		--repo) [[ $# -ge 2 ]] || fail missing-value; repo="$2"; shift 2 ;;
		-h|--help) sed -n '3,30p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
		*) fail "unknown-argument" ;;
	esac
done

[[ -n "$site_path" ]] || fail site-path-required
while [[ "$site_path" == */ && "$site_path" != "/" ]]; do site_path="${site_path%/}"; done
records="$site_path/.h2bt"
[[ -f "$records/run.json" ]] || fail no-run-json
[[ -f "$records/report.md" ]] || fail no-report

script_dir="$(cd "$(dirname "$0")" && pwd)"
results="$(python3 "$script_dir/collate-results.py" --site-path "$site_path" 2>/dev/null | tail -1 || true)"

python3 - "$site_path" "$repo" "$script_dir/../.claude-plugin/plugin.json" "$results" <<'PY'
import datetime
import json
import os
import re
import subprocess
import sys

site_path, repo, plugin_json, results = sys.argv[1:5]
records = os.path.join(site_path, '.h2bt')


def fail(reason):
    print('H2BT_RECORD_FAIL reason=%s' % reason)
    sys.exit(1)


def git(*args):
    done = subprocess.run(['git', '-C', repo, *args], capture_output=True, text=True)
    return done.stdout.strip() if done.returncode == 0 else ''


try:
    with open(os.path.join(records, 'run.json'), encoding='utf-8') as handle:
        run = json.load(handle)
except (OSError, ValueError):
    fail('run-json-unreadable')

template = run.get('template') if isinstance(run.get('template'), dict) else {}
recorded_repo = template.get('repo') or ''
repo = repo or recorded_repo
if not repo:
    fail('no-repository')
repo = os.path.realpath(repo)
if not os.path.isdir(repo) or git('rev-parse', '--is-inside-work-tree') != 'true':
    fail('not-a-repository')

try:
    with open(plugin_json, encoding='utf-8') as handle:
        version = json.load(handle).get('version', '')
except (OSError, ValueError):
    version = ''

# Longest first, so that a path inside the repository is not written from the site or the home folder.
home = os.path.expanduser('~')
places = [(os.path.realpath(recorded_repo), '<repository>')] if recorded_repo else []
places += [(repo, '<repository>'), (os.path.realpath(site_path), '<site>'), (site_path, '<site>')]
if home and home != '/':
    places.append((home, '~'))
places = sorted({place for place in places if place[0]}, key=lambda place: -len(place[0]))


def portable(text):
    """Rewrites each known folder where it ends at a path boundary, so that a sibling folder whose name starts the same is left alone."""
    for found, written in places:
        text = re.sub(re.escape(found) + r'(?![A-Za-z0-9_-])', lambda _: written, text)
    return text


def inside(path):
    """A path under the repository, written from it. Any other path is written as portable() does."""
    if not isinstance(path, str) or not path:
        return ''
    for root in {repo, os.path.realpath(recorded_repo) if recorded_repo else repo}:
        real = os.path.realpath(path)
        if real == root or real.startswith(root + os.sep):
            return os.path.relpath(real, root)
    return portable(path)


out = os.path.join(repo, 'design', 'build')
os.makedirs(out, exist_ok=True)
copied = []
for name in ('report.md', 'blueprint.md', 'lessons.md', 'kosh-findings.md'):
    target = os.path.join(out, name)
    try:
        with open(os.path.join(records, name), encoding='utf-8') as handle:
            text = handle.read()
    except OSError:
        if os.path.exists(target):
            os.remove(target)
        continue
    with open(target, 'w', encoding='utf-8') as handle:
        handle.write(portable(text))
    copied.append(name)

design_dir = run.get('design_dir') or ''
design = inside(design_dir)
views = {}
counts = re.match(r'H2BT_RESULTS (.*)$', results or '')
if counts:
    views = {'total' if key == 'views' else key: int(value) for key, value in (pair.split('=') for pair in counts.group(1).split()) if value.isdigit()}
site = run.get('site') if isinstance(run.get('site'), dict) else {}
theme = run.get('theme') if isinstance(run.get('theme'), dict) else {}
kosh = run.get('kosh') if isinstance(run.get('kosh'), dict) else {}
built_at = git('rev-parse', 'HEAD')

record = {
    'format': 1,
    'about': 'The record of the html-to-block-theme run that built this theme, copied from the machine it ran on. This folder is not deployed.',
    'written': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
    'plugin': 'html-to-block-theme',
    'plugin_version': version,
    'source': run.get('source', ''),
    'source_url': run.get('source_url', ''),
    'design': design,
    'design_commit': git('log', '-1', '--format=%H', '--', design) if design and not design.startswith(('<', '~', '/')) else '',
    'phase': run.get('phase', ''),
    'theme': {'slug': theme.get('slug', ''), 'dir': inside(theme.get('dir', ''))},
    'wordpress': site.get('wordpress', ''),
    'branch': git('rev-parse', '--abbrev-ref', 'HEAD'),
    'built_at': built_at,
    'uncommitted': bool(git('status', '--porcelain', '--', '.', ':(exclude)design/build')),
    'views': views,
    'kosh': {'installed': kosh.get('installed'), 'status': kosh.get('status', '')},
    'files': copied,
}
try:
    with open(os.path.join(records, 'measure.json'), encoding='utf-8') as handle:
        measure = json.load(handle)
except (OSError, ValueError):
    measure = None
if isinstance(measure, dict):
    record['measure'] = measure
record = {key: value for key, value in record.items() if value != '' or key in ('design_commit', 'built_at')}
with open(os.path.join(out, 'build.json'), 'w', encoding='utf-8') as handle:
    json.dump(record, handle, indent=2)
    handle.write('\n')

print('H2BT_RECORD_OK dir=%s files=%d built_at=%s' % (out, len(copied) + 1, built_at or 'none'))
PY
