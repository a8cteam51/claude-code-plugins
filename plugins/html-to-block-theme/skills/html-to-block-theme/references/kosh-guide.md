# kosh guide

Read this at Preconditions step 12 of a run, again at Phase 4, step 5, and at the end of a later change (`change-built-theme`, *Before calling it done*, step 6).

[kosh](https://github.com/a8cteam51/kosh) is the team's QA plugin for Claude Code. It walks a site in a browser of its own, as a visitor would, and writes a report of what it found. Two of its tests are used here: `kosh:a11y`, which reads a site against WCAG 2.2 Level AA, and `kosh:functional-design`, which follows the site's own links at desktop and phone width and reads layout, links, metadata and content. On two builds both were run by hand, four days before one launch and ten days after the other's run, and what they found was fixed after the people who built the views had moved on. Run at the end of the run, the same findings reach the build while it is still open.

kosh is not part of this plugin. It comes from its own marketplace, it brings hooks and a browser MCP server of its own into every session, and whether to have it is the user's decision. So a run asks for it and never depends on it: nothing in this guide is a gate, and a build with no kosh pass is a finished build whose report says so.

What this guide says about kosh was read in kosh 1.4.0: its README, `docs/getting-started.md` and the two skills. The skill names, the report paths and the install command are that version's.

## Is kosh there

Two signals, and the first decides.

1. **The session's skill list.** kosh can be run when `kosh:a11y` and `kosh:functional-design` are both among the skills this session lists. Nothing else proves it: a plugin installed after a session started is on disk and not in that session.
2. **Claude Code's list of plugins** says why it is not:

   ```bash
   bash "<plugin-root>/scripts/kosh-status.sh"
   ```

   Its last line is `H2BT_KOSH status=<enabled|disabled> id=<id> version=<version>`, `H2BT_KOSH status=absent`, or `H2BT_KOSH_FAIL reason=<why>` when the list could not be read. It reads `claude plugin list --json` for a plugin named `kosh` from any marketplace (the list's `id`, `enabled` and `version`, as Claude Code 2.1.333 prints them).

| The session lists both skills | The script says | So | Do |
|---|---|---|---|
| yes | anything | kosh can be run | Record it, with the `version` when the script gives one. A kosh loaded from a folder (`--plugin-dir`) may not be in the list, and still runs. |
| no | `absent` | kosh is not installed | Ask (below). |
| no | `H2BT_KOSH_FAIL` | the list could not be read, so nothing says whether kosh is installed | Say so, with the reason, and ask the user which it is. Installed: they enable it if it is off, and restart Claude Code. Not installed: ask (below). |
| no | `disabled` | it is installed and switched off | Ask the user to enable it (`claude plugin enable <id>`, or `/plugin`) and to restart Claude Code. |
| no | `enabled` | it was installed or enabled after this session started | Ask the user to restart Claude Code. |

## Ask, and wait

When kosh is not there, say so and ask once, in words like these:

> kosh is not installed. With it, the work ends with its accessibility and functional passes on the local site, so that what they find is fixed now and not before launch. To have them, run `/plugin install kosh --marketplace a8cteam51/kosh` (Claude Code 2.1.275 or later), choose **Install for you**, restart Claude Code and start this skill again: it takes up where it stopped. Or tell me to go on without kosh.

Then end the turn and wait for the answer.

- **Never install or enable it yourself,** by the `claude plugin` command or any other way. A plugin's hooks and MCP server run in every later session, and accepting them is the user's step.
- **A restart costs nothing at the point where this is asked.** A run asks at Preconditions step 12, before its analysis, and holds its state on disk; a later change is on disk too. A session that started before the install does not get kosh by waiting.
- **The answer is recorded,** in a run as `kosh` in `run.json`, so that it is asked once. A no is `skip` with the reason `declined`. It is not asked again in that run, and the report says that kosh did not run.
- **When nobody is there to answer** (the user said to run without check-ins), do not wait: record `skip` with the reason `not-installed`, and go on.

## Before the passes

A pass that stops on a permission prompt hours into a run stops the run, so what can be tried while the user is there is tried then (Phase 1, step 7).

- **kosh's browser connects, and shows the site.** Open the site's front page at its `localhost` address with kosh's own browser tool (`mcp__plugin_kosh_playwright__browser_navigate`), read `typeof window.__kosh` and the page's title with its evaluate tool, and close the page. `__kosh` must be an object: where it is not, the browser was started without kosh's collector, which a restart of Claude Code puts right (kosh's own instruction). The browser is kosh's, apart from Claude in Chrome: it is logged out, and it shares nothing with the comparison harness. Tried with kosh 1.4.0 on a Studio 2.1.1 site at `http://localhost:<port>/`: the page loaded logged out with no admin bar, and `__kosh.gate()` read it as not gated.
- **This trial does not prove the passes will run unasked.** kosh approves its browser tools for the turn a test starts in, through the test's own `allowed-tools`; outside a test each call asks, and Claude Code does not offer to remember the answer. kosh has an option that approves them in every session (`approve_browser_tools`), and its `docs/getting-started.md` says what that trades. Name it to the user when a prompt would stall an unattended run. Switching it on is theirs: never do it for them.
- **Writing kosh's results asks like any other file write.** They go to `kosh-reports/` under the folder Claude Code was started in, which is not the site's. Write and remove a file in `kosh-reports/data/` there, so that the prompt comes now.

## Run the passes

On the local site, at its `localhost` address (`run.json` `site.url`), as a `local` site. A run does not test a hosted site: that is not the run's site, and a gated one stops kosh for a login nobody is there to give.

Tried with kosh 1.4.0 on a Studio 2.1.1 site: `kosh:a11y` ran to its report at `http://localhost:<port>/`, over six pages at desktop width and one at phone width, and wrote nothing to the site. `kosh:functional-design` was not tried on a local site.

1. **Make sure the site shows the build.** A page that answers `200` is not proof: a Studio site whose PHP failed answered `200` with a fatal error as its whole page, and kosh's gate check read it as clear. In a run the comparisons of Phase 4, step 1 have just shown every view. Where the site was restarted since, load the front page first.
2. **Take the harness out of the site:** `bash "<plugin-root>/scripts/serve-html.sh" --stop --site-path "<site-path>"`. kosh does not use it, and if a pass waits on a prompt, the site is not left with it. `--ensure` brings it back for a fix.
3. **Run `kosh:a11y`, then `kosh:functional-design`,** each as the skill it is, with the arguments `<site-url>/ local`. One after the other and never together: they share one browser and one site. No builder runs meanwhile.
   - Run them yourself, not in a subagent: kosh's browser tools are refused to a background agent unless the user's option above is on.
   - A pass is long: the one that was tried took some sixty browser calls and about seven minutes, with kosh's whole skill in context. The run's state is on disk before it starts (`SKILL.md` § The run's state is on disk), and each pass's result is copied before the next begins.
   - Each pass follows kosh's own procedure to its end, its report script included. This guide says when a pass runs and what becomes of its result. How the test goes is kosh's.
   - The functional pass acts as a visitor and may send a form. Look for what it left on the site (a form response) and record it under `changed` in `run.json`.
4. **Keep the result with the run.** A pass writes its findings to `kosh-reports/data/qa-report-<type>.json`. Its report script then writes the HTML report to `kosh-reports/` and moves that JSON to `kosh-reports/data/archive/`, under the report's name: the script's last lines print both paths, and the first file is gone (seen with kosh 1.4.0). Copy the archived JSON of each pass to `<site-path>/.h2bt/kosh/` as soon as the pass ends, and note the path of its HTML report: the report is written from the copies, not from memory of the pass.

**A pass that cannot run is not a failed run.** The skills are gone from the session, kosh's browser does not connect, `__kosh` is missing, the pass stops halfway: set `kosh` to `skip` with the reason, keep what a finished pass wrote, and go on. The report says which pass ran.

## What becomes of a finding

A kosh issue is where a check starts. kosh reads the site without the design, the blueprint or the original, and its functional test says itself to investigate before reporting. Read each issue on its page, at the width kosh names, then sort it. All four severities are sorted.

| The issue comes from | Do |
|---|---|
| the theme: a template, a part, a block style, `theme.json`, markup the run wrote | Fix it, at the rung and in the home the guides give. A `critical` or `high` one always. A `medium` or `low` one when the fix is one rule in one place (a token, a block style, a part), and otherwise name it. |
| the design, which draws it so: a colour pair, a heading order, a small target | A defect of the design (`SKILL.md` Phase 1, step 5): fixed when `defects` is `fix`, and otherwise named as the design's. What a `fig-to-html` package lists as built as drawn is named, whatever `defects` says. |
| the live original, which has it too | The "found, not changed" list (`live-site-guide.md` § Defects of the original). |
| content still to come: placeholder copy, an image, a link to `#` | Named with the blueprint's content status. |
| a plugin's own markup | Named, with the plugin. A rule for it follows `block-styles-guide.md` § Selectors that surprise. |
| the local site: no HTTPS, a plugin that is not connected, no SEO or sharing metadata yet, an image whose file the site does not hold | Left for the hosted pass (below). |

- **A fix follows this plugin's rules, not kosh's wording.** A suggestion that would add custom CSS goes up the escalation ladder like any other (`mapping-guide.md` § The escalation ladder), and no fix loosens a rule of `standards.md`.
- **A fix is checked as any change to a built view is:** the view compared again, each view a shared file touches set to `recheck`, the audit run again.
- **A local site that lacks some of its media cannot answer for what sits on an image.** On a local copy of a site, up to ten images a page did not load: text over a cover could not be judged for contrast, nor an empty `alt` against its picture. Name the pages, and leave those checks to the hosted pass.
- **kosh is not run a second time.** The report says which issues were fixed after the pass and were not read by kosh again.
- **Where kosh and the plugin's own checks disagree** (a contrast pair, a target size, a heading), both measured the page: read it again there, and report both numbers.

## What a local pass does not show

The local site is `http`, logged out, with no host cache or CDN, with the content the run wrote, and without what a connected plugin prints. kosh's `local` setting keeps test data and debug output out of its findings, and a pass on the hosted site would flag them.

So the hosted site gets its own passes, after the first deploy and once its content is in. They are the user's step, and the report gives them as commands:

```
/kosh:a11y <dev or staging address>
/kosh:functional-design <dev or staging address>
```

`/kosh:performance`, and for a store `/kosh:shop`, read what a local site cannot answer for at all. Name them beside the two.

## In the report

A run's report, or a later change's pull request, says:

- for each pass that ran: kosh's version, the address, the pages it visited (`visitedPages`), and its issues by severity;
- each `critical` and `high` issue with its page and what became of it; the rest by kind and count;
- which issues were fixed after the pass, and that kosh did not read them again;
- where kosh's HTML reports are, and that `<site-path>/.h2bt/kosh/` holds the JSON;
- that the passes read the local site, with the commands for the hosted one;
- when kosh did not run, or one pass did not: that, the reason (`declined`, `not-installed`, what failed), and the same commands.

## After a later change

The `change-built-theme` skill ends with the same check, on the local site.

- **The user is there, so the ask always waits.** After the install and the restart, the change is on disk and the new session takes it up at that step.
- **A change that alters no page a visitor sees** (a build script, a comment, an editor-only setting) has nothing for kosh to read: say so, and do not run it.
- **A pass picks its own four to six pages.** When it did not visit a view the change touched, say so in the pull request, and do not count that view as read.
- **Only what the change touched is the change's.** An issue there is fixed or named. An issue anywhere else is named in the pull request as found and not this change's, as with the audit (*Before the first edit*, step 6): no pass is run before the change to prove it.
- **With no Studio site,** kosh is not run: the pull request gives the commands for the dev site.
