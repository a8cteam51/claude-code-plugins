#!/usr/bin/env bash
#
# push-history.sh — replaces the history of a repository that was just created for a site with
# the local repository's, so the site's repository starts with the build.
#
#   push-history.sh --repo <dir> --remote <owner/name> --branch <build branch> [--carry <path>]... [--write]
#
# It is for a repository made moments ago (by `team51 wpcom:create-site`): it refuses one with a
# branch other than trunk, an open pull request, or more than a few commits. Dependabot's branches
# and pull requests are the exception: Dependabot opens them within minutes of the creation. They
# are listed, since they are made against the history the push replaces. Without --write it
# changes nothing and prints what the push would replace: the remote trunk's commits, and the
# files that are only on the remote. --carry names a path of the remote's trunk (a file or a
# folder, such as the agent context files the create command adds) to keep: with --write it is
# committed onto the build branch first. Then local trunk is moved to the build branch and
# force-pushed over the remote's trunk, with a lease on the commit the dry run saw.
#
# The last line is PUSH_DRY_RUN ..., PUSH_OK ... or PUSH_FAIL reason=<why>.
#
set -euo pipefail

# A repository with more commits than this on trunk has history of its own, not just what its
# creation added (the template's commit, the filled-in placeholders, the agent context files).
MAX_REMOTE_COMMITS=10

usage() {
	cat <<'EOF'
Usage: push-history.sh --repo <dir> --remote <owner/name> --branch <build branch> [--carry <path>]... [--write]

Replaces the trunk of a repository that was just created for the site with the local
build: local trunk moves to --branch and is force-pushed. Without --write it changes
nothing and prints what would be replaced. --carry keeps a path of the remote's trunk,
committed onto --branch before the push.

Last line: PUSH_DRY_RUN ..., PUSH_OK ... or PUSH_FAIL reason=<why>.
EOF
}

need_value() { [[ $# -ge 2 ]] || { echo "$1 needs a value" >&2; exit 2; }; }
fail() { echo "PUSH_FAIL reason=$1${2:+ $2}"; exit 1; }

repo=""
remote=""
branch=""
carry=()
write=false
while [[ $# -gt 0 ]]; do
	case "$1" in
		--repo) need_value "$@"; repo="$2"; shift 2 ;;
		--remote) need_value "$@"; remote="$2"; shift 2 ;;
		--branch) need_value "$@"; branch="$2"; shift 2 ;;
		--carry) need_value "$@"; carry+=("$2"); shift 2 ;;
		--write) write=true; shift ;;
		-h|--help) usage; exit 0 ;;
		*) echo "Unknown argument: $1" >&2; usage >&2; exit 2 ;;
	esac
done
[[ -n "$repo" && -n "$remote" && -n "$branch" ]] || { echo "--repo, --remote and --branch are required." >&2; usage >&2; exit 2; }
[[ "$remote" =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ ]] || { echo "--remote must be owner/name: $remote" >&2; exit 2; }
for path in ${carry[@]+"${carry[@]}"}; do
	[[ "$path" != /* && "$path" != *..* ]] || { echo "--carry takes a path inside the repository: $path" >&2; exit 2; }
done

command -v gh >/dev/null || fail no-gh "the GitHub CLI is needed"
git -C "$repo" rev-parse --is-inside-work-tree >/dev/null 2>&1 || fail not-a-repo "$repo"
repo="$(git -C "$repo" rev-parse --show-toplevel)"
g() { git -C "$repo" "$@"; }

[[ -z "$(g status --porcelain)" ]] || fail not-clean "$repo has uncommitted changes: commit or discard them first"
g rev-parse --verify --quiet "refs/heads/$branch" >/dev/null || fail no-branch "$branch"
g rev-parse --verify --quiet refs/heads/trunk >/dev/null || fail no-trunk "the local repository has no trunk branch"
g merge-base --is-ancestor trunk "$branch" || fail trunk-not-ancestor "local trunk is not part of $branch's history: the push would lose its commits"
current="$(g symbolic-ref --quiet --short HEAD || true)"
[[ "$current" != trunk || "$branch" == trunk ]] || fail on-trunk "check out $branch first: trunk is moved to it"

# The remote: the repository the site was created with, and nothing done in it since.
default_branch="$(gh api "repos/$remote" --jq .default_branch 2>/dev/null)" || fail remote-not-found "$remote (or gh is not signed in to it)"
[[ "$default_branch" == trunk ]] || fail remote-default-branch "$remote's default branch is $default_branch, not trunk"
branches="$(gh api "repos/$remote/branches" --paginate --jq '.[].name')"
dependabot_branches="$(grep -E '^dependabot/' <<<"$branches" || true)"
others="$(grep -vx trunk <<<"$branches" | grep -vE '^dependabot/' || true)"
[[ -z "$others" ]] || fail remote-has-branches "$remote has $(grep -c . <<<"$others") branch(es) besides trunk ($(head -3 <<<"$others" | tr '\n' ' ')...): its history is not just its creation's"
prs="$(gh pr list -R "$remote" --state open --json number,author --jq '[.[] | select(.author.login != "app/dependabot")] | length')"
[[ "$prs" == 0 ]] || fail remote-has-prs "$remote has $prs open pull request(s) not from Dependabot"
dependabot_prs="$(gh pr list -R "$remote" --state open --json number,title,author --jq '.[] | select(.author.login == "app/dependabot") | "DEPENDABOT_PR #\(.number) \(.title)"')"
remote_commits="$(gh api "repos/$remote/commits?sha=trunk&per_page=100" --jq 'length')"
(( remote_commits <= MAX_REMOTE_COMMITS )) || fail remote-has-history "$remote's trunk has $remote_commits commits; this is for a repository created moments ago"

protocol="$(gh config get git_protocol -h github.com 2>/dev/null || true)"
if [[ "$protocol" == ssh ]]; then url="git@github.com:$remote.git"; else url="https://github.com/$remote.git"; fi
existing="$(g remote get-url origin 2>/dev/null || true)"
if [[ -n "$existing" ]]; then
	norm() { sed -E 's#^(https://github\.com/|git@github\.com:)##; s#\.git$##' <<<"$1"; }
	[[ "$(norm "$existing")" == "$remote" ]] || fail origin-taken "the remote origin points at $existing: rename it (git remote rename origin template) and run again"
	url="$existing"
fi

# The remote's trunk, fetched under a ref of this script's own, to see what the push replaces.
ref="refs/studio-site-delivery/remote-trunk"
cleanup() { g update-ref -d "$ref" 2>/dev/null || true; }
trap cleanup EXIT
g fetch --quiet --no-tags "$url" "+refs/heads/trunk:$ref" || fail fetch-failed "$url"
remote_sha="$(g rev-parse "$ref")"

echo "REMOTE $remote trunk=$remote_sha commits=$remote_commits"
g log --format='REPLACE %h %s' "$ref"
remote_only="$(comm -23 <(g ls-tree -r --name-only "$ref" | sort) <(g ls-tree -r --name-only "$branch" | sort))"
while IFS= read -r file; do
	[[ -n "$file" ]] || continue
	kept=""
	for path in ${carry[@]+"${carry[@]}"}; do
		[[ "$file" == "$path" || "$file" == "${path%/}/"* ]] && kept=" (carried)"
	done
	echo "REMOTE_ONLY $file$kept"
done <<<"$remote_only"
# A carried path that the build also has is replaced by the remote's copy: show each file that differs.
for path in ${carry[@]+"${carry[@]}"}; do
	while IFS= read -r file; do
		[[ -n "$file" ]] && echo "CARRY_REPLACES $file (the build's copy is replaced by $remote's)"
	done < <(g diff --name-only --diff-filter=M "$branch" "$ref" -- "$path")
done
[[ -z "$dependabot_branches" ]] || sed 's/^/DEPENDABOT_BRANCH /' <<<"$dependabot_branches"
[[ -z "$dependabot_prs" ]] || printf '%s\n' "$dependabot_prs"
for path in ${carry[@]+"${carry[@]}"}; do
	[[ -n "$(g ls-tree -r --name-only "$ref" -- "$path")" ]] || fail carry-not-found "$path is not on $remote's trunk"
done
local_commits="$(g rev-list --count "$branch")"

if [[ "$write" != true ]]; then
	echo "PUSH_DRY_RUN remote=$remote remote_trunk=${remote_sha:0:12} remote_commits=$remote_commits local_commits=$local_commits remote_only=$(grep -c . <<<"$remote_only" || true) carry=${#carry[@]} dependabot_prs=$(grep -c . <<<"$dependabot_prs" || true)"
	exit 0
fi

# The paths to keep, committed onto the build branch.
if [[ ${#carry[@]} -gt 0 ]]; then
	[[ "$current" == "$branch" ]] || fail not-on-branch "check out $branch to carry files onto it"
	g checkout "$ref" -- "${carry[@]}"
	if [[ -n "$(g status --porcelain)" ]]; then
		g commit --quiet -m "chore -- keep the files the repository was created with" -m "Carried from the first trunk of $remote: ${carry[*]}"
		echo "CARRIED $(g rev-parse --short HEAD) ${carry[*]}"
		local_commits="$(g rev-list --count "$branch")"
	fi
fi

[[ -n "$existing" ]] || g remote add origin "$url"
g branch -f trunk "$branch"
g push --force-with-lease="trunk:$remote_sha" origin trunk:trunk 2>&1 | sed 's/^/  /' || fail push-failed "the push was refused; nothing on $remote changed if the lease failed"
pushed="$(g ls-remote origin refs/heads/trunk | cut -f1)"
[[ "$pushed" == "$(g rev-parse trunk)" ]] || fail push-not-seen "$remote's trunk is $pushed, local trunk is $(g rev-parse trunk)"
g fetch --quiet origin trunk 2>/dev/null || true
echo "PUSH_OK remote=$remote trunk=$(g rev-parse --short trunk) commits=$local_commits replaced=${remote_sha:0:12}"
