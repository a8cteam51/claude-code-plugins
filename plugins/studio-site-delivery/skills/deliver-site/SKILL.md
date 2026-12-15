---
name: deliver-site
description: Hand a site built on a local WordPress Studio site over to WordPress.com, once, without studio push. Use when the user says "hand this Studio build over", "push this build up to a new site", "create the site and repository for this build", "deliver my Studio site to staging", "put the build and its content on the new site", or "the build is ready, ship it to WordPress.com". It folds Site Editor changes into the theme, and then either creates the WordPress.com site and its repository with the team51 CLI, puts the local history in the repository, and moves everything local (posts, pages, media, terms, comments, users, settings) to the new site; or, for a site and repository that exist, pushes the branch and opens a pull request into develop. Each step that changes something outside the local site asks first. Not for keeping two sites in step, and not for moving content into a site that already has its own.
argument-hint: "<local Studio site>"
---

# Hand a Studio build over to WordPress.com

A site was built on a local Studio site whose `wp-content` is a git repository (usually one made from `a8csp-project-template`). This skill takes it from there to a site on WordPress.com: the code by git, the content by a pack. There are two cases, and the repository says which:

| The local repository | Case | What happens |
|---|---|---|
| Has no remote, or only the template's (`a8cteam51/a8csp-project-template`) | **New** | Create the site and repository, replace the repository's history with the local one, wait for the deploy, move all the content. |
| Has a remote that is the client's repository | **Existing** | Push the branch and open a pull request into `develop`. The content is listed for an engineer; this skill does not move it. |

A new site is a production site that serves as staging until the client approves it. The real staging site, a copy of it with `develop` connected, is made after that review, with `team51 wpcom:clone-site <site> --branch develop`. That is not part of this skill.

Never use `studio push` for any of this, and never write to a site's database any other way than the scripts below.

## The scripts

Each prints one last line that says how it ended. Anything else is a failure: show what it printed and stop.

| Script | What it does | Changes |
|---|---|---|
| `fold-site-editor.sh --site-path <site>` | Lists the Site Editor changes the database holds. | Nothing. |
| the same, `--write` | Saves them into the theme's files with Create Block Theme. | The theme's files, and the database. |
| `pack.sh --site-path <site> --out <dir>` | Reads the whole local site into a pack. | Only the pack folder. |
| `push-history.sh --repo <dir> --remote <owner/name> --branch <branch>` | Shows what replacing the new repository's trunk would replace. | Nothing. |
| the same, `--write` | Moves local trunk to the branch and force-pushes it. | **The GitHub repository.** |
| `check-deploy.py --repo <dir> --theme <slug> --target-ssh <target>` | Compares the theme at trunk with the site's files. | Nothing. |
| `deliver.sh --pack <dir> --home-url <url> --target-ssh <target>` | Checks the site and prints what it would create. | Nothing. |
| the same, `--write` | Creates everything and reads it back. | **The site's database and uploads.** |
| `check-site.py --pack <dir> --source <url> --target <url>` | Compares every page's main content on both sites. | Nothing. |

They are in `${CLAUDE_PLUGIN_ROOT}/scripts/`. Run the `.sh` files with `bash` and the `.py` files with `python3`.

## 1. Check the starting point

Ask for the local Studio site when the user has not named it (`studio site list`). Then check, and stop on the first that fails:

- `<site>/wp-content` is a git repository with nothing uncommitted (`git status --porcelain` prints nothing). The build is on its current branch: say which.
- `gh auth status` succeeds.
- For a new site, `team51 --version` works. The team51 CLI must be set up and signed in.
- `git -C <site>/wp-content remote -v` decides the case in the table above. Say which it is and why, and let the user correct it.

For an existing site, also ask for the site's address and the branch it deploys from (`develop`, normally).

## 2. Fold Site Editor changes into the theme

Someone may have changed templates, parts or styles in the Site Editor since the build. Those live in the database, and the code that is delivered is the theme's files.

```bash
bash "${CLAUDE_PLUGIN_ROOT}/scripts/fold-site-editor.sh" --site-path <site>
```

- `FOLD_NONE`: nothing to fold. Go on.
- `FOLD_DRY_RUN`: show every `FOLD_ITEM` line. Ask: "Write these Site Editor changes into the theme's files and commit them? Create Block Theme is installed for it and removed again." On a yes, run it with `--write`.

With `--write` it ends `FOLD_OK ... warnings=<n>`, with the files it changed under `FOLD_FILES`. Show the diff (`git -C <site>/wp-content diff`). Deal with each `WARN` before committing:

- `local-address`, `upload-address`: an image or link names this local site. Put the image in the media library and refer to it there, or use a theme asset.
- `term-ids`: a query names categories or tags by id, which differ on the new site. Fix the query, or let the user decide.
- `menu-unnamed`: a navigation block names no menu. Give it the menu's `menuSlug`, as the rest of the theme's menus have.

When the theme was built by html-to-block-theme, run its standards audit, as its `change-built-theme` skill does. Then commit on the build branch: `chore -- fold Site Editor changes into the theme`.

Create Block Theme writes `theme.json` back sorted and with CSS variables; the script restores the theme's own form, so the diff holds only what was changed in the editor.

## 3. Existing site: push the branch, open a pull request

1. Ask: "Push `<branch>` to `<owner/name>`?" On a yes, `git push -u origin <branch>`.
2. Ask: "Open a pull request from `<branch>` into `develop`?" On a yes, `gh pr create --base develop --head <branch>`, with a body that says what the build is and that the content is not in it.
3. Pack the site (step 6, the pack command only) and list the content for an engineer: how many of each post type, the pages by path, media, terms, comments and users. Content is moved into an existing site by an engineer, not by this skill.
4. Report (step 9) and stop.

## 4. New site: create it, and give the repository the local history

1. **The name.** Ask for it. It is the site's name and the repository's: lowercase letters and digits (the CLI drops dashes from a site name). Suggest the slug of the local theme (`themes/<slug>`): the project template names the theme and the features plugin after the repository, and the push replaces the new repository's theme folder with the local one, so with another name the theme keeps its own slug. Say so when the names differ. Check `gh repo view a8cteam51/<name>` fails, so the repository is new.

   When the user made the site and the repository already, ask for both, and go on from step 3.
2. **Create.** Ask: "Create the WordPress.com site `<name>` and the repository `a8cteam51/<name>`, connected to deploy trunk?" On a yes:

   ```bash
   team51 wpcom:create-site <name> --repository=<name> -n
   ```

   It takes several minutes: it makes the repository from the project template, makes the site, waits for it, connects the repository and deploys trunk. Read its output to the end: it ends with the site's address, `https://<name>.wpcomstaging.com`. A failure part way is the CLI's to report; show it and stop.
3. **Dry run of the push.**

   ```bash
   bash "${CLAUDE_PLUGIN_ROOT}/scripts/push-history.sh" --repo <site>/wp-content --remote a8cteam51/<name> --branch <build branch>
   ```

   It refuses a repository with a branch besides trunk, an open pull request, or more than 10 commits: then it is not the one just made, so stop. Dependabot's branches and pull requests are the exception, since it opens them minutes after the repository is made: they are listed as `DEPENDABOT_BRANCH` and `DEPENDABOT_PR`, and are made against the history the push replaces. Name them in the report; do not close them unasked. It lists each `REPLACE` commit and each `REMOTE_ONLY` file, and `CARRY_REPLACES` for a carried file the build also has. The create command adds the agent context files (`.agents/`, `AGENTS.md`, `CLAUDE.md`); keep them with `--carry .agents --carry AGENTS.md --carry CLAUDE.md` when they are listed. Show any other `REMOTE_ONLY` file and ask whether to carry it too.
4. **Push.** Ask: "Replace the `<n>` commits on `a8cteam51/<name>`'s trunk with the local history (`<m>` commits)? This force-pushes trunk." On a yes, the same command with the `--carry` options and `--write`. It must end `PUSH_OK`. The push starts a deploy of trunk to the site.

## 5. New site: SSH, the deploy and the theme

The rest goes over SSH as the user's own WordPress.com account. Never type a password and never rotate one: if SSH asks for a password, the key is not attached.

1. Ask the user to open the site's hosting settings in WordPress.com, where SFTP and SSH are turned on, to turn on SSH, attach their SSH key, and give you the SSH user and host shown there (`<user>@ssh.wp.com`). That changes the site's settings, so they do it. WordPress.com takes this from its own dashboard but refuses the team51 CLI unless concierge owns the site, so the dashboard is the way. A site create-site makes belongs to the team's account: the user's own WordPress.com account has to be a member of the site first, or the site's hosting settings are not theirs to open.
2. Check: `ssh -o BatchMode=yes <user>@ssh.wp.com wp option get home` prints the site's address.
3. Wait for the deploy:

   ```bash
   python3 "${CLAUDE_PLUGIN_ROOT}/scripts/check-deploy.py" --repo <site>/wp-content --ref trunk --theme <theme slug> --target-ssh <user>@ssh.wp.com --wait 15
   ```

   `DEPLOY_CHECK_OK` means every theme file the deploy sends is on the site as trunk has it. `DEPLOY_CHECK_DIFF` after the wait lists what is missing or different: check the deployment in WordPress.com before going on.
4. **The theme.** If `ssh <target> wp option get stylesheet` is not the theme's slug, ask, then `ssh <target> wp theme activate <slug>`.
5. **Plugins.** The local site's active plugins are in the pack (step 6) and in the dry run's `PLUGIN` lines. Ask before installing each one the site lacks: `ssh <target> wp plugin install <slug> --activate`. Safety Net belongs on development copies only. A `jetpack-module-off` line names a Jetpack module the content needs; ask before turning it on.

## 6. New site: move the content

Everything local moves, since the site may have been changed after the build:

- every post of every post type (pages, posts, synced patterns, menus, and any other type), in every status but trash, with its author, dates, terms, featured image, meta, comment and ping settings, password and template;
- the whole media library, with titles, captions, descriptions and alt text;
- every category, tag and term of other taxonomies, with parents and term meta;
- the comments, with their threads, but spam and trash;
- the users, without passwords, with their roles and profile fields. Studio's own `admin` is not made: its posts and comments become the site's administrator's;
- the values of the Settings screens (General, Reading, Discussion, Permalinks), the front page and posts page, sticky posts, the default category, the site logo and icon.

It does not move Site Editor templates, parts and styles (step 2 put them in the theme), classic menus, widgets, plugin settings or a plugin's own tables.

1. **Pack**, into the session's scratch folder: outside the site and never in a repository, since it holds the client's content.

   ```bash
   bash "${CLAUDE_PLUGIN_ROOT}/scripts/pack.sh" --site-path <site> --out <scratch>/pack
   ```

   It ends `PACK_OK pack=<id> <type>=<n>... media=<n> terms=<n> comments=<n> users=<n> ...`. Read the `SKIPPED`, `NOT_PACKED` and `UNRESOLVED` lines above it. A `NOT_PACKED wp_template` or `wp_global_styles` line means step 2 was not finished.
2. **Dry run.** The home address is the one the user gave or create-site printed; never read it from the site to pass it back. Ask which login on the site should own the local administrator's posts, when there is more than one administrator.

   ```bash
   bash "${CLAUDE_PLUGIN_ROOT}/scripts/deliver.sh" --pack <scratch>/pack --home-url https://<name>.wpcomstaging.com --target-ssh <user>@ssh.wp.com --target-admin <login> --trash-defaults
   ```

   It ends `DELIVERY_DRY_RUN ...` or `DELIVERY_FAIL reason=<why>`, having printed the whole plan and every problem either way.
3. **Show the dry run**: every `PLAN` line (users, terms, posts, media, comments, settings, the sample post and page `--trash-defaults` moves to the trash), every `WARN`, `PLUGIN` and `IGNORED` line. Point out the settings that change the site's identity, such as `blogname`, and the users it creates with their emails. Leave out `--trash-defaults` if the user wants WordPress's sample post and page kept. On WordPress.com they include the site's starter About page, which holds the slug a build's About page needs.
4. **Ask**: "Deliver this to `https://<name>.wpcomstaging.com`? It creates `<n>` posts, `<m>` files, `<u>` users and `<c>` comments there." Only on a clear yes, the same command with `--write`. It must end `DELIVERY_OK`, after reading everything back.
5. **Delete the pack** when the user is done with it.

## 7. New site: check the pages

```bash
python3 "${CLAUDE_PLUGIN_ROOT}/scripts/check-site.py" --pack <scratch>/pack --source http://localhost:<port> --target https://<name>.wpcomstaging.com
```

Every published post and page, and the front page, is requested on both sites as a visitor, and the text, images and site links of each page's `<main>` are compared. `SITE_CHECK_OK` means they match. For `SITE_CHECK_DIFF`, read each `PAGE differ` line: a missing plugin or Jetpack module, or the site's own additions (a like or share button), are the usual causes. `SITE_CHECK_FAIL reason=gated` means the site shows visitors a log-in or coming-soon page: the delivery's read-back already checked the database; the pages can be checked once it is public.

### Loading times

With Kosh installed, run its performance test on the site once the pages match:

```
/kosh:performance https://<name>.wpcomstaging.com staging
```

This is the first place its timings mean anything: a Studio site sends its pages uncompressed and has no page cache, so nothing measured there says how the site loads. The test only reads pages.

- **Report the findings, and change nothing because of them.** Name what each one belongs to: the theme (an image, a font, a script), a plugin, or the host. The user decides what is fixed, and a fix to the theme goes through the repository.
- **A site visitors cannot open yet** (`gated` above) stops the test. Say that it has not run, and give the command for when the site is public.
- **Without Kosh,** say that loading times were not measured.

Its `functional-design` and `a11y` tests can run against the site too. They are not required.

## 8. Running it again

- The fold, with nothing left in the database, prints `FOLD_NONE`.
- `push-history.sh` refuses once the repository has moved on.
- The same pack delivered again creates only what is missing, and rewrites the posts that point at something it made again. A pack made later, of the same local site, is refused as someone else's content: the site is not empty any more.

## 9. Report

- **Code:** the case; for a new site, the site's address, the repository, the commits pushed and what was carried, and the deploy check; for an existing site, the branch and the pull request.
- **Site Editor:** what was folded, and the commit.
- **Content:** the `DELIVERY_OK` counts, the users created (they set a password with a password reset), the settings changed, the defaults trashed.
- **Loading times:** what Kosh's performance test found on the delivered site and where its report is, or why it has not run.
- **What the site lacks:** each `PLUGIN` line not dealt with.
- **What was skipped or warned:** the pack's `SKIPPED` and `UNRESOLVED` lines, and each `WARN` and `PAGE differ` line.
- **Next:** the staging site with `develop`, after the client's review.

## What stops the delivery

Each refusal ends `DELIVERY_FAIL reason=<why>` and changes nothing:

| Reason | What to do |
|---|---|
| `home-url-mismatch` | The address does not match the site's home. Check the site with the user; never change the address to make it pass. |
| `target-not-empty` | The `BLOCKING` lines name posts that are not WordPress's own and not this pack's. Ask the user; never delete them yourself. |
| `template-missing` | The `MISSING_TEMPLATE` lines name templates the deployed theme lacks. Check the deploy. |
| `slug-taken` | A `CONFLICT` line names a post of the site's own that holds a slug a page needs. The user trashes or renames it. |
| `user-login-taken` | A `CONFLICT` line names a user of the site's that holds a login with another email. The user renames one of them. |
| `media-type-not-allowed` | The site does not take a file type, usually SVG: activate the plugin that allows it, such as Safe SVG. |
| `unknown-post-type` | A post type or taxonomy of the pack is not registered on the site: deploy or activate the code that registers it. |
| `no-administrator` | `--target-admin` names no administrator of the site. |
| `pack-damaged`, `pack-format` | Pack again. |
| `read-back` | Written, but something did not read back as delivered. The `FAILED` lines say what. Report it; do not patch the site by hand. |

## What is not tested

The scripts were run on throwaway Studio sites. These were not run against WordPress.com: `push-history.sh --write`, `check-deploy.py`, and `deliver.sh --target-ssh` (only with local stand-ins for `ssh` and `wp`). Run each dry run first and read its output closely the first time.
