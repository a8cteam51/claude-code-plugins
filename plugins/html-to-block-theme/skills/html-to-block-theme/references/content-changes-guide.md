# Content changes guide

Read this when a change alters content the database already holds: a page's text or blocks, or the content of many posts. A conversion writes its pages whole with `write-page.sh` and does not need it. Production is never written to: the script runs on the local and dev sites, and reaching production is the user's step (`project-template-guide.md` § Content and dependencies).

## The script

A later change to a page's content, or to any other post's, is a WP-CLI `eval-file` script that changes only what it must. `write-page.sh` writes the whole page, so it overwrites whatever an editor changed since. The script:

- replaces exact strings, each with the number of matches it expects;
- refuses a page whose counts differ, and changes nothing on it;
- does nothing on a second run;
- refuses a planned body that holds an absolute address into `wp-content/themes/`, in any scheme, or the site's own host under a scheme other than `home_url()`'s (`mapping-guide.md` § Where content lives);
- names what its new content needs from the active theme (a registered block style, a bindings source, a preset, a template) and reads each from the site it runs on. The write refuses when one is missing; the dry run says which and goes on, so that it can run before the deploy;
- saves a revision, calls `kses_remove_filters()` before it writes, and hands the content to `wp_update_post()` through `wp_slash()`;
- in its dry run, runs the content save filters that are still hooked over the new content, `wp_unslash( sanitize_post_field( 'post_content', wp_slash( $new ), $id, 'db' ) )`, and refuses a page they would change: `content_save_pre` still runs with kses removed, and core strips a block's own CSS there (`block-styles-guide.md` § Variation rules). Run it with no user: with an administrator as `--user`, core does not hook that filter (7.1.5). The slashes are part of it: the save filters expect slashed content, as `wp_insert_post()` gives it to them, and a filter that unslashes changes an unslashed string;
- passes `'edit_date' => true`: without it `wp_update_post()` gives a draft that was never published a new `post_date`;
- reads the stored content back after the write and compares it with that filtered value, not with the string it sent. On a mismatch it restores that post and stops;
- takes the site's home address as its first argument and refuses when `home_url()` differs;
- has a dry-run mode, run on the dev site first. It never runs on production.

The draft's date and the save filters were read in WordPress 7.1.4 (`post.php`, `block-supports/custom-css.php`), and the filters were run that way, slashed, on a local site with no user.

- **`wp eval-file` takes what follows the file as positional `$args`,** and rejects a flag it does not know, so a mode is a word, not `--apply`. It evals the file, so `declare( strict_types=1 )` is a fatal error there on PHP 8.3 and 8.4, which Studio's WP-CLI runs; PHP 8.5 accepts it. A script kept with the run's record opens with `<?php` alone. One that lives in the linted tree keeps the declaration and is run with `wp eval-file <file> --use-include`, which includes the file instead of evaluating it; `$args` still reach it. Tried with WP-CLI 2.12.0; `--use-include` was read in its `EvalFile_Command` and tried on a Studio site on PHP 8.4.
- **What `wp_update_post()` does besides writing the content.** `post_modified` moves on the write and again on the undo, and an undo does not put it back. Each write fires `post_updated` and `save_post` for every plugin (read in WordPress 7.1.5's `post.php`): list the callbacks hooked for the post type first (an automation queue, a cache purge, a sync), remove the outbound ones for the run, and say in the pull request that the modified time moves.
- **Back up before the first write.** On a Studio site, `sqlite3 <site-path>/wp-content/database/.ht.sqlite ".backup <file>"`: the database is in WAL mode, so a copy of the file is not a backup. Read on Studio 2.1.1.
- **A script that stores rendered markup stores its own process's scheme and host.** Under WP-CLI an address built on `content_url()`, `get_theme_file_uri()` included, is `http://` on an https site, unless the command is given an https `--url`: `content_url()` takes its scheme from `is_ssl()`, which is false under WP-CLI, while `home_url()` keeps the stored scheme (read in core's `link-template.php` on 7.1.4, and seen on a hosted https site; the `--url` case was read on a Studio site only). The local site is http, so the dry run on the hosted dev site is the first place a wrong scheme or host can show: scan its output for `http://` and for the site's host before anything is applied. Compare image and link addresses before and after exactly as printed, never after rewriting own-origin addresses to one form, and with every image of the body, not only those the change places. The audit lists an absolute address into `wp-content/themes/`, and an `http://` address under `wp-content/` on a host that is not a local one, in theme files and in `--content-dir` (`url_review`).
- **Whether an image CDN is on is part of an environment's state.** Once a site is connected, rendered content and the attachment image functions return `i<n>.wp.com` addresses, under WP-CLI too. A script that builds content from rendered output turns the CDN off for its process and refuses to store such an address, and a parity baseline is taken again after the state changes (`project-template-guide.md` § Visual parity guard). Seen on one hosted site, once, with Jetpack 16.4.

## A change over many posts, or on an environment other people use

Such a change adds to the script:

- a gate per post, not on totals. A count over the whole set stops matching the day one post is edited, and from then on every re-run and the script's own undo refuse. Per post: one whose stored hash is the source's is written, one whose hash is the result's is skipped as already written, and one edited since (neither hash) or not the script's (no marker of its own) is named and left. The run stops only on a post that fits none of these;
- what an undo needs, kept on the post: the old content in a meta row whenever it is not exactly empty, and a marker holding the post's own id, the source hash and the result hash. The marker is written as pending before the content and settled after the read-back, so that a stop between the two leaves no written post the script does not know. A marker without the id passes on a duplicated post, which copies meta;
- an undo per post, with no check of the whole set, which refuses by name a post edited since.

They are from one script run through its whole life on a local site.

- **Prove the script with a snapshot, taken before, after the write and after the undo:** per post, a hash of the content, the title and status, `post_date`, `post_modified`, the number of revisions, each meta row and the term relationships. After a write only the content, the modified time, the revisions and the script's own meta differ. A snapshot without `post_date` did not show a draft whose date was reset. On a Studio site, `export-pages.sh --facts facts-<name>` writes it to `<site-path>/.h2bt/facts-<name>` for the post types `--post-type` names: three runs and a plain `diff`. Each run writes the export again too.
- **Run the whole life of it on the local site first:** dry run, apply, a second apply that writes nothing, a post edited in between, a revision restored, a duplicated post, a forced stop, and an undo of everything.
- **On an environment other people use,** read the set, its hashes and each post's edit lock again immediately before every step that writes. A post someone duplicated since is in the set and is the user's decision: on a shared test site a colleague's duplicated draft made the next dry run refuse, and without the gate it would have been rewritten. Delete the run's own test posts before the next gate.
