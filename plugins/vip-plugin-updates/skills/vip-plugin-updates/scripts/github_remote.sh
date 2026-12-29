#!/usr/bin/env bash
# Sourced, not run: which GitHub host a remote is on, and whether gh can read the repo there. bash 3.2 safe.

# Sets GITHUB_HOST and GITHUB_REPO (owner/repo) from a remote URL; returns 1 for a local path.
parse_github_remote() {
  local url="$1" rest via_ssh="" resolved
  GITHUB_HOST=""; GITHUB_REPO=""
  case "$url" in
    ssh://*|git+ssh://*) rest="${url#*://}"; via_ssh="1";;
    https://*|http://*|git://*) rest="${url#*://}";;
    *://*|/*|.*) return 1;;
    *:*) rest="${url%%:*}/${url#*:}"; via_ssh="1";;
    *) return 1;;
  esac

  GITHUB_HOST="${rest%%/*}"
  GITHUB_HOST="${GITHUB_HOST##*@}"
  GITHUB_HOST="${GITHUB_HOST%%:*}"
  # An SSH URL may carry an alias from ~/.ssh/config, which gh --hostname does not know. Aliases are case-sensitive.
  if [ -n "$via_ssh" ] && [ "$GITHUB_HOST" != "github.com" ] && command -v ssh >/dev/null 2>&1; then
    resolved="$(ssh -G -- "$GITHUB_HOST" 2>/dev/null | awk '$1 == "hostname" { print $2; exit }' || true)"
    [ -n "$resolved" ] && GITHUB_HOST="$resolved"
  fi
  GITHUB_HOST="$(printf '%s' "$GITHUB_HOST" | tr 'A-Z' 'a-z')"
  case "$GITHUB_HOST" in ssh.github.com|www.github.com) GITHUB_HOST="github.com";; esac

  rest="${rest#*/}"
  while [ "$rest" != "${rest#/}" ]; do rest="${rest#/}"; done
  rest="${rest%/}"
  GITHUB_REPO="${rest%.git}"
  case "$GITHUB_REPO" in
    */*/*|/*|*/) ;;
    */*) [ -n "$GITHUB_HOST" ] && return 0;;
  esac
  GITHUB_HOST=""; GITHUB_REPO=""
  return 1
}

# Sets GITHUB_DEFAULT_BRANCH, GITHUB_ARCHIVED, GITHUB_DESCRIPTION and the canonical GITHUB_REPO, or returns 1 with GITHUB_ERROR set.
read_github_repo() {
  local out errors
  GITHUB_DEFAULT_BRANCH=""; GITHUB_ARCHIVED=""; GITHUB_DESCRIPTION=""; GITHUB_ERROR=""
  if ! command -v gh >/dev/null 2>&1; then
    GITHUB_ERROR="gh not found (brew install gh)"
    return 1
  fi
  errors="$(mktemp)"
  if out="$(gh api --hostname "$GITHUB_HOST" "repos/$GITHUB_REPO" --jq '"\(.full_name) \(.default_branch) \(.archived) \(.description // "")"' 2>"$errors")"; then
    read -r GITHUB_REPO GITHUB_DEFAULT_BRANCH GITHUB_ARCHIVED GITHUB_DESCRIPTION <<REPO
$out
REPO
    rm -f "$errors"
    return 0
  fi
  GITHUB_ERROR="$(grep -v '^[[:space:]]*$' "$errors" | head -n1 || true)"
  GITHUB_ERROR="${GITHUB_ERROR#gh: }"
  rm -f "$errors"
  return 1
}

explain_github_archived() {
  {
    echo "$GITHUB_REPO on $GITHUB_HOST is archived, so nothing can be pushed there."
    [ -z "$GITHUB_DESCRIPTION" ] || echo "  Its description: $GITHUB_DESCRIPTION"
    echo "  If the repo moved, point the remote at its new home, then fetch and start again:"
    echo "  git remote set-url $REMOTE git@<new host>:<owner/repo>.git"
  } >&2
}

explain_github_failure() {
  {
    case "$GITHUB_ERROR" in
      "gh not found"*)
        echo "$GITHUB_ERROR";;
      *"HTTP 404"*)
        echo "gh reached $GITHUB_HOST, but the signed-in account cannot see $GITHUB_REPO there."
        echo "  gh said: $GITHUB_ERROR"
        echo "  Check which account that is: gh auth status --hostname $GITHUB_HOST"
        echo "  Then ask for access to the repo, or find out where it moved to.";;
      *)
        echo "gh cannot read $GITHUB_REPO on $GITHUB_HOST."
        echo "  gh said: ${GITHUB_ERROR:-nothing}"
        echo "  If $GITHUB_HOST is only reachable through a proxy, start the proxy and set HTTPS_PROXY to it on this same command."
        echo "  Then check the sign-in: gh auth status --hostname $GITHUB_HOST"
        echo "  Details: references/troubleshooting.md, \"The repo is on a GitHub Enterprise host\".";;
    esac
  } >&2
}
