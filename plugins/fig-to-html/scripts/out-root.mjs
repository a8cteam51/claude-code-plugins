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
// What a project repository is, and the two .deployignore lines that keep the design out of a
// deploy, are in project-repository.mjs, which sp-site-design-harness shares. This script also
// wants one line in .gitignore before anything is written:
//   /design/extract/    the reader's output is large and nothing downstream reads it
// A directory inside the repository other than design/ is refused, for the first reason.
//
// The last line says what happened:
//   FIG_OUT root="<dir>" kind=repository repo="<dir>"
//   FIG_OUT root="<dir>" kind=explicit
//   FIG_OUT_FAIL reason=<why> ...        exit 1

import fs from 'node:fs';
import path from 'node:path';
import { existing, failAs, hasLine, isProjectRepository, option, topLevel, withheld } from './project-repository.mjs';

const fail = failAs('FIG_OUT');

const cwd = path.resolve(option('--cwd') || process.cwd());
// --out may name a directory that is still to be made.
const out = option('--out') ? path.resolve(cwd, option('--out')) : null;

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
