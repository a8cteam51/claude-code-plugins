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
// A project repository is one generated from a8cteam51/a8csp-project-template: it has
// mu-plugins/mu-loader.php and depends on a8csp/configs. The repository is the site's wp-content
// and deploys as it is, so two lines have to be in its .deployignore before anything is written,
// or a deploy publishes the design under /wp-content/design/:
//   /design
//   design/**
// The template writes the first with the leading slash, which keeps a nested design/ folder
// deploying; a line without it is accepted too.
// --root inside the repository names the repository, design/ or a folder in design/. Any other
// folder of the repository is refused, for the same reason.
//
// The last line says what happened:
//   HARNESS_ROOT root="<dir>" kind=repository repo="<dir>"
//   HARNESS_ROOT root="<dir>" kind=named | git | cwd
//   HARNESS_ROOT_FAIL reason=<why> ...        exit 1

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
const option = (name) => {
	const at = args.indexOf(name);
	return at === -1 ? null : args[at + 1] || null;
};

const fail = (reason, detail, extra = '') => {
	console.error(detail);
	console.log(`HARNESS_ROOT_FAIL reason=${reason}${extra}`);
	process.exit(1);
};

const cwd = path.resolve(option('--cwd') || process.cwd());
const named = option('--root') ? path.resolve(cwd, option('--root')) : null;

// The nearest directory that exists, since --root may name one that is still to be made.
const existing = (dir) => {
	let at = dir;
	while (!fs.existsSync(at)) at = path.dirname(at);
	return fs.statSync(at).isDirectory() ? at : path.dirname(at);
};

const topLevel = (dir) => {
	try {
		return fs.realpathSync(execFileSync('git', ['-C', existing(dir), 'rev-parse', '--show-toplevel'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim());
	} catch {
		return null;
	}
};

const read = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');
const isProjectRepository = (repo) =>
	fs.existsSync(path.join(repo, 'mu-plugins', 'mu-loader.php')) &&
	(read(path.join(repo, 'composer.json')).includes('"a8csp/configs"') || read(path.join(repo, 'package.json')).includes('"@a8csp/configs"'));
const hasLine = (file, wanted) => read(file).split('\n').some((line) => wanted.includes(line.trim()));
// A deploy matches a directory rule to the directory entry alone, so the contents are a second line.
const withheld = (file) => hasLine(file, ['/design', 'design']) && hasLine(file, ['design/**']);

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
