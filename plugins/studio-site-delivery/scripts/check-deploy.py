#!/usr/bin/env python3
"""check-deploy.py — checks that a site serves the theme a git ref holds.

    check-deploy.py --repo <wp-content repo> --ref trunk --theme <slug> --target-ssh <user@host>
                    [--remote-wp-path <dir>] [--wait <minutes>]

It compares every file of themes/<slug> at --ref, except what the repository's .deployignore
withholds from a deploy, with the same file on the site, by MD5, over SSH. With --wait it asks
again every 30 seconds until the files match or the minutes run out, for a deploy that is
still running. It reads only.

The last line is
  DEPLOY_CHECK_OK files=<n>
  DEPLOY_CHECK_DIFF files=<n> missing=<n> differ=<n>     (each listed above it)
  DEPLOY_CHECK_FAIL reason=<why>
"""

import argparse
import hashlib
import io
import os
import re
import shlex
import subprocess
import sys
import tarfile
import tempfile
import time

INTERVAL = 30


def local_files(repo, ref, theme):
    """path under the theme → md5, for every file the ref holds there and a deploy would send."""
    archive = subprocess.run(["git", "-C", repo, "archive", "--format=tar", ref, "themes/" + theme], capture_output=True)
    if archive.returncode != 0:
        raise SystemExit("DEPLOY_CHECK_FAIL reason=no-theme-at-ref " + archive.stderr.decode("utf-8", "replace").strip())
    files = {}
    with tarfile.open(fileobj=io.BytesIO(archive.stdout)) as tar:
        for member in tar.getmembers():
            if member.isfile():
                files[member.name] = hashlib.md5(tar.extractfile(member).read()).hexdigest()
    # What .deployignore withholds, matched the way git matches an ignore file, in an empty
    # repository so that the build repository's own .gitignore files play no part.
    ignore = subprocess.run(["git", "-C", repo, "show", ref + ":.deployignore"], capture_output=True)
    if ignore.returncode == 0 and files:
        with tempfile.TemporaryDirectory() as scratch:
            subprocess.run(["git", "init", "-q", scratch], check=True)
            patterns = os.path.join(scratch, ".git", "info", "exclude")
            with open(patterns, "wb") as handle:
                handle.write(ignore.stdout)
            check = subprocess.run(
                ["git", "-C", scratch, "check-ignore", "--no-index", "--stdin"],
                input="\n".join(files).encode(),
                capture_output=True,
            )
            for path in check.stdout.decode().splitlines():
                files.pop(path.strip(), None)
    prefix = "themes/" + theme + "/"
    return {path[len(prefix):]: digest for path, digest in files.items()}


def remote_files(target, wp_path, theme):
    folder = (wp_path.rstrip("/") + "/" if wp_path else "") + "wp-content/themes/" + theme
    command = "cd {} 2>/dev/null && find . -type f -print0 | xargs -0 md5sum 2>/dev/null; echo DEPLOY_LIST_END".format(shlex.quote(folder))
    try:
        run = subprocess.run(["ssh", "-o", "BatchMode=yes", target, command], capture_output=True, timeout=180)
    except subprocess.TimeoutExpired:
        raise SystemExit("DEPLOY_CHECK_FAIL reason=ssh-timeout the site did not answer over SSH in 3 minutes")
    out = run.stdout.decode("utf-8", "replace")
    if "DEPLOY_LIST_END" not in out:
        raise SystemExit("DEPLOY_CHECK_FAIL reason=ssh-failed " + run.stderr.decode("utf-8", "replace").strip()[:300])
    files = {}
    for line in out.splitlines():
        match = re.match(r"^([0-9a-f]{32})\s+\./(.+)$", line)
        if match:
            files[match.group(2)] = match.group(1)
    return files


def compare(want, have):
    missing = sorted(path for path in want if path not in have)
    differ = sorted(path for path in want if path in have and have[path] != want[path])
    return missing, differ


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--repo", required=True)
    parser.add_argument("--ref", default="trunk")
    parser.add_argument("--theme", required=True)
    parser.add_argument("--target-ssh", required=True)
    parser.add_argument("--remote-wp-path", default="")
    parser.add_argument("--wait", type=float, default=0, help="minutes to keep asking while the files differ")
    args = parser.parse_args()
    if not re.match(r"^[a-z0-9_-]+$", args.theme):
        print("DEPLOY_CHECK_FAIL reason=bad-theme " + args.theme)
        return 2
    if not re.match(r"^([A-Za-z0-9._-]+@)?[A-Za-z0-9._-]+$", args.target_ssh):
        print("DEPLOY_CHECK_FAIL reason=bad-target " + args.target_ssh)
        return 2

    want = local_files(args.repo, args.ref, args.theme)
    if not want:
        print("DEPLOY_CHECK_FAIL reason=no-theme-at-ref themes/{} at {} holds no file a deploy sends".format(args.theme, args.ref))
        return 1
    deadline = time.time() + args.wait * 60
    while True:
        missing, differ = compare(want, remote_files(args.target_ssh, args.remote_wp_path, args.theme))
        if not missing and not differ:
            print("DEPLOY_CHECK_OK files={}".format(len(want)))
            return 0
        if time.time() + INTERVAL > deadline:
            break
        time.sleep(INTERVAL)
    for path in missing[:40]:
        print("MISSING " + path)
    for path in differ[:40]:
        print("DIFFERS " + path)
    print("DEPLOY_CHECK_DIFF files={} missing={} differ={}".format(len(want), len(missing), len(differ)))
    return 1


if __name__ == "__main__":
    sys.exit(main())
