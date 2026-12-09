#!/usr/bin/env node
// The project folder: the one that holds research/, directions/ and handoff/. One rule for every
// skill, so that the place does not depend on the directory the session happens to be in.
//
//   project-root.mjs [--root <dir>] [--cwd <dir>]
//
//   In a project repository   <repository>/design, wherever in the repository the session is.
//                             html-to-block-theme reads the package from there, at design/handoff.
//   --root <dir> elsewhere    that directory: a project folder the user named.
//   Neither                   the git top level of the working directory, else the working
//                             directory. Never the home directory or the filesystem root.
//
// What a project repository is, and the two .deployignore lines that keep the design out of a
// deploy, are in project-repository.mjs, which fig-to-html shares.
// --root inside the repository names the repository, design/ or a folder in design/. Any other
// folder of the repository is refused, for the same reason.
//
// The last line says what happened:
//   HARNESS_ROOT root="<dir>" kind=repository repo="<dir>"
//   HARNESS_ROOT root="<dir>" kind=named | git | cwd
//   HARNESS_ROOT_FAIL reason=<why> ...        exit 1

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { existing, failAs, isProjectRepository, option, topLevel, withheld } from './project-repository.mjs';

const fail = failAs('HARNESS_ROOT');

const cwd = path.resolve(option('--cwd') || process.cwd());
// --root may name a directory that is still to be made.
const named = option('--root') ? path.resolve(cwd, option('--root')) : null;

const repo = topLevel(named || cwd);

if (!repo || !isProjectRepository(repo)) {
	const root = named || repo || cwd;
	if (root === path.parse(root).root || root === os.homedir()) {
		fail('no-project-folder', `${root} is not a project folder. Ask which folder the project is in, and pass it as --root.`);
	}
	console.log(`HARNESS_ROOT root="${root}" kind=${named ? 'named' : repo ? 'git' : 'cwd'}`);
	process.exit(0);
}

const root = path.join(repo, 'design');
if (named) {
	const at = path.join(fs.realpathSync(existing(named)), path.relative(existing(named), named));
	if (at !== repo && at !== root && !at.startsWith(root + path.sep)) {
		fail('inside-repository', `${named} is inside the project repository ${repo}, which deploys as it is. The project folder is ${root}.`, ` repo="${repo}"`);
	}
}

if (!withheld(path.join(repo, '.deployignore'))) {
	fail('repository-not-ready', `Add to ${path.join(repo, '.deployignore')} before writing anything, then run this again:\n  /design\n  design/**`, ` repo="${repo}"`);
}

console.log(`HARNESS_ROOT root="${root}" kind=repository repo="${repo}"`);
