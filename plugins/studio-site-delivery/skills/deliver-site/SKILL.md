---
name: deliver-site
description: Move the content of a local WordPress Studio site to a new, empty site, once, without studio push. Use when the user says "deliver my Studio site's content to the new site", "move the pages and images from Studio to the empty staging site", "copy this local build's content to production before launch", "put the content on the client's new site", "do the content migration for this build", or "studio push would overwrite everything, move just the content". It packs the pages, synced patterns and navigation menus with the media they use, the site logo and icon, and the front page settings, shows a dry run, and writes only when the user says yes. Not for code (the theme goes by git first), not for a site that already has content, and not for keeping two sites in step.
argument-hint: "<local Studio site> <target>"
---

# Deliver a Studio site's content to a new site

Two scripts do the work; this skill runs them and reports what they print.

| Script | What it does | Writes? |
|---|---|---|
| `bash "${CLAUDE_PLUGIN_ROOT}/scripts/pack.sh" --site-path <site> --out <dir>` | Reads the local site's content into a pack folder. | Only the pack folder. The site is read, never changed. |
| `bash "${CLAUDE_PLUGIN_ROOT}/scripts/deliver.sh" --pack <dir> --home-url <url> <target>` | Checks the target and prints what it would create. | Nothing. |
| the same, with `--write` | Creates the posts and media, sets the settings, and reads everything back. | **Yes**, on the target. |

Never use `studio push` for this, and never write to the target's database any other way.

## What it is for

A local Studio site was built for a client, and the content now has to go to the real site: a new WordPress site whose theme and plugins are already there. This moves that content one time. It moves:

- The posts of type `page`, `wp_block` (synced patterns) and `wp_navigation` (navigation menus), published and draft. `--add-post-type post` (or any other registered type) adds more types.
- For each post: title, slug, status, content, excerpt, parent, menu order and page template, and for a published post the moment it was published. A pattern keeps its synced or unsynced setting. A menu keeps its slug.
- The media those posts use, and the site logo and icon: the original files, with title, caption and alt text, in the same year/month folders.
- The settings `show_on_front`, `page_on_front`, `page_for_posts`, `site_logo` and `site_icon`.
- The list of active plugins, as a report only. It installs nothing.

Every attachment id and upload address in the content is changed to the target's, from the parsed blocks: Image, Cover, Media & Text, Gallery and its images, Video, Audio, File, background images, `wp-image-<id>` classes, pattern and menu references, and links to pages in menus. A sized image's address follows its original file.

## What it is not for

- **Code.** The theme and the plugins reach the target by git, or by however the target's host deploys code, **before** this runs. The delivery refuses a target whose theme lacks a page template the pages use.
- **A site that has content.** It refuses a target that is not empty (below). It never overwrites or deletes a post it did not make.
- **Doing it again later.** It is not a sync. Content edited on the local site after the delivery does not follow.
- **Anything else in the database:** blog posts (unless added), comments, users, terms, forms, orders, widgets, featured images, pattern categories, and templates, template parts or global styles saved in the Site Editor. The pack lists the last three when the local site has them: they belong in the theme.

## What "empty" means

The target is empty when every post it holds of the pack's types (pages, patterns, menus, and any type added), outside the trash, is one of these:

- a post this same pack made in an earlier run;
- a post WordPress made by itself and nobody has edited since (its modified time is its creation time):
  - the Sample Page: a published page with the slug `sample-page`;
  - the Privacy Policy draft: the draft page the `wp_page_for_privacy_policy` option names;
  - Hello World: a published post with the slug `hello-world` (this counts only when `post` is added);
  - the menu core makes when a site has none: a `wp_navigation` post with the slug `navigation` (or `navigation-2` and so on) whose whole content is one Page List block.

Any other post of those types, in any status but trash, makes the target not empty, and so does a post made by a different pack. Auto-drafts, revisions and trashed posts are not looked at. The target's own media, its posts of other types, users, terms and settings do not count.

## What to ask

Ask, one at a time, for what the user has not already said:

1. **The local site.** Its path; `studio site list` shows them.
2. **The target.** Either another Studio site (its path), or a server reached over SSH (`user@host`, and the WordPress directory there when `wp` needs one).
3. **The target's home address**, exactly as the target's `wp option get home` prints it. Take it from the user. Do not read it from the target and pass it back: the check is there to catch the wrong site.
4. Whether any post type besides pages, patterns and menus has to go, when the site has some.

Confirm the theme is deployed to the target before you go on.

## Steps

1. **Pack.** Put the pack in the session's scratch folder: outside the site, and never in a repository, since it holds the client's content.

   ```bash
   bash "${CLAUDE_PLUGIN_ROOT}/scripts/pack.sh" --site-path <site> --out <scratch>/pack
   ```

   The last line is `PACK_OK pack=<id> page=<n> ... media=<n> defaults_skipped=<n> status_skipped=<n> unresolved=<n>`. Read the lines above it: `SKIPPED` (WordPress defaults, and posts that are private, pending or scheduled), `NOT_PACKED` (Site Editor templates, parts and styles in the database) and `UNRESOLVED` (an id or address the pack cannot deliver, such as an image not in the media library, or a link to another local site).

2. **Dry run.** The same command as the delivery, without `--write`:

   ```bash
   bash "${CLAUDE_PLUGIN_ROOT}/scripts/deliver.sh" --pack <scratch>/pack --home-url <url> --target-studio <target site>
   bash "${CLAUDE_PLUGIN_ROOT}/scripts/deliver.sh" --pack <scratch>/pack --home-url <url> --target-ssh <user@host> [--remote-wp-path <dir>]
   ```

   It changes nothing on the target. It ends `DELIVERY_DRY_RUN pack=<id> posts_create=<n> ... media_import=<n> settings_change=<n> plugins_missing=<n> warnings=<n>`, or `DELIVERY_FAIL reason=<why>`. When it fails, it still prints the whole plan and every problem it found, so fix them all before the next run.

3. **Show the dry run.** Show the user every `PLAN` line (each post, file and setting it would create or change), the `PLUGIN` lines, the `WARN` lines and the `IGNORED` defaults. Do not shorten the plan to its counts.

4. **Ask before writing.** Name the target: "Deliver this to `<home address>` (`<target>`)? It creates `<n>` posts and `<m>` files there." Run with `--write` only on a clear yes to that question. Ask again if anything about the target changes.

5. **Deliver.** The dry run's command with `--write` added. It must end `DELIVERY_OK`:

   ```text
   DELIVERY_OK pack=<id> posts_created=<n> posts_finished=<n> posts_relinked=<n> posts_kept=<n> media_imported=<n> media_kept=<n> settings_changed=<n> refs_checked=<n> plugins_missing=<n> warnings=<n>
   ```

   It reads back every post, file, reference and setting before it prints that line. A `DELIVERY_FAIL` or any other end is a failure: report it as one, with the `FAILED` lines.

6. **Delete the pack** when the user is done with it.

## What to report

- **What it created:** the posts by type and path, how many files, and the settings, from the plan the user approved and the `DELIVERY_OK` counts.
- **Plugins the target lacks:** each `PLUGIN missing <slug> ... on_target=not-installed|installed-inactive` line. Content that needs a plugin's blocks shows as unsupported until that plugin is active.
- **What it skipped:** the pack's `SKIPPED`, `NOT_PACKED` and `UNRESOLVED` lines, the `IGNORED` defaults on the target, and each `WARN`. The warnings to pass on:
  - `theme-differs`: the target runs another theme than the local site.
  - `block-not-registered`: the content uses a block the target has no code for.
  - `reserialized`: WordPress wrote a post's block markup back in its own encoding; it says when that loses an empty `{}` object.
  - `edited-on-target`: someone changed a delivered post on the target; it is left as it is.
  - `ref-removed`, `size-missing`, `source-address-left`, `file-changed-on-upload`: an id taken out, an image size the target does not make, a local address left in the content, an SVG the target cleaned as it took it.

## What stops it

Each refusal ends `DELIVERY_FAIL reason=<why>` and changes nothing:

| Reason | What to do |
|---|---|
| `home-url-mismatch` | The address does not match the target's home. Check the target with the user; never change the address to make it pass. |
| `target-not-empty` | The `BLOCKING` lines name the posts. They are the target's: ask the user what to do with them. Do not delete them yourself. |
| `template-missing` | The `MISSING_TEMPLATE` lines name the templates. Deploy the theme. |
| `slug-taken` | The `CONFLICT` lines name a post of the target's own that holds a slug a published page needs, usually the default Privacy Policy draft. The user trashes or renames it. |
| `media-type-not-allowed` | The target does not take a file type, usually SVG. Activate the plugin that allows it, such as Safe SVG, on the target. |
| `unknown-post-type` | A post type of the pack is not registered on the target. Deploy the code that registers it. |
| `no-administrator` | The target has no administrator user to make the posts as. |
| `pack-damaged`, `pack-format` | The pack was changed or is incomplete. Pack again. |
| `read-back` | Written, but something did not read back as delivered. The `FAILED` lines say what. Report it; do not patch the target by hand. |

`pack.sh` refuses an `--out` folder that is not empty or that is inside the site, a post whose parent was not packed, and a post type it cannot move (attachments, revisions, menu items, templates).

## Running it again

The same pack, delivered again to the same target, creates only what is missing. Posts and files it made are kept. A delivered post or file that was deleted on the target is made again, and the delivered posts that name it or sit under it are written again to point at the new one, unless someone has edited them on the target. A run that stopped part way leaves drafts holding a placeholder; the next run finishes them. A different pack, even of the same local site, counts as someone else's content and is refused.

## The SSH target

The pack and the scripts go over the SSH connection as a tar stream into a new folder under the server's temporary directory, and run with the server's `wp eval-file`; the folder is removed afterwards. The server needs a POSIX login shell, `mkdir`, `rm`, `tar` and `wp`, and nothing else: no rsync, no scp. **This path has not been run against a real server.** It was tested only with local stand-ins for `ssh` and `wp`. Run the dry run first and read its output closely the first time it is used with a host.
