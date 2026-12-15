# Changelog

## [0.2.0] - 2026-12-14

### Changed

- `deliver-site` covers the whole handover of a Studio build. For a new project it folds Site Editor changes into the theme, creates the WordPress.com site and repository with `team51 wpcom:create-site`, replaces the repository's first commits with the local history, checks the deploy, delivers the content and compares the pages. For a site and repository that exist, it pushes the branch and opens a pull request into `develop`, and lists the content for an engineer.
- The pack holds the whole site: every post type (`--add-post-type` is gone), every status but trash, with author, dates, terms, featured image, meta, comment and ping settings and password; the whole media library; every term; comments but spam and trash; users without passwords; and the Settings screens' values, sticky posts and the default category. The pack format is 2: a pack made by 0.1.0 is refused, so pack again.
- The delivery maps users by email and terms by slug to the site's own, makes the rest, makes Studio's `admin` the site's administrator (`--studio-admin`, `--target-admin`), changes term and user ids in query loops and Latest Posts, sets the permalinks and flushes the rewrite rules, and reads all of it back.
- The plugin report also names the Jetpack modules active on the local site and off on the target.

### Added

- Kosh's performance test on a new site, after its pages are checked, when Kosh is installed (#84). It reports and changes nothing. The local site cannot give these numbers. This step has not been run yet.
- `--trash-defaults` on `deliver.sh`: moves the target's published sample post and page, with their comments, to the trash.
- WordPress.com's starter posts count as defaults, as WordPress's sample post and page do: a new WordPress.com site starts with an About page of its own, which held the slug of the build's About page. Unedited and marked by WordPress.com's Headstart importer, they are ignored, and `--trash-defaults` trashes them; a default it trashes no longer holds its slug against the pack.
- `scripts/fold-site-editor.sh` and `.php`: save the Site Editor's templates, parts, global styles and fonts into the active theme's files with Create Block Theme's save route, installing and removing the plugin when it was not there. `theme.json` is written back in the theme's own form: Create Block Theme sorts every key and writes each `var:preset|` reference as a CSS variable.
- `scripts/push-history.sh`: replaces the trunk of a repository made moments ago with the local build, with a lease on the commit its dry run saw, carrying named files of the repository's first trunk.
- `scripts/check-deploy.py`: compares the theme at a git ref, but what `.deployignore` withholds, with the site's files over SSH, and can wait for a deploy.
- `scripts/check-site.py`: compares the text, images and site links of each page's `<main>` on the local and the delivered site, and tells a gated site from a broken one.

### Tested

On throwaway Studio sites (WordPress 7.2, PHP 8.5), with a block-theme build site of 9 pages, 17 posts with featured images and terms, 2 menus, 20 media files, 9 terms, 5 comments in threads, 2 users, a static front page and posts page, a non-default category, and a query loop that names a category and a tag by id:

- Packing left the site unchanged.
- The dry run on a fresh site whose administrator is not `admin` planned every user, term, post, file, comment and setting, matched Uncategorized to the site's own, and mapped `admin` to the site's administrator.
- `--write` delivered everything and read it back. An independent comparison of the two databases found every post's status, date, author, terms, featured image, comment thread, template, comment status, address and content (ids aside) equal, the query loop's term ids changed to the new terms', and the settings equal.
- A second `--write` created nothing. `--trash-defaults` then moved the sample post and page to the trash.
- `check-site.py` found all 26 pages equal, after it had found the contact and newsletter forms missing while Jetpack's Forms module was off on the target.
- `fold-site-editor.sh`: on the build site, `FOLD_NONE`; on a copy with an edited footer part (with a menu `ref`), a global styles change and a new template, it wrote the part without the `ref`, a one-line `theme.json` change, and the template, emptied the database of them, removed Create Block Theme again, and raised all four warnings on the template.
- `check-deploy.py`'s comparison against a matching and a changed copy of the theme, and `push-history.sh`'s refusals of a repository with other branches and of a branch that does not exist.
- A site in New York time delivered to a fresh site in UTC kept its posts' and comments' local and GMT dates: the time zone is now set before anything dated is written. A pack with no posts still sent the target's Hello world! to the trash with `--trash-defaults`. The dry run's count of settings to change matched the write's.
- On a throwaway site holding an unedited About page with WordPress.com's Headstart mark: without `--trash-defaults` the delivery stopped on the slug and changed nothing; with it, the page went to the trash, the build's About page took `/about/`, and all 26 pages matched the local site.
- `deliver.sh`'s dry run over SSH against a site made by `team51 wpcom:create-site`, with the user's own key: it planned 28 posts, 20 files, 8 terms, 1 user, 5 comments and 12 settings, and the trashing of the site's starter About page and Hello World! post.
- `push-history.sh`'s dry run against a repository and site made by `team51 wpcom:create-site`: six commits to replace, the agent context files carried, and Dependabot's two branches and two pull requests, opened minutes after the repository was made, listed instead of refused.
- `push-history.sh --write` on that repository: trunk replaced by the build, 21 commits with the agent context files carried. The site deployed it within ten minutes, every static file of the theme and features plugin matched trunk over HTTPS, and the repository's Quality and Tests workflows passed on it. The theme was then activated over SSH.
- `deliver.sh --target-ssh --write` to that site: everything was written, and the read-back failed on three resized image addresses in the pages, which WordPress.com's Atomic hosting makes on request and keeps no file of. Each served at its size. The read-back now accepts, on Atomic only, a size the attachment's metadata lists; run again, the delivery created nothing and ended `DELIVERY_OK` with 60 references checked.

### Not verified

- Against WordPress.com: `team51 wpcom:create-site` run from the skill, `check-deploy.py` over SSH, plugin installs over SSH, and `check-site.py` on a public WordPress.com site (the delivered site showed visitors its coming-soon page, which the check reported as gated).
- SSH access as the user's own account on a site concierge owns: whether the dashboard lets a site administrator attach a key there. A site create-site made was not open to the user's own WordPress.com account at all.
- Query loop exclusions and parents, Latest Posts, post meta with serialized values, scheduled posts, password-protected posts, term meta, comment meta and plugin post types; the build site had none of them.
- Fonts activated in the Site Editor through the fold.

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
