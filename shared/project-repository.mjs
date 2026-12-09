// What a project repository is, and whether it keeps the design out of a deploy.
//
// One file. fig-to-html's out-root.mjs and sp-site-design-harness's project-root.mjs each import
// it as ./project-repository.mjs, a symlink to this file beside them, because a plugin cannot read
// another plugin's files: installing a plugin puts a copy of this file in the symlink's place.
// Edit it here, in shared/. Each of the two scripts keeps what is its own: its options, what it
// does where there is no repository, and the lines it prints.
//
// A project repository is one generated from a8cteam51/a8csp-project-template: it has
// mu-plugins/mu-loader.php and depends on a8csp/configs. The repository is the site's wp-content
// and deploys as it is, so its .deployignore has to name the design before anything is written
// there, or a deploy publishes it under /wp-content/design/:
//   /design
//   design/**
// The template writes the first with the leading slash, which keeps a nested design/ folder
// deploying; a line without it is accepted too. html-to-block-theme's detect-project-template.sh
// applies the same two tests in bash, so that all three give one verdict for one repository.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);

// The value that follows an option on the command line, or null.
export const option = (name) => {
	const at = args.indexOf(name);
	return at === -1 ? null : args[at + 1] || null;
};

// A function that ends the run: the detail for a person on stderr, then `<label>_FAIL reason=...`
// as the last line of stdout, and exit 1.
export const failAs = (label) => (reason, detail, extra = '') => {
	console.error(detail);
	console.log(`${label}_FAIL reason=${reason}${extra}`);
	process.exit(1);
};

// The nearest directory that exists, since a directory that is named may still be to be made.
export const existing = (dir) => {
	let at = dir;
	while (!fs.existsSync(at)) at = path.dirname(at);
	return fs.statSync(at).isDirectory() ? at : path.dirname(at);
};

export const topLevel = (dir) => {
	try {
		return fs.realpathSync(execFileSync('git', ['-C', existing(dir), 'rev-parse', '--show-toplevel'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim());
	} catch {
		return null;
	}
};

export const read = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');

export const isProjectRepository = (repo) =>
	fs.existsSync(path.join(repo, 'mu-plugins', 'mu-loader.php')) &&
	(read(path.join(repo, 'composer.json')).includes('"a8csp/configs"') || read(path.join(repo, 'package.json')).includes('"@a8csp/configs"'));

// Lines are read without their line ending and surrounding spaces.
export const hasLine = (file, wanted) => read(file).split('\n').some((line) => wanted.includes(line.trim()));

// A deploy matches a directory rule to the directory entry alone, so the contents are a second line.
export const withheld = (file) => hasLine(file, ['/design', 'design']) && hasLine(file, ['design/**']);
