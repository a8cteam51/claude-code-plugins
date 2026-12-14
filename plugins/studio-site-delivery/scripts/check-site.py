#!/usr/bin/env python3
"""check-site.py — compares a delivered site's pages with the local site they came from.

    check-site.py --pack <dir> --source <url> --target <url>

For every published post and page in the pack, and the front page, it requests the page on
both sites as a visitor (logged out) and compares what each shows in its <main> element:

  - the text, with the markup taken out and the spaces made one;
  - the images, by file name, without the -WxH size suffix, -scaled, or a query string, so
    a size the target makes for itself or an image CDN's address still matches;
  - the links that stay on the site, by path, so the two addresses compare equal.

It reads only. The last line is
  SITE_CHECK_OK pages=<n>                       every page answered and matched
  SITE_CHECK_DIFF pages=<n> differ=<n>          every page answered; the ones that differ are listed
  SITE_CHECK_FAIL reason=<why> ...              a page did not answer, or the target is gated
"""

import argparse
import html
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request

TIMEOUT = 30

# What a WordPress.com site shows a visitor instead of the site while it is not launched or is
# private: a redirect to the log-in page, or the coming-soon page.
GATE_URL = re.compile(r"(wordpress\.com/log-in|/wp-login\.php|private-login)", re.I)
GATE_PAGE = re.compile(r'(class="[^"]*\bcoming-soon\b|id="wpcom-coming-soon|<title>[^<]*coming soon)', re.I)


class NoRedirect(urllib.request.HTTPRedirectHandler):
    """Lets a redirect be seen, not followed, so a gate shows as the redirect it is."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


OPENER = urllib.request.build_opener(NoRedirect)


def fetch(url, hops=5):
    """Returns (status, final url, body). Follows a redirect only on the same host."""
    for _ in range(hops):
        request = urllib.request.Request(url, headers={"User-Agent": "studio-site-delivery check-site"})
        try:
            with OPENER.open(request, timeout=TIMEOUT) as response:
                return response.status, url, response.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as error:
            if error.code in (301, 302, 303, 307, 308) and error.headers.get("Location"):
                location = urllib.parse.urljoin(url, error.headers["Location"])
                if GATE_URL.search(location) or urllib.parse.urlsplit(location).hostname != urllib.parse.urlsplit(url).hostname:
                    return error.code, location, ""
                url = location
                continue
            return error.code, url, error.read().decode("utf-8", "replace")
        except (urllib.error.URLError, TimeoutError, OSError) as error:
            return 0, url, str(error)
    return 0, url, "too many redirects"


def main_of(body):
    match = re.search(r"<main\b[^>]*>(.*?)</main>", body, re.S | re.I)
    return match.group(1) if match else None


def text_of(markup):
    markup = re.sub(r"<(script|style|noscript|template)\b.*?</\1>", " ", markup, flags=re.S | re.I)
    markup = re.sub(r"<[^>]+>", " ", markup)
    return re.sub(r"\s+", " ", html.unescape(markup)).strip()


def image_names(markup):
    names = []
    for src in re.findall(r"<img\b[^>]*?\ssrc=[\"']([^\"']+)[\"']", markup, re.I):
        if src.startswith("data:"):
            continue  # A placeholder held in the page, not a file.
        path = urllib.parse.urlsplit(html.unescape(src)).path
        name = os.path.basename(urllib.parse.unquote(path))
        name = re.sub(r"-\d+x\d+(?=\.[A-Za-z0-9]+$)", "", name)
        name = re.sub(r"-scaled(?=\.[A-Za-z0-9]+$)", "", name)
        names.append(name)
    return sorted(names)


def link_paths(markup, homes):
    paths = []
    for href in re.findall(r"<a\b[^>]*?\shref=[\"']([^\"']*)[\"']", markup, re.I):
        href = html.unescape(href)
        for home in homes:
            if href == home or href.startswith(home + "/") or href.startswith(home + "?") or href.startswith(home + "#"):
                href = href[len(home):] or "/"
                break
        if href.startswith("/") and not href.startswith("//"):
            paths.append(href)
    return sorted(paths)


def first_difference(a, b, width=80):
    """The first place two texts part, with a little of each around it."""
    i = 0
    while i < min(len(a), len(b)) and a[i] == b[i]:
        i += 1
    start = max(0, i - 20)
    return a[start:start + width], b[start:start + width]


def homes_of(url):
    """The address and its other scheme, without a closing slash."""
    url = url.rstrip("/")
    parts = urllib.parse.urlsplit(url)
    other = "https" if parts.scheme == "http" else "http"
    return [url, urllib.parse.urlunsplit((other,) + tuple(parts)[1:])]


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--pack", required=True, help="the pack the target was delivered from")
    parser.add_argument("--source", required=True, help="the local site's home address")
    parser.add_argument("--target", required=True, help="the delivered site's home address")
    args = parser.parse_args()

    pack = os.path.abspath(args.pack)
    source = args.source.rstrip("/")
    target = args.target.rstrip("/")
    if not os.path.isfile(os.path.join(pack, "pack.json")):
        print("SITE_CHECK_FAIL reason=no-pack " + pack)
        return 1

    pages = ["/"]
    posts_dir = os.path.join(pack, "posts")
    for name in sorted(os.listdir(posts_dir)):
        if not name.endswith(".json"):
            continue
        with open(os.path.join(posts_dir, name), encoding="utf-8") as handle:
            item = json.load(handle)
        url = item.get("url") or ""
        for home in homes_of(source):
            if url.startswith(home + "/"):
                path = url[len(home):]
                if path not in pages:
                    pages.append(path)
                break

    # The target first: a gated target shows the gate on its front page, and nothing else is worth asking.
    status, final, body = fetch(target + "/")
    if GATE_URL.search(final) or GATE_PAGE.search(body):
        print("SITE_CHECK_FAIL reason=gated the target shows a visitor a log-in or coming-soon page (" + final + "). Launch it, or make it public, then check again; the delivery's own read-back already checked the database.")
        return 1

    source_homes = homes_of(source)
    target_homes = homes_of(target)
    differ = 0
    failed = []
    for path in pages:
        s_status, s_url, s_body = fetch(source + path)
        t_status, t_url, t_body = fetch(target + path)
        if s_status != 200 or t_status != 200:
            failed.append(path)
            print("PAGE failed {} source={} target={}{}".format(path, s_status or "no-answer", t_status or "no-answer", " (" + t_url + ")" if t_url != target + path else ""))
            continue
        s_main, t_main = main_of(s_body), main_of(t_body)
        if s_main is None or t_main is None:
            differ += 1
            print("PAGE differ {} main: source={} target={}".format(path, "yes" if s_main is not None else "none", "yes" if t_main is not None else "none"))
            continue
        notes = []
        s_text, t_text = text_of(s_main), text_of(t_main)
        for home_s, home_t in zip(source_homes, target_homes):
            s_text = s_text.replace(home_s, "<home>")
            t_text = t_text.replace(home_t, "<home>")
        if s_text != t_text:
            a, b = first_difference(s_text, t_text)
            notes.append("text: source {} | target {}".format(json.dumps(a), json.dumps(b)))
        s_images, t_images = image_names(s_main), image_names(t_main)
        if s_images != t_images:
            missing = sorted(set(s_images) - set(t_images))
            extra = sorted(set(t_images) - set(s_images))
            notes.append("images: missing {} extra {} (source {} target {})".format(missing, extra, len(s_images), len(t_images)))
        s_links, t_links = link_paths(s_main, source_homes), link_paths(t_main, target_homes)
        if s_links != t_links:
            missing = sorted(set(s_links) - set(t_links))
            extra = sorted(set(t_links) - set(s_links))
            notes.append("links: missing {} extra {}".format(missing[:8], extra[:8]))
        if notes:
            differ += 1
            print("PAGE differ {} {}".format(path, "; ".join(notes)))
        else:
            print("PAGE ok " + path)

    if failed:
        print("SITE_CHECK_FAIL reason=page-not-answering pages={} failed={} differ={}".format(len(pages), len(failed), differ))
        return 1
    if differ:
        print("SITE_CHECK_DIFF pages={} differ={}".format(len(pages), differ))
        return 1
    print("SITE_CHECK_OK pages={}".format(len(pages)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
