#!/usr/bin/env bash
#
# deliver.sh — deliver a pack made by pack.sh to a new, empty WordPress site, once.
#
#   deliver.sh --pack <dir> --home-url <url> \
#              (--target-studio <site path> | --target-ssh <user@host> [--remote-wp-path <dir>]) \
#              [--write]
#
# A dry run unless --write is given. Both targets run the same deliver.php through
# `wp eval-file`, from one folder that holds it, lib.php, a job file and the pack:
#
#   --target-studio  the folder is made inside the site directory (Studio's PHP may see nothing
#                    outside it) and the script runs with `studio wp eval-file`;
#   --target-ssh     the folder goes over the SSH connection as a tar stream into a new folder
#                    under the server's temporary directory, and the script runs with the
#                    server's `wp eval-file`. The server needs a shell, tar and wp, nothing else.
#
# The folder is removed afterwards in both cases. The last line is DELIVERY_DRY_RUN ... (a dry
# run), DELIVERY_OK ... (a delivery, written and read back) or DELIVERY_FAIL reason=<why>. The
# exit code follows it: 0 only for the sentinel the mode asked for.
#
set -euo pipefail

usage() {
	cat <<'EOF'
Usage:
  deliver.sh --pack <dir> --home-url <url> --target-studio <site path> [--write]
  deliver.sh --pack <dir> --home-url <url> --target-ssh <user@host> [--remote-wp-path <dir>] [--write]

Delivers a pack made by pack.sh to a new, empty WordPress site. Without --write it changes
nothing and prints what it would create. --home-url is the target's home address, exactly
as `wp option get home` prints it there; the delivery refuses any other site.

--remote-wp-path is the WordPress directory on the server, when `wp` needs to be told it
(the SSH login directory otherwise).

Last line: DELIVERY_DRY_RUN ..., DELIVERY_OK ..., or DELIVERY_FAIL reason=<why>.
EOF
}

# A flag that takes a value must be followed by one.
need_value() { [[ $# -ge 2 ]] || { echo "$1 needs a value" >&2; exit 2; }; }

fail() { echo "DELIVERY_FAIL reason=$1${2:+ $2}"; exit 1; }

pack=""
home_url=""
target_studio=""
target_ssh=""
remote_wp_path=""
write=false

while [[ $# -gt 0 ]]; do
	case "$1" in
		--pack) need_value "$@"; pack="$2"; shift 2 ;;
		--home-url) need_value "$@"; home_url="$2"; shift 2 ;;
		--target-studio) need_value "$@"; target_studio="$2"; shift 2 ;;
		--target-ssh) need_value "$@"; target_ssh="$2"; shift 2 ;;
		--remote-wp-path) need_value "$@"; remote_wp_path="$2"; shift 2 ;;
		--write) write=true; shift ;;
		-h|--help) usage; exit 0 ;;
		*) echo "Unknown argument: $1" >&2; usage >&2; exit 2 ;;
	esac
done

usage_error() { echo "$1" >&2; usage >&2; exit 2; }

[[ -n "$pack" && -n "$home_url" ]] || usage_error "--pack and --home-url are required."
[[ -n "$target_studio" || -n "$target_ssh" ]] || usage_error "Name a target: --target-studio or --target-ssh."
[[ -z "$target_studio" || -z "$target_ssh" ]] || usage_error "Name one target, not both."
[[ -z "$remote_wp_path" || -n "$target_ssh" ]] || usage_error "--remote-wp-path is for --target-ssh."
home_url="${home_url%/}"
# The address goes into the job file as it is, so it may hold no quote or backslash.
[[ "$home_url" =~ ^https?://[A-Za-z0-9.-]+(:[0-9]+)?(/[A-Za-z0-9._~/-]*)?$ ]] || usage_error "--home-url must be an http or https address: $home_url"
[[ -z "$target_ssh" || "$target_ssh" =~ ^([A-Za-z0-9._-]+@)?[A-Za-z0-9._-]+$ ]] || usage_error "--target-ssh must be user@host or a host from your SSH config: $target_ssh"
[[ -z "$remote_wp_path" || "$remote_wp_path" =~ ^[A-Za-z0-9._/-]+$ ]] || usage_error "--remote-wp-path may hold letters, digits, . _ / and - only: $remote_wp_path"

[[ -f "$pack/pack.json" ]] || fail no-pack "$pack has no pack.json"
pack="$(cd "$pack" && pwd -P)"

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
for file in lib.php deliver.php; do
	[[ -r "$script_dir/$file" ]] || fail script-missing "$script_dir/$file"
done

# Fills a folder with what runs on the target: the script, its library, the job and the pack.
assemble() {
	cp "$script_dir/lib.php" "$script_dir/deliver.php" "$1/"
	printf '{"home_url":"%s","write":%s}\n' "$home_url" "$write" > "$1/job.json"
	mkdir "$1/pack"
	cp -R "$pack/." "$1/pack/"
}

output=""
stage=""
cleanup() { [[ -z "$stage" ]] || rm -rf "$stage"; }
trap cleanup EXIT

if [[ -n "$target_studio" ]]; then
	[[ -d "$target_studio" ]] || fail site-path-not-found "$target_studio"
	site="$(cd "$target_studio" && pwd -P)"
	[[ -f "$site/wp-load.php" ]] || fail not-a-wordpress-site "$site has no wp-load.php"
	command -v studio >/dev/null 2>&1 || fail studio-cli-not-found
	stage_name=".studio-site-delivery-run-$$"
	[[ ! -e "$site/$stage_name" ]] || fail stage-exists "$site/$stage_name"
	stage="$site/$stage_name"
	mkdir "$stage"
	assemble "$stage"
	output="$(cd "$site" && studio wp eval-file "$stage_name/deliver.php" --path="$site" 2>&1)" || true
else
	command -v ssh >/dev/null 2>&1 || fail ssh-not-found
	stage="$(mktemp -d "${TMPDIR:-/tmp}/studio-site-delivery.XXXXXX")"
	assemble "$stage"
	# A name of its own on the server, made here: the server is not assumed to have mktemp.
	remote_name="studio-site-delivery-$(od -An -N6 -tx1 /dev/urandom | tr -d ' \n')"
	wp_command="wp"
	[[ -z "$remote_wp_path" ]] || wp_command="wp --path='$remote_wp_path'"
	# Runs in the server's login shell. The folder is removed when the shell exits, however it exits.
	remote_command="d=\"\${TMPDIR:-/tmp}/$remote_name\"; mkdir -m 700 \"\$d\" || exit 1; trap 'rm -rf \"\$d\"' EXIT HUP INT TERM; tar -xf - -C \"\$d\" || exit 1; $wp_command eval-file \"\$d/deliver.php\""
	# macOS tar would add its own metadata files and headers that another tar warns about.
	tar_flags=""
	if tar --version 2>/dev/null | grep -q bsdtar; then
		tar_flags="--no-mac-metadata --no-xattrs --no-acls"
	fi
	# shellcheck disable=SC2086 # the flags are words on purpose
	output="$(COPYFILE_DISABLE=1 tar $tar_flags -C "$stage" -cf - . | ssh "$target_ssh" "$remote_command" 2>&1)" || true
fi

# PHP and the shells can print notices around the script's output: keep the script's lines.
sentinel="$(grep -E '^DELIVERY_(OK|DRY_RUN|FAIL)( |$)' <<<"$output" | tail -1 || true)"
lines="$(grep -E '^(PLAN|KEEP|IGNORED|BLOCKING|CONFLICT|MISSING_TEMPLATE|REFUSED_TYPE|PLUGIN|WARN|FAILED) ' <<<"$output" || true)"

expected="DELIVERY_DRY_RUN"
[[ "$write" != true ]] || expected="DELIVERY_OK"

if [[ "$sentinel" == "$expected "* ]]; then
	[[ -z "$lines" ]] || printf '%s\n' "$lines"
	printf '%s\n' "$sentinel"
	exit 0
fi
if [[ "$sentinel" == DELIVERY_FAIL* ]]; then
	[[ -z "$lines" ]] || printf '%s\n' "$lines"
	printf '%s\n' "$sentinel"
	exit 1
fi
printf '%s\n' "$output"
fail no-sentinel "the delivery script did not finish; see the output above"
