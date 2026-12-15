---
name: fig-to-block-theme
description: This skill should be used when one request asks for both ends, a Figma `.fig` file in and a WordPress block theme out — "take this .fig all the way to a block theme", "convert this Figma file to a block theme on a new Studio site", "do a fresh conversion of this Figma to a tested block theme", "from Figma to WordPress in one go", "set up the project and build the theme from this .fig". It runs the whole chain in one session without a person between the stages: it sets up the project's repository as a Studio site when there is none, runs fig-to-html, commits the design, runs html-to-block-theme and, with Kosh installed, its tests and their fixes. A request for the HTML alone is fig-to-html's. A request to build from HTML that already exists is html-to-block-theme's.
---

# From a `.fig` to a block theme, in one run

Three skills take a Figma file to a built theme: `studio-repo-clone:clone-new-site` makes the site, `fig-to-html:fig-to-html` makes the design package and, with Kosh installed, tests its pages, and `html-to-block-theme:html-to-block-theme` builds from it and, with Kosh installed, tests what it built. Each was written to be started by a person: it asks its questions when it starts and ends on a report that tells the person what to run next.

This skill does none of their work. It holds what is between them, so that nobody has to be there after the start:

- every question the three would ask, asked once, before any work;
- each stage's report taken as the start of the next stage, and not as the end of the turn;
- the commit of the design, which no stage makes.

Follow each skill as it is written. Where one says to ask the user something this skill already asked, use that answer and do not ask again. Where one ends by telling the user the next step, take that step.

**The repository is always one made from [`a8cteam51/a8csp-project-template`](https://github.com/a8cteam51/a8csp-project-template),** which is public, in any organisation: html-to-block-theme's template mode and fig-to-html's `design/` folder are written for it. A new one is made in `<org>`, the organisation html-to-block-theme's settings name: `${user_config.github_org}`. A value that is empty, or that is still a placeholder and not a value, is `a8cteam51`.

## 1. Can this session finish

Check now. Each of these is checked by a later stage too, but only when that stage starts, which here is after the conversion.

1. **The skills are in the session.** It lists `fig-to-html:fig-to-html` and `html-to-block-theme:html-to-block-theme`, and `studio-repo-clone:clone-new-site` when a site is to be made. One missing: stop, name the plugin, and say that a session keeps the plugins it started with, so it is installed and then asked for again in a new session.
2. **html-to-block-theme's preconditions 1 and 4**: the session is on the pinned model, and the browser tools, the Studio validator and its two subagent types are there. Read them in that skill and run them as written, but for one thing: precondition 4 records whether Kosh is installed in the site's `run.json`, and there may be no site yet. Here, only tell the user which it is. html-to-block-theme writes `run.json` itself when step 6 starts.
3. **Whether Docker is running.** `docker info`, with a time limit, since a stuck engine never answers. This is not a precondition: only tell the user which it is, now. The build ends by running the repository's own integration and end-to-end suites, and only when Docker is already running: it never starts it. With Docker stopped the report says that neither suite ran, and the user finds that out hours later unless they hear it here, where they can still start it.

## 2. Ask everything once

Take each answer from the request where it gives one. Ask for all the rest in one message, and ask nothing the request already answers. A request that answers everything gets no question.

**The site and its repository.** One of three, and the first that the request fits:

| The request names | Then |
|---|---|
| A Studio site that exists | Its `wp-content` must be a clone of a repository generated from `a8cteam51/a8csp-project-template`, in any organisation. Nothing is made. |
| A repository that exists (`owner/name`) | A new Studio site is made from it. Ask the site's name when the request gives none; the repository's name is the default. |
| Neither, or a new project | A repository is made from the template in `<org>`, then a site from it. Ask the repository's name and a one-line description. The name is lower case, starts with a letter and has single hyphens between letters and digits, as the template's fill-in requires. When step 3 makes it with `gh`, also ask its title and its PHP prefix, and say the defaults the name gives: the name with each hyphen a space and each word capitalised; the name with each hyphen an underscore, cut to 15 characters, with no underscore at the end. The prefix is 4 to 15 characters: a name shorter than four characters gives no default, so ask for one. Making a repository is done on the user's word, never assumed: when the request does not say to make one, ask. |

A new site also needs where it goes (default: beside the user's other Studio sites, as `clone-new-site` works out) and whether `WP_DEBUG_LOG` is on (default: on). Say the defaults in the question, so that one answer settles them.

**The design.** fig-to-html's questions, from its step 1: the `.fig` file; what is to be converted; whether there are 1:1 PNG exports; what the designer or client said that is not in the file; whether there is an earlier package to add to. The last is answered by looking in `<repository>/design/handoff/` once the repository is there.

**What happens without them.** Say it in the same message, so that it is agreed to and not found out: the run commits the design and builds the theme on a branch it makes (`add/block-theme`, or the name the user gives); it pushes nothing and opens no pull request; it takes hours and drives the user's Chrome for most of them; with Kosh, it tests the pages and then the built site, and each time fixes what the tests find and tests once more.

## 3. Bring forward what would need them later

In this order, and all of it before telling the user they can leave.

1. **Find the frames.** Run fig-to-html's step 2 now, on the file alone: it needs no site and no repository. Its second round of questions (which node, which mobile frame pairs with which desktop frame) is the last thing the design needs from the user.
2. **Make the repository,** when one is to be made. In `a8cteam51`, with the `team51` command:

   ```bash
   team51 github:create-repository <name> --type=project --description="<description>" --no-interaction
   ```

   It makes `a8cteam51/<name>` from the template and returns when the repository has filled in its own names. It makes no site on any host.

   Otherwise with `gh`, signed in as someone who may make repositories in `<org>`. The template's fill-in workflow renames everything after the repository, and it reads two of the repository's custom properties to do it, which this makes by hand:
   1. **The organisation has the two properties,** `human-title` and `php-globals-short-prefix`: `gh api orgs/<org>/properties/schema --jq '.[].property_name'` lists both. Without them the fill-in fails. Defining them is an organisation owner's step, done once, and not this run's: when either is missing, stop, and give the user the two commands, `gh api -X PUT orgs/<org>/properties/schema/human-title -f value_type=string` and the same for `php-globals-short-prefix`. A personal account has no custom properties, so the repository is made in an organisation.
   2. **Make it:** `gh repo create <org>/<name> --template a8cteam51/a8csp-project-template --private --description "<description>"`.
   3. **Give it the two values:** `gh api -X PATCH repos/<org>/<name>/properties/values --input -`, with `{"properties":[{"property_name":"human-title","value":"<title>"},{"property_name":"php-globals-short-prefix","value":"<prefix>"}]}` on standard input.
   4. **Start the fill-in:** `gh api repos/<org>/<name>/dispatches -f event_type=fill_scaffold`. A repository made from a template gets its files a moment after it is made: dispatch once `gh api repos/<org>/<name>/contents/.github/workflows/fill-in-scaffold.yml` answers.
   5. **Wait for it.** Its run is named "Fill in the Scaffold Placeholders" (`gh run list -R <org>/<name> --json databaseId,name,status,conclusion`). It may not be listed straight after the dispatch: list again every fifteen seconds until it is. Follow it with `gh run watch <id> -R <org>/<name> --exit-status`, with a time limit of fifteen minutes. One run in our organisation took three minutes. When it succeeds it deletes its own workflow file. A run that fails leaves the repository unfilled: stop, and say so with the run's address. No run five minutes after the dispatch means GitHub Actions is off in `<org>`, or does not allow the actions the fill-in uses: stop, and point the user to html-to-block-theme's README, § Another agency.

   Without either command, the repository is the user's to make, as the template's README describes: ask for its name once it exists.
3. **Make the site,** when one is to be made: follow `studio-repo-clone:clone-new-site` with the repository, and the name, folder and `WP_DEBUG_LOG` answer from step 2. The name was asked for here as the project's name, so that skill's own question about it is answered.
   - **Without Safety Net, for a repository this run made.** When item 2 has just made the repository, pass `--no-safety-net`, provided the script's `--help` lists it: the site starts empty and no database is pulled into it in this run, so it holds nothing for Safety Net to protect. A `studio-repo-clone` whose script does not list the flag is older: make the site as usual and say in the report that Safety Net is installed.
   - **With it, for a repository that already existed.** It may belong to a live project, and its site may later hold that project's data.
4. **Make the branch,** in `<site>/wp-content`: `git switch -c <branch>` from the default branch, where `<branch>` is the name the user gave in step 2 and `add/block-theme` when they gave none. A repository already on a feature branch of the user's stays on it, and that branch is `<branch>`. The design and the theme are both committed to it. `trunk` and `develop` deploy, so nothing is committed to either. `clone-new-site` ends by saying not to touch the cloned repository's history: that rule is about its own setup, and the branch and the commits of this run are made after it, by this skill.
5. **Try the permissions.** Run html-to-block-theme's trial (*Then try everything the unattended run needs*, in its preconditions) as far as it goes without a design: the writes in the theme directory and in `.h2bt/`, `render-probe.sh`, the validator, the site's front page and `wp-admin/` in Chrome, and with Kosh its two skills. Opening the harness needs a design file and waits. html-to-block-theme runs its whole trial again when it starts, and by then nothing in it should ask.

Then tell the user, in one line, that nothing more is needed from them, and go on in the same message.

## 4. The design

Follow `fig-to-html:fig-to-html` with the answers from step 2 and the frames from step 3, and with the repository as where the package goes (`out-root.mjs --out <site>/wp-content`). It writes `design/handoff/`.

Its report is not the end of the turn. Keep what it says for step 7 and go on.

With Kosh installed, its step 10 tests the pages, fixes what is the pages' own and tests once more. That is part of this step, and step 3 has already tried the permissions it needs.

**If its package check fails** (its step 9), stop here and say what failed. A theme built from a package that does not pass is hours spent on the wrong thing.

## 5. The commit

In `<site>/wp-content`, on the branch from step 3:

```bash
git add design/handoff .deployignore .gitignore
git commit -m "Add the design handoff"
```

Add `design/kosh-findings.md` to the commit when fig-to-html wrote one: it is the record of the tests on the pages.

`design/extract/` is ignored by git and stays out. The two ignore files are in the commit because a step before this one may have changed them: fig-to-html adds its lines in a repository that lacked them, and `studio-repo-clone` adds the Studio lines to `.gitignore` when it makes a site from a repository that lacked those. html-to-block-theme asks about any uncommitted change outside `design/` before it builds, and nobody is there to answer.

## 6. The theme

Follow `html-to-block-theme:html-to-block-theme` for the site. It finds the repository's design by itself. Everything it asks at its start has an answer already: the site, the design, and the branch.

It runs to its report by its own rules, and with Kosh installed through its Phase 5. Its stops are this run's stops. Its package check at the start is the one step 4 ran: if it fails there, stop as step 4 does, and do not ask whether to go on.

## 7. The report

One message, at the end. html-to-block-theme's report leads: it opens with where everything is. Add to it, briefly:

- from fig-to-html's report, what the build could not know: what was inferred, what the package still lacks, and what the design fails that is the designer's to fix;
- the typefaces, in full: each family the design uses, the weights, and the font file the theme ships for it. Then any the design names that was substituted, with what stands in for it, and any that was left out, with why. "None substituted" on its own says nothing a reader can check;
- the branch, the commits on it, and that nothing was pushed;
- the repository and the site that were made, when either was, and whether the site has Safety Net. A site made without it gets it when a database is pulled into it with `studio-repo-clone`.

## After an interruption

The stages keep their own state, and what exists says where the run is:

| What exists | Take it up at |
|---|---|
| No site | Step 3 |
| A site, and no `design/handoff/views.md` in its repository | Step 4 |
| `design/handoff/` with uncommitted files | Step 5 |
| The design committed, and no `<site>/.h2bt/run.json` | Step 6 |
| `<site>/.h2bt/run.json` | Step 6: html-to-block-theme resumes its own run from that file |

The table says where to start. Before the step it names, check three things it does not show:

- **The repository.** Never make one that exists: `gh repo view <owner>/<name>` says whether step 3 already made it. When it did, go on to the site, unless it still holds `.github/workflows/fill-in-scaffold.yml`. Then its fill-in did not finish. Read its latest fill-in run with `gh run list`. With none, give it the two values it lacks, start the fill-in and wait, as step 3 does. A run that is queued or in progress is followed with `gh run watch`, as step 3 does, and is never dispatched again: a second fill-in would race the first. A run that failed stops this run, as in step 3.
- **The branch.** `<site>/wp-content` must be on the run's branch before anything is written or committed. The run's branch is the one step 3 chose: the name the user gave, the user's own feature branch when the repository was already on one, and `add/block-theme` only when neither. `git switch <branch>` when it exists, `git switch -c <branch>` when it does not. When the conversation no longer says which it was and the repository is on a feature branch, that branch is it: do not make a second one. A commit on `trunk` or `develop` is a deploy.
- **The package.** Before step 5 commits, run fig-to-html's package check again (its step 9). An interrupted conversion can leave a package that never passed it: then go back to step 4 and let fig-to-html finish. The same when Kosh is installed and `design/kosh-findings.md` is missing, or its first line is not `Status: done`: fig-to-html's step 10 was interrupted, and fig-to-html takes it up from that line.

Do not ask step 2's questions again when the conversation still holds the answers.

## What stops the run

- A missing skill, or a precondition of step 1 that does not hold.
- A question of step 2 or step 3 with no answer.
- An organisation without the template's two custom properties.
- A repository or a site that could not be made, a fill-in that failed included. Do not repair a half-made one: say what was left behind.
- fig-to-html's package check failing.
- Whatever html-to-block-theme names under *Things that should stop the run*.

A stage's report never stops it.
