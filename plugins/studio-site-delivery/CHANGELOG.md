# Changelog

## [0.1.0] - 2026-12-09

### Added

- Initial release.
- `deliver-site` skill: asks for the local site, the target and the target's home address, packs, shows the dry run, asks before writing, delivers, and reports what was created, the plugins the target lacks and what was skipped.
- `scripts/pack.sh` and `scripts/pack.php`: read a Studio site's pages, synced patterns and navigation menus (published and draft, `--add-post-type` for more types), the media they use, the site logo and icon, the front page settings and the active plugins into a pack folder. They run with `studio wp --skip-plugins --skip-themes`, from a folder inside the site that is removed afterwards, and change nothing on the site.
- `scripts/deliver.sh` and `scripts/deliver.php`: deliver a pack to another Studio site (`--target-studio`) or to a server over SSH (`--target-ssh`), with one PHP script for both. A dry run unless `--write`. The delivery checks the home address, refuses a target that is not empty, a theme without a page template the pages use, a slug held by a post of the target's own, and a file type the target does not take. It creates the posts as drafts, imports the media, writes the content with the target's ids and addresses, sets the settings, reads everything back, and prints one `DELIVERY_OK` line. A second run of the same pack creates only what is missing.
- `scripts/lib.php`: what the two PHP scripts share, including the walk over the parsed blocks that finds and changes ids.

### Tested

On throwaway Studio sites (WordPress 7.2), with a fixture site of parent and child pages, a static front page and posts page, a page with a custom template, a draft page, Image, Cover, Media & Text, Gallery, Video and File blocks with real files, a large image WordPress scaled, a background image, a synced and an unsynced pattern, two menus with page links and a submenu, and a site logo and icon:

- Packing left the site's database dump and file list unchanged.
- The dry run left the target's database dump and file list unchanged, and left no folder behind.
- `--write` created every post and file, and an independent check of the target found every id, address, parent, template, menu reference and setting correct.
- A second `--write` created nothing.
- A published page keeps the moment it was published, written in the target's own time zone. Checked with a backdated page and a target in another zone.
- A source whose front page could not be packed leaves the target's front page setting as it was.
- A wrong home address, a page of the target's own, posts of another pack, a missing template, and a slug held by the default Privacy Policy draft each refused with nothing changed.
- After a delivered page was deleted, the next run made only that page again and rewrote the menu and the child page that pointed at it.
- The SSH path with local stand-ins for `ssh` and `wp`, onto a target that already had media files of the same names.
- Packing a real block-theme build site read-only (database and files unchanged) and delivering it to a fresh site with that site's theme and plugins, SVGs through Safe SVG included.

### Not verified

- The SSH target against a real server. It has only run with local stand-ins for `ssh` and `wp`. A server whose login shell is not POSIX, which has no writable temporary directory, or whose `wp` needs `--allow-root` or other flags, is untested.
- WordPress.com and Pressable targets, or any host other than Studio.
- Classic themes (only the template check for them is written), multisite, and sites in a language other than English, whose default posts have other slugs.
- Audio blocks, menu links to categories or tags, and post types added with `--add-post-type` other than `post`.
- Very large sites: every file goes through one PHP run, and the SSH path sends the whole pack in one stream.
