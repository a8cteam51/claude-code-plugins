#!/usr/bin/env node
// Where a run writes. One rule, so that the place does not depend on how the request was worded
// or on the directory the session happens to be in.
//
//   out-root.mjs [--out <dir>] [--cwd <dir>]
//
//   In a project repository   <repository>/design, whether the session is anywhere inside it or
//                             --out names its top level. html-to-block-theme reads the package
//                             from there, at design/handoff.
//   --out <dir> elsewhere     that directory.
//   Neither                   nothing. The skill asks for a directory; it never falls back to
//                             the working directory.
//
// A project repository is one generated from a8cteam51/a8csp-project-template: it has
// mu-plugins/mu-loader.php and depends on a8csp/configs. The repository is the site's wp-content
// and deploys as it is, so two lines have to be in it before anything is written:
//   .deployignore   /design, design/**  or a deploy publishes the design under /wp-content/design/
//   .gitignore      /design/extract/    the reader's output is large and nothing downstream reads it
// The template writes them with the leading slash, which keeps a nested design/ folder deploying;
// a line without it is accepted too.
// A directory inside the repository other than design/ is refused, for the first reason.
//
// The last line says what happened:
//   FIG_OUT root="<dir>" kind=repository repo="<dir>"
//   FIG_OUT root="<dir>" kind=explicit
//   FIG_OUT_FAIL reason=<why> ...        exit 1

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const option = (name) => {
	const at = args.indexOf(name);
	return at === -1 ? null : args[at + 1] || null;
};

const fail = (reason, detail, extra = '') => {
	console.error(detail);
	console.log(`FIG_OUT_FAIL reason=${reason}${extra}`);
	process.exit(1);
};

const cwd = path.resolve(option('--cwd') || process.cwd());
const out = option('--out') ? path.resolve(cwd, option('--out')) : null;

// The nearest directory that exists, since --out may name one that is still to be made.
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

const from = out || cwd;
const repo = topLevel(from);

if (!repo || !isProjectRepository(repo)) {
	if (!out) {
		fail('no-output-directory', 'This is not a project repository, and no --out was given. Ask where the package goes: the project repository, or a directory.');
	}
	console.log(`FIG_OUT root="${out}" kind=explicit`);
	process.exit(0);
}

const root = path.join(repo, 'design');
const real = fs.realpathSync(existing(out || root));
const named = out ? path.join(real, path.relative(existing(out), out)) : root;
if (out && named !== repo && named !== root) {
	fail('inside-repository', `${out} is inside the project repository ${repo}, which deploys as it is. The package goes in ${root}.`, ` repo="${repo}"`);
}

const missing = [];
if (!withheld(path.join(repo, '.deployignore'))) missing.push('.deployignore: /design and design/** (two lines)');
if (!hasLine(path.join(repo, '.gitignore'), ['design/extract/', '/design/extract/', 'design/extract'])) missing.push('.gitignore: /design/extract/');
if (missing.length) {
	fail('repository-not-ready', `Add to ${repo} before writing anything, then run this again:\n  ${missing.join('\n  ')}`, ` repo="${repo}"`);
}

console.log(`FIG_OUT root="${root}" kind=repository repo="${repo}"`);
