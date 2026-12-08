# The project folder

Every skill in this plugin works in one **project folder** (also called the
scope root): the folder that holds `research/`, `directions/`, `handoff/` and
the project's dotfiles (`.chosen-direction`, `.theme-path`,
`.design-template`, `.spacefast/`). Every path a skill names, such as
`research/brief.md` or `handoff/source/`, is relative to it.

A script decides which folder that is, so it does not depend on the directory
the session happens to be in. Run it before reading or writing anything:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/project-root.mjs" [--root <folder the user named>]
```

Its last line is the answer:

| Last line | Meaning |
|---|---|
| `HARNESS_ROOT root="<dir>" kind=repository repo="<dir>"` | The session is in a project repository (one generated from `a8cteam51/a8csp-project-template`). The project folder is `<repository>/design/`, so the package is at `design/handoff/`, where html-to-block-theme reads it. |
| `HARNESS_ROOT root="<dir>" kind=named` | The folder the user named. |
| `HARNESS_ROOT root="<dir>" kind=git` or `kind=cwd` | No project repository and no folder named: the git top level, else the working directory. |
| `HARNESS_ROOT_FAIL reason=repository-not-ready` | The repository's `.deployignore` lacks `/design` or `design/**`. The repository is the site's `wp-content` and deploys as it is, so without them a deploy publishes the design. Add the lines the script printed to the repository's `.deployignore`, run the script again, and say in the first report that the file was changed and is to be committed with the design. Write nothing else before the script passes. |
| `HARNESS_ROOT_FAIL reason=inside-repository` | The folder named is inside a project repository but outside `design/`. Stop and say where the project folder is. |
| `HARNESS_ROOT_FAIL reason=no-project-folder` | The working directory is the home directory or the filesystem root. Ask which folder the project is in. |

Use the `root` it prints as the project folder for the rest of the run, and
say it once in the first report.

`--root` takes a project folder only. When the user points at something
inside a project, pass the project folder it belongs to: the folder that
holds `handoff/` for a `handoff/source/` folder, the folder that holds
`directions/` for a direction file. A theme path says nothing about where the
project folder is: leave `--root` out for one, unless the user also named the
project folder.

In a project repository nothing here commits. `design/` is tracked like any
other folder of the repository, and whether `research/` and `directions/` are
committed with `handoff/` is the team's call.
