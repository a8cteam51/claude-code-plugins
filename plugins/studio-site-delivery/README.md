# studio-site-delivery

Move the content of a local WordPress Studio site to a **new, empty** site, once, without `studio push`.

`studio push` replaces the whole target site. This moves only the content a build made: the pages, synced patterns and navigation menus, the media they use, the site logo and icon, and the front page settings. The theme and plugins go to the target first, by git.

Say to Claude:

> Deliver the content of my Studio site `example-site` to the new staging site.

It asks for the target and the target's home address, packs the local site, shows a dry run of every post, file and setting it would create, and writes only when you say yes.

## What it moves

| What | How |
|---|---|
| Pages, synced patterns (`wp_block`), navigation menus (`wp_navigation`) | Published and draft, with title, slug, content, excerpt, parent, menu order and page template. `--add-post-type` adds other types. |
| The media those posts use | The original files, in the same year/month folders, with title, caption and alt text. WordPress makes the sizes again on the target. |
| Site logo and icon | As media, and the `site_logo` and `site_icon` settings point at them. |
| Front page settings | `show_on_front`, and `page_on_front` and `page_for_posts` by the page's path. |
| Active plugins | A report only: which the target lacks. |

Ids and upload addresses in the content are changed to the target's from the parsed blocks: Image, Cover, Media & Text, Gallery, Video, Audio, File, background images, `wp-image-<id>` classes, pattern and menu references, and menu links to pages.

It does not move blog posts (unless added), comments, users, terms, forms, orders, widgets, featured images, pattern categories, or templates, parts and styles saved in the Site Editor.

## The rules it keeps

- **A dry run first.** Without `--write`, nothing on the target changes. The dry run prints each post, file and setting it would create, then one `DELIVERY_DRY_RUN` line.
- **The right site.** The home address you give must match the target's exactly.
- **An empty target only.** Its pages, patterns and menus may be only the ones WordPress makes by itself, unedited, or ones this same pack made. The skill's [definition of empty](skills/deliver-site/SKILL.md#what-empty-means) lists them.
- **Nothing of the target's own is changed.** It never overwrites or deletes a post it did not make.
- **Read back.** After writing, it checks every post, file, reference and setting, and prints one `DELIVERY_OK` line with the counts. Anything else is a failure.
- **Safe to run again.** A second run of the same pack creates only what is missing.

It also refuses a target whose theme lacks a page template the pages use, a slug held by a post of the target's own, and a file type the target does not take.

## Targets

- **Another Studio site:** `--target-studio <site path>`.
- **A server over SSH:** `--target-ssh <user@host>` and, when `wp` needs it, `--remote-wp-path <dir>`. The pack goes as a tar stream into a temporary folder on the server and runs with the server's `wp eval-file`; the folder is removed afterwards. The server needs a POSIX shell, `mkdir`, `rm`, `tar` and `wp`. **The SSH target has not been run against a real server**, only with local stand-ins for `ssh` and `wp`.

## Scripts

```bash
# Read the local site into a pack (reads only):
bash scripts/pack.sh --site-path <studio site path> --out <scratch>/pack

# Dry run, then the delivery:
bash scripts/deliver.sh --pack <scratch>/pack --home-url https://staging.example.com --target-ssh user@ssh.example.com
bash scripts/deliver.sh --pack <scratch>/pack --home-url https://staging.example.com --target-ssh user@ssh.example.com --write
```

The pack holds the client's content. Keep it out of repositories and delete it when the delivery is done.

## Install

```bash
/plugin marketplace add a8cteam51/claude-code-plugins
/plugin install studio-site-delivery@a8cteam51-claude-code-plugins
```

## Requirements

- The Studio CLI (`studio`), for packing and for a Studio target.
- `ssh` and `tar` locally, for an SSH target.
- PHP is the target's own: the scripts run inside WordPress.

See [CHANGELOG.md](CHANGELOG.md) for what was tested and what was not.
