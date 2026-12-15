---
name: design-to-block-theme
description: This skill should be used when a design made with sp-site-design-harness has been approved and one request asks for the built theme — "the partner signed off, build the theme", "take the approved design all the way to a block theme", "package the design and build it", "finish the handoff and build the site", "from the design to WordPress in one go". It runs the rest of the chain in one session without a person between the stages: it packages the design with the harness's `/prep-handoff`, checks the package, sets up the project's repository as a Studio site when there is none, commits the design, runs html-to-block-theme and, with Kosh installed, its tests and their fixes. A request for the package alone is `/prep-handoff`'s. A request to build from a package that is already committed is html-to-block-theme's. A Figma `.fig` file is `fig-to-block-theme`'s.
---

# From an approved design to a block theme, in one run

A design made with sp-site-design-harness reaches a built theme through two skills: `sp-site-design-harness:prep-handoff` writes the handoff package and, with Kosh installed, tests its pages, and `html-to-block-theme:html-to-block-theme` builds from it and, with Kosh installed, tests what it built. A third, `studio-repo-clone:clone-new-site`, makes the site when there is none. Each was written to be started by a person: it asks its questions when it starts and ends on a report that tells the person what to run next.

This skill does none of their work. It holds what is between them, as `fig-to-block-theme` does for a Figma file, so that nobody has to be there after the start:

- every question the stages would ask, asked once, before any work;
- each stage's report taken as the start of the next stage, and not as the end of the turn;
- the commit of the design, which no stage makes.

Follow each skill as it is written. Where one says to ask the user something this skill already asked, use that answer and do not ask again. Where one ends by telling the user the next step, take that step.

Several steps here are `fig-to-block-theme`'s, unchanged. Read `../fig-to-block-theme/SKILL.md` now: this skill names the step and says only what differs.

## 1. Can this session finish

`fig-to-block-theme` step 1, with `sp-site-design-harness:prep-handoff` in the place of `fig-to-html:fig-to-html` in its list of skills.

## 2. Where the design is, and how far it has come

Run `prep-handoff`'s Step 0. It finds the project folder and says which stage the design is at.

| Stage it finds | Then |
|---|---|
| 1, 2 or 3: no direction chosen, no `DESIGN.md`, or the set of views is not complete | Stop. The design is not finished, and finishing it needs the designer and then the partner: `/prep-handoff` takes it from here. |
| 4: the set is complete and nothing says the partner has signed off | Ask, in step 3. This run starts on a yes. |
| 5, 6, or done | Go on. Stage 6 is a packaged design whose pages Kosh has not finished testing: `prep-handoff` takes it up in step 5 here. |

Partner review is the one stage that cannot run without a person, so this run begins after it.

## 3. Ask everything once

Take each answer from the request where it gives one. Ask for all the rest in one message, and ask nothing the request already answers.

**The sign-off,** when step 2 found stage 4: has the partner approved the full set of views?

**The site and its repository.** The build needs the package inside the `wp-content` of a Studio site, and that `wp-content` a clone of a repository generated from `a8cteam51/a8csp-project-template`. Step 0's last line says which case this is:

| The project folder | Then |
|---|---|
| `kind=repository`, and the repository is a Studio site's `wp-content` | Nothing is made and nothing is moved. |
| Anywhere else, and the request names a Studio site that exists | Its `wp-content` must be such a clone. The package is copied into it in step 5. |
| Anywhere else, and the request names a repository, or neither | `fig-to-block-theme` step 2's table, its second and third rows, with their questions. The package is copied into the new site's repository in step 5. |

**The branch,** when the user wants a name other than `add/block-theme`.

**What happens without them.** Say it in the same message, so that it is agreed to and not found out: the run packages the design, commits it, and builds the theme on a branch it makes; it pushes nothing, opens no pull request and puts nothing on a shared site; it takes hours and drives the user's Chrome for most of them; with Kosh, it tests the pages and then the built site, and each time fixes what the tests find and tests once more.

## 4. Bring forward what would need them later

`fig-to-block-theme` step 3, items 2 to 5: the repository, the site, the branch and the trial of the permissions. Its item 1 is about a `.fig` file and has nothing to do here.

Then tell the user, in one line, that nothing more is needed from them, and go on in the same message.

## 5. The package

Follow `sp-site-design-harness:prep-handoff` from the stage step 2 found. With the sign-off given, that is its Step 5, and with Kosh installed its Step 6: it writes `decisions.md`, checks the package, then tests the pages, fixes what is theirs and tests once more. Step 4 has already tried the permissions that needs.

Its report is not the end of the turn. Keep what it says for step 8 and go on.

**If its package check still fails** when that step ends, stop here and say what failed. A theme built from a package that does not pass is hours spent on the wrong thing.

**A package outside the site's repository** is copied in now, whole and unchanged, with each file's time kept: `mkdir -p "<site>/wp-content/design"`, then `cp -Rp "<project folder>/handoff" "<site>/wp-content/design/handoff"`, and `cp -p "<project folder>/kosh-findings.md" "<site>/wp-content/design/"` when `prep-handoff` wrote one. `prep-handoff` knows a finished package by `decisions.md` being newer than every file in `source/`, and a copy that gives every file the time of the copy loses that. A `design/handoff/` that is already there is never overwritten: stop and say what is in it. Then run `prep-handoff`'s Step 0 again from the repository. It must end `kind=repository`; when it ends `repository-not-ready` instead, add the lines it prints to `.deployignore` and run it again, since without them a deploy publishes the design. `research/` and `directions/` stay where they were, and the report says so.

## 6. The commit

`fig-to-block-theme` step 5, with `prep-handoff` where it names fig-to-html as the writer of `design/kosh-findings.md`. In a repository whose project folder is `design/`, `research/` and `directions/` may be uncommitted too: whether they are committed is the team's call, so leave them and say in the report that they are not committed.

## 7. The theme

`fig-to-block-theme` step 6. Where it names its step 4, that is step 5 here: html-to-block-theme checks the package again when it starts, and a failure there stops the run without a question, as step 5 does.

## 8. The report

One message, at the end. html-to-block-theme's report leads: it opens with where everything is. Add to it, briefly:

- from `prep-handoff`'s report, what the build could not know: the content status of each page (its placeholder text, images and links that go nowhere yet), and what `DESIGN.md` had to be corrected for;
- the typefaces, as `fig-to-block-theme` step 7 asks for them;
- the branch, the commits on it, and that nothing was pushed;
- the repository and the site that were made, when either was, and whether the site has Safety Net;
- where the package was copied from, when it was, and that `research/` and `directions/` are still there;
- the next step, which this run does not take: `studio-site-delivery:deliver-site` hands the build over. For a new project it creates the WordPress.com site and repository, puts the local history in the repository, and moves the site's content there; for a site that exists it opens a pull request into `develop`. It asks before each step that changes something outside the local site.

## After an interruption

The stages keep their own state, and what exists says where the run is. Read the rows from the top and take the first that fits:

| What exists | Take it up at |
|---|---|
| No site, when one was to be made | Step 4, whatever state the package is in |
| A site, and a project folder whose `prep-handoff` Step 0 does not say done | Step 5 |
| A finished package outside the site's repository | Step 5, the copy |
| `design/handoff/` in the repository with uncommitted files | Step 6 |
| The design committed, and no `<site>/.h2bt/run.json` | Step 7 |
| `<site>/.h2bt/run.json` | Step 7: html-to-block-theme resumes its own run from that file |

Before the step the table names, check what `fig-to-block-theme` checks after an interruption: the repository, the branch and the package. For the package, that is `prep-handoff`'s check and not fig-to-html's.

Do not ask step 3's questions again when the conversation still holds the answers.

## What stops the run

- A missing skill, or a precondition of step 1 that does not hold.
- A design that is not finished, or a set the partner has not signed off (step 2).
- A question of step 3 with no answer.
- A repository or a site that could not be made. Do not repair a half-made one: say what was left behind.
- The package check still failing when `prep-handoff` ends.
- A `design/handoff/` already in the repository that the package would overwrite.
- Whatever html-to-block-theme names under *Things that should stop the run*.

A stage's report never stops it.
