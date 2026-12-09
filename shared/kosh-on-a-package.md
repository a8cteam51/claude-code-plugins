# Testing a handoff package with Kosh

The two producers of a handoff package, fig-to-html and sp-site-design-harness, each end by testing the pages they wrote, when the Kosh plugin is installed. This is that step, written once. Each producer's skill says when it runs, and gives the few things this document leaves to it (§ What the producer's skill gives).

One file. Each plugin that ships it has a symlink to `shared/kosh-on-a-package.md` at the root of the repository, because a plugin cannot read another plugin's files: installing a plugin puts a copy of this file in the symlink's place. Edit it there.

[Kosh](https://github.com/a8cteam51/kosh) is a separate plugin. It tests pages as a visitor meets them: its functional test follows the links and looks at each page at desktop and phone width, and its accessibility test checks the pages against WCAG 2.2 Level AA. A session has it when it lists the skills `kosh:functional-design` and `kosh:a11y`.

`<out>` below is the folder that holds `handoff/`.

The step is part of the producer's run. Nobody is asked anything in it, and the turn ends with the producer's report.

## Before the run leaves the user

The tests run at the end of the producer's run, when nobody may be there, and Claude Code asks before a session may start a Kosh test by itself. So bring that prompt forward, at the point the producer's skill names:

- Tell the user whether Kosh is installed.
- With Kosh installed, invoke `kosh:functional-design` and then `kosh:a11y` with the Skill tool, and follow neither: this only brings their prompt forward. Tell the user first that two prompts are coming, and to choose the answer that does not ask again when the prompt offers one. No prompt means the session's permission mode or a rule already allows it.
- If a call is refused, do not call again. The step then runs no test (§ Without the tests).
- Do not load a page in Kosh's browser as a trial.

## Without the tests

- **Kosh is not installed:** skip the step, and say in the report that the pages were not tested and why.
- **Kosh is installed and its prompt was refused:** run no test. Write `<out>/kosh-findings.md` with `Status: done` and the reason on the next line, so that a run taken up later does not come back here, and say the same in the report.

## Where the step keeps its place

In the first line of `<out>/kosh-findings.md`, which is beside `handoff/` and not in it: `Status: testing`, `fixing`, `retesting` or `done`. Write the file with `Status: testing` before the first test, and change the line as each step below says.

A run that finds the file takes the step up from that line:

| The line | Take it up at |
|---|---|
| `testing` | Step 1, from the start: run both tests again. |
| `fixing` | Step 3, from the first `fix` row whose last column is empty. |
| `retesting` | Step 4, again. |
| `done` | The report. |

No file means the step has not started. A file at `done` stands for the pages as they were when it was written. When a page has been written or changed since, which the producer's skill says how to tell, rename the file `kosh-findings-<the date it was written>.md` and start a new one.

## 1. Run the two tests, one after the other

They share one browser, Kosh's own. Serve `<out>/handoff/source/` on loopback, as the producer's skill says. Invoke the skill `kosh:functional-design` with the Skill tool and `<address of the home view> local`, follow it to its end, then `kosh:a11y` with the same.

- Follow each skill as Kosh wrote it. Do not shorten a test, and fix nothing while one runs: a finding fixed in the middle of a test is missing from the report that should hold it.
- Run every command of a test from the folder the session started in, and write nothing of Kosh's anywhere else. Kosh's browser records each page it loads in `kosh-reports/` there. In one trial the reports were written from another folder, and both came out with no list of pages.
- Only these two. Kosh's performance and AEO tests say little about pages served from this computer, and its shop test needs a shop.
- **The pages are not a WordPress site, and Kosh's tests are written for one.** Three things follow, each seen in a trial on one package:
  - A test asks for more pages than a small package has. Test every page in `source/`, and write the test's report all the same.
  - A test asks the site for its list of published pages, and a folder of files has none. The pages are the files in `source/`: load each by its address.
  - A test loads an address that does not exist, to see the 404 page. The server answers it, not the design. When the package has a 404 view, load that view by its own address as well.
- Nobody is there to answer Kosh. Where a test would wait for the user, do not wait, do not ask, and do not send a notification: that test cannot finish.
- A test that cannot finish (its browser does not start, a tool call is refused) is not the run's failure. Say which test and why in the report, and carry on with the other. When neither could run, go to step 5.

## 2. Write every finding down before fixing one

In `<out>/kosh-findings.md`, under its status line: a table with a row for each finding in the two reports' JSON, at every severity, and for each of the functional report's open questions. Its columns are the test, the severity, the finding in a line, the pages, what is done with it, and a last column that is empty until step 3 or 4 fills it. What is done with it is one of:

| | When | Then |
|---|---|---|
| `fix` | The page is wrong, in a way that is the producer's to put right. The producer's skill says what that covers. Every finding is this unless it is one of the rows below. A low severity does not excuse one. | Step 3. |
| `design` | The design itself has the fault, and putting it right would change the look: a colour, a size, the spacing between controls, the wording. Also a finding that asks for more than the team's standard where that standard is met: a 48px tap target where the standard is 44px. | Not changed. The producer's skill says where it is recorded, with the measured value and the value asked for. |
| `content` | A placeholder, or a `#` link, that the content status in `views.md` already lists. It looks unfinished because it is. | Not changed. Name the content-status entry. |
| `the site's` | What only a built site or its server supplies: the page for an address that does not exist, when the package has no 404 view; a meta description and share tags; a site icon; HTTPS. | Not changed. html-to-block-theme's own tests look at these on the built site. |
| `not so` | Checked on the page and found wrong, with the measurement that shows it: the computed contrast, the element's accessible name, its size. Never without one. In the trial, the accessibility test's contrast script read past a button's gradient and reported 1:1, where the colours measure above 6:1. | Not changed. Give the measurement. |
| `needs the user` | The fix needs a fact nobody here has: the real address a `#` link should go to, a choice between two readings of a note. | Listed in the report as theirs. |

Record each `design` row now, where the producer's skill says. Set the status to `fixing` only when the table is whole. With no `fix` row, skip steps 3 and 4.

## 3. Fix every `fix` finding

In the pages and in `site.css`, by the rules the producer's skill writes them to: what every page shares first (`site.css`, the header, the footer), then each page. One fix often answers several findings; say so in each row. After each, write in the row's last column what changed and where, or what was tried and why it did not hold.

Then do what the producer's skill asks after a fix, and run the package check again. It must pass.

## 4. Test again, once

Set the status to `retesting`. First copy each HTML report of step 1 to a name of its own beside it (`<name>_first.html`): Kosh names a report by site, test and day, so a second test on the same day writes over the first one's HTML. Run again each test that had a `fix` finding, in the same way.

Then, for each `fix` row, add `gone` or `still there` to its last column from the new report. A finding that is new in the second report is added as a row, with whether a fix of step 3 caused it.

**Nothing the second test finds is fixed, and there is no third test.** What it leaves is said in the report, first. When the build goes on to a theme, html-to-block-theme tests the built site and fixes what is the build's.

## 5. Go to the report

Stop the server, and set the status to `done`. It is `done` too when no test could run, with the reason on the next line.

The producer's report then says, under **Kosh**:

- whether the tests ran, and if not, why (not installed, the prompt refused, or what stopped a test);
- first, each finding the second test still has, or that a fix caused;
- the absolute paths of the HTML reports, first and second, which are in `kosh-reports/` in the folder the session started in;
- the count of findings by test and severity, before and after;
- the table from `kosh-findings.md`, in full;
- that the pages were tested as files on this computer, so what only a built site has was not.

In a project repository `<out>` is `design/`. `kosh-findings.md` is the record of the tests and not part of the package: commit it with the design to keep it.

## What the producer's skill gives

- When the prompt is brought forward (§ Before the run leaves the user).
- How the pages are served.
- What `fix` covers, and the rules a fix is written to.
- What `design` covers, and where a `design` finding is recorded.
- What is done after a fix, before the package check.
- How to tell that a page has changed since a file at `done` was written.
