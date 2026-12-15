# studio-site-delivery

Hand a site built on a local WordPress Studio site over to WordPress.com, once, without `studio push`.

Say to Claude:

> Hand my Studio site `example-site` over.

The local site's `wp-content` is a git repository, usually one made from `a8csp-project-template`. What happens depends on it:

| The local repository | What the skill does |
|---|---|
| Has no remote (a new project) | Folds Site Editor changes into the theme. Creates the WordPress.com site and the repository with `team51 wpcom:create-site`, replaces the repository's first commits with the local history, waits for the deploy, and moves everything local to the site: posts, pages, media, terms, comments, users and settings. Then it compares every page with the local site. |
| Has the client's repository as its remote | Folds Site Editor changes into the theme, pushes the branch and opens a pull request into `develop`. It lists the content for an engineer and moves none of it. |

Every step that changes something outside the local site shows what it would do and asks first: creating the site and repository, the force-push, installing a plugin, and the content delivery.

The new site is a production site that serves as staging until the client approves it. Its staging copy, with `develop` connected, is made after that review with `team51 wpcom:clone-site`.

## The scripts

| Script | What it does |
|---|---|
| `fold-site-editor.sh` | Saves the templates, parts, global styles and fonts held in the database into the active theme's files with Create Block Theme's save route, then removes the plugin again if it was not there. It writes `theme.json` back in the theme's own form, and warns about local addresses, term ids and unnamed menus in what it wrote. |
| `pack.sh` | Reads the whole local site into a pack folder. It changes nothing on the site. |
| `push-history.sh` | Replaces the trunk of a repository made moments ago with the local build, carrying files of the repository's first trunk that are named (the agent context files the create command adds). It refuses a repository with other branches, open pull requests or more than 10 commits. |
| `check-deploy.py` | Compares every theme file at a git ref, but what `.deployignore` withholds, with the site's files over SSH; it can wait for a deploy. |
| `deliver.sh` | Delivers a pack to an empty site, over SSH or to another Studio site. A dry run unless `--write`. |
| `check-site.py` | Compares the text, images and site links of each page's `<main>` on the local and the delivered site. |

## What the delivery moves

| What | How |
|---|---|
| Posts of every type | Every status but trash, with author, dates, slug, parent, menu order, template, excerpt, password, comment and ping settings, terms, featured image and meta. |
| Media | The whole library: the original files, in the same year/month folders, with title, caption, description and alt text. The site makes the sizes again. |
| Terms | Every term of every taxonomy but the Site Editor's and classic menus', with parents and meta. A term the site has with the same slug, such as Uncategorized, is used, not made again. |
| Comments | With their threads, approved and held, not spam or trash. |
| Users | Login, email, names, roles and profile fields, without passwords. A user the site has with the same email is used. Studio's own `admin` becomes the site's administrator. |
| Settings | General, Reading, Discussion and Permalinks values, the front page and posts page, sticky posts, the default category, the site logo and icon. |
| Active plugins and Jetpack modules | A report only: which the site lacks. |

Ids in the content are changed to the site's from the parsed blocks: images, covers, galleries, media, files, `wp-image-<id>` classes, pattern and menu references, menu links, query loops' categories, tags, authors, excluded posts and parents, and Latest Posts' categories and author. Upload addresses follow their files.

It does not move Site Editor templates, parts and styles (the fold puts those in the theme), classic menus, widgets, plugin settings, or a plugin's own tables.

## The rules it keeps

- **A dry run first.** Without `--write`, nothing changes.
- **The right site.** The home address given must match the site's exactly.
- **An empty site only.** Its posts of the pack's types may be only WordPress's own, unedited, or ones this same pack made. `--trash-defaults` moves WordPress's sample post and page to the trash.
- **Nothing of the site's own is changed.** It never overwrites or deletes a post, term or user it did not make.
- **Read back.** After writing, it checks every post, file, term, user, comment, reference and setting, and prints one `DELIVERY_OK` line. Anything else is a failure.
- **Safe to run again.** A second run of the same pack creates only what is missing.

## Install

```bash
/plugin marketplace add a8cteam51/claude-code-plugins
/plugin install studio-site-delivery@a8cteam51-claude-code-plugins
```

## Requirements

- The Studio CLI (`studio`), `git`, `python3`, and `gh`, signed in.
- For a new site, the team51 CLI, set up and signed in, and SSH access to the site as your own WordPress.com account, with your key attached to it.
- PHP is the sites' own: the scripts run inside WordPress.

See [CHANGELOG.md](CHANGELOG.md) for what was tested and what was not.
