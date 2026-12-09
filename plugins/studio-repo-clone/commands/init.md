---
description: Scaffolds a local WordPress site whose wp-content is a cloned repo, named by an explicit project name. Use when the user wants to set up a local WP site from an a8c repo for Studio.
argument-hint: <owner/repo|git-url> [project-name]
allowed-tools: Bash, AskUserQuestion, Read
---

# /studio-repo-clone:init

The `clone-new-site` skill, started with its inputs as arguments. The workflow is written once, in that skill: read `${CLAUDE_PLUGIN_ROOT}/skills/clone-new-site/SKILL.md` and follow it from its Step 1 to its end, constraints included, with the differences below.

The skill's text reaches you as a file you read, so its placeholder for the plugin's folder (`CLAUDE_PLUGIN_ROOT`, written with a dollar sign and braces) is not filled in, and the shell does not have it set. The folder is `${CLAUDE_PLUGIN_ROOT}`: write that path in the placeholder's place in every command you run from the skill.

All filesystem mutations, git auth preflight, `.gitignore` patching, and Studio invocation are delegated to `${CLAUDE_PLUGIN_ROOT}/scripts/scaffold.sh`. Your job is to gather inputs, choose the target directory, and invoke the script. Never replicate the script's behaviour inline; that breaks the repeatability guarantee.

## Inputs

Parse `$ARGUMENTS` as up to two whitespace-separated tokens:

- Token 1: repo (`owner/repo` shorthand or git URL — required). It takes the place of the skill's Step 0.
- Token 2 (optional): project name. If present, it must be a valid directory name (lowercase, digits, hyphens, underscores).

If the repo is missing, ask via AskUserQuestion (free-text via "Other"). Do not proceed without one.

## Where this differs from the skill

- **Step 1, the project name.** If token 2 was provided and is valid, use it and confirm it in plain text, without asking: an argument is a name the user stated as the project name. Otherwise follow the skill's Step 1 as written.
- **Step 4, the script.** `--repo` is token 1, as given.
- **Recovery.** Where the skill says to re-trigger the workflow, that is running `/studio-repo-clone:init` again.
