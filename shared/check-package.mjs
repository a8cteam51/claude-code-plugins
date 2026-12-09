#!/usr/bin/env node
// Checks a handoff package without a browser: its files, its links, its fonts, its documents, and the
// standards that can be read from the source. Usage: node check-package.mjs <handoff folder>
//
// The package is fig-to-html's or sp-site-design-harness's. They are told apart as html-to-block-theme
// tells them: by annotations.md, which fig-to-html writes and the harness never does, or by a Sitemap
// that names the frame designing a destination or marks one "not converted". A check that only one
// producer's rules ask for is held to that producer's packages; the first NOTE line says which it is.
//
// Prints one line per check. Under each failure it prints what is wrong, each line starting with the file,
// and a line saying what to change. The last line is HANDOFF_PACKAGE_CHECK result=pass|fail|error.
// Exits 0 when every check passes, 1 when one fails, 2 when the folder holds no source/.
// Needs Node 22 or later; no dependencies.
//
// One file. fig-to-html, sp-site-design-harness and html-to-block-theme each ship it as
// scripts/check-package.mjs, a symlink to this file, because a plugin cannot read another plugin's files:
// installing a plugin puts a copy of this file in the symlink's place. Edit it here, in shared/.
//
// The rules it checks are in handoff-package.md, shared the same way, beside it here. Each check below
// names, as "§ <heading>", the section of that document that sets its rule, and the document's
// § The package checker lists the checks. Change a heading in both places.

import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] || '');
const src = path.join(root, 'source');
if (!process.argv[2] || !fs.existsSync(src)) {
	console.error('Usage: node check-package.mjs <handoff folder>   (the folder that holds source/)');
	console.log('HANDOFF_PACKAGE_CHECK result=error reason=no-source');
	process.exit(2);
}

const results = [];
const pass = (name, detail = '') => results.push({ ok: true, name, detail });
const fail = (name, problems, fix) => results.push({ ok: false, name, problems, fix });
const info = (name, detail) => results.push({ ok: null, name, detail });
// Each problem starts with the file it is in. `fix` says what to change.
const check = (name, problems, okDetail = '', fix = '') => (problems.length ? fail(name, problems, fix) : pass(name, okDetail));

const read = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null);
const walk = (dir, base = dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name), base) : [path.relative(base, path.join(dir, e.name))]));
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// A file named in a document, with or without backticks, and not as part of a longer name or a path.
const mentions = (text, file) => new RegExp(`(^|[^\\w./-])${escape(file)}(?![\\w-])`).test(text);
// A section by its heading, which may be numbered ("## 6. Content status"), up to the next heading of its level.
const section = (text, heading) => {
	const start = text.search(new RegExp(`^#{2,4} (?:\\d+[.)] +)?${heading}`, 'mi'));
	if (start < 0) return null;
	const level = /^#+/.exec(text.slice(start))[0].length;
	const rest = text.slice(start + level + 1);
	const end = rest.search(new RegExp(`^#{1,${level}} `, 'm'));
	return end < 0 ? rest : rest.slice(0, end);
};

const pages = fs.readdirSync(src).filter((f) => f.endsWith('.html')).sort();
const cssPath = path.join(src, 'assets', 'site.css');
const css = read(cssPath) || '';
const docs = Object.fromEntries(['DESIGN.md', 'decisions.md', 'views.md'].map((d) => [d, read(path.join(root, d))]));
const views = docs['views.md'] || '';

// ---------------------------------------------------------------- which producer

// § Which producer wrote it
const annotations = read(path.join(root, 'annotations.md'));
// A Figma node id as fig-to-html writes one: in backticks, or with three digits or more on one side. A time
// (7:30) or a ratio (16:9, 1:1) in a harness package's Sitemap is neither.
const figmaNodeId = /`\d+:\d+`|\b(?:\d{3,}:\d+|\d+:\d{3,})\b/;
const sitemap = section(views, 'Sitemap') || '';
const figBy = annotations !== null ? 'annotations.md is beside the documents' : /not converted/i.test(sitemap) ? 'its Sitemap marks a destination "not converted"' : figmaNodeId.test(sitemap) ? 'its Sitemap names the frame that designs a destination' : null;
const fig = figBy !== null;
const figOnly = [];
info(
	'Package',
	fig
		? `fig-to-html's, because ${figBy}`
		: "sp-site-design-harness's, because it has no annotations.md and its Sitemap names no frame and nothing \"not converted\"",
);

// ---------------------------------------------------------------- files

// § What every package holds
check('The three documents exist beside source/', Object.entries(docs).filter(([, text]) => text === null).map(([name]) => `${name}: missing`), '', 'Write it beside source/, with the sections its producer gives it.');
if (fig) {
	// § annotations.md. The log of annotations is written by `fig.mjs annotations` from the reader's output, which sits beside the package.
	const extractDir = path.join(root, '..', 'extract');
	const extracted = fs.existsSync(extractDir) ? fs.readdirSync(extractDir).map((folder) => read(path.join(extractDir, folder, 'notes.json'))).filter(Boolean).map((text) => JSON.parse(text)) : [];
	const sameText = (text) => text.replace(/[ \t]+$/gm, '');
	check(
		'annotations.md logs every annotation the reader found',
		annotations === null
			? ['annotations.md: missing']
			: extracted.flatMap((frame) => [
				...(annotations.includes(`\`${frame.node.id}\``) ? [] : [`annotations.md: ${frame.node.name} (${frame.node.id}) was extracted and is not listed`]),
				...frame.annotations.filter((a) => a.text && !sameText(annotations).includes(sameText(a.text))).map((a) => `annotations.md: a note on ${frame.node.name} is not in it: "${a.text.split('\n')[0].slice(0, 50)}"`),
			]),
		extracted.length ? `${extracted.length} extracted frame${extracted.length === 1 ? '' : 's'}, ${extracted.reduce((sum, frame) => sum + frame.annotations.length, 0)} notes on them` : 'no extract/ folder beside the package to compare it with',
		'Write it again with fig-to-html: node scripts/fig.mjs annotations <out>/extract --out <out>/handoff/annotations.md. Never edit it by hand.',
	);
} else figOnly.push('annotations.md');
// § What every package holds
check('source/ holds at least one page', pages.length ? [] : ['source/: no .html file'], `${pages.length} page${pages.length === 1 ? '' : 's'}`, 'Put the pages in source/.');
// § One stylesheet, one script
check('assets/site.css exists', css ? [] : ['source/assets/site.css: missing'], '', 'Keep the one stylesheet at source/assets/site.css and link it from every page.');

const html = Object.fromEntries(pages.map((p) => [p, fs.readFileSync(path.join(src, p), 'utf8')]));
const attrs = (text, tags, names) => {
	const found = [];
	const tagPattern = new RegExp(`<(${tags.join('|')})\\b[^>]*>`, 'gi');
	for (const tag of text.match(tagPattern) || []) for (const name of names) for (const m of tag.matchAll(new RegExp(`\\s${name}="([^"]*)"`, 'gi'))) found.push({ tag, value: m[1] });
	return found;
};
// A reference to a fragment (`url(#g)`, `url(%23g)` inside an SVG data URI) is not a file.
const cssUrls = [...css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)].map((m) => m[1]).concat([...css.matchAll(/@import\s+["']([^"']+)["']/g)].map((m) => m[1])).filter((v) => !/^(#|%23)/.test(v));
const isRemote = (v) => /^(https?:)?\/\//i.test(v);
const isData = (v) => /^data:/i.test(v);

// Files a page loads, as opposed to places its links go.
const loaded = {};
for (const [page, text] of Object.entries(html)) {
	loaded[page] = [
		...attrs(text, ['link'], ['href']),
		...attrs(text, ['script', 'img', 'source', 'video', 'audio', 'iframe', 'embed', 'track'], ['src', 'poster']),
		...attrs(text, ['img', 'source'], ['srcset']).flatMap((a) => a.value.split(',').map((part) => ({ tag: a.tag, value: part.trim().split(/\s+/)[0] }))),
	].map((a) => a.value).filter((v) => v && !isData(v));
}

// § One stylesheet, one script; § Local fonts
check(
	'Nothing is loaded from another host',
	[...Object.entries(loaded).flatMap(([page, list]) => list.filter(isRemote).map((v) => `source/${page}: loads ${v}`)), ...cssUrls.filter(isRemote).map((v) => `source/assets/site.css: loads ${v}`)],
	'',
	'Copy the file into source/assets/ (a font into assets/fonts/, with its licence) and point at the copy.',
);

const escapes = (v) => /^(file:|\/|[A-Za-z]:\\)/.test(v) || path.relative(src, path.resolve(src, v)).startsWith('..');
const links = Object.fromEntries(Object.entries(html).map(([page, text]) => [page, attrs(text, ['a', 'area', 'form'], ['href', 'action']).map((a) => a.value)]));
// § Links and content
check(
	'No path reaches outside source/',
	[
		...Object.entries(loaded).flatMap(([page, list]) => list.filter((v) => !isRemote(v) && escapes(v)).map((v) => `source/${page}: ${v}`)),
		...Object.entries(links).flatMap(([page, list]) => list.filter((v) => !isRemote(v) && !/^(#|mailto:|tel:)/.test(v) && escapes(v.split(/[?#]/)[0] || '.')).map((v) => `source/${page}: ${v}`)),
		...cssUrls.filter((v) => !isRemote(v) && !isData(v) && path.relative(src, path.resolve(path.dirname(cssPath), v)).startsWith('..')).map((v) => `source/assets/site.css: ${v}`),
	],
	'',
	'Make the path relative and inside source/, copying what it points at into source/assets/.',
);

const used = new Set();
const missing = [];
for (const [page, list] of Object.entries(loaded)) for (const v of list.filter((x) => !isRemote(x))) {
	const file = path.relative(src, path.resolve(src, v.split(/[?#]/)[0]));
	used.add(file);
	if (!fs.existsSync(path.join(src, file))) missing.push(`source/${page}: ${v} does not exist`);
}
for (const v of cssUrls.filter((x) => !isRemote(x) && !isData(x))) {
	const file = path.relative(src, path.resolve(path.dirname(cssPath), v.split(/[?#]/)[0]));
	used.add(file);
	if (!fs.existsSync(path.join(src, file))) missing.push(`source/assets/site.css: ${v} does not exist`);
}
// § Links and content
check('Every file a page or the stylesheet refers to exists', missing, `${used.size} files`, 'Add the file, or correct the path.');

const assets = fs.existsSync(path.join(src, 'assets')) ? walk(path.join(src, 'assets')).map((f) => path.join('assets', f)) : [];
// A licence or notice file: OFL.txt, OFL-<family>.txt, <Family>-OFL.txt, LICENSE, COPYING.
const isLicence = (f) => /(^|[/_. -])(OFL|LICEN[CS]E|COPYING)([._ -][^/]*)?$/i.test(f) && !/\.(woff2?|ttf|otf|eot|png|jpe?g|gif|webp|avif|svg)$/i.test(f);
const unused = assets.filter((f) => !used.has(f) && !isLicence(f));
// fig-to-html's package promises that nothing in assets/ is unused; the harness's rules do not ask it.
// § What each producer adds (§ fig-to-html, § sp-site-design-harness)
if (fig) check('Nothing in assets/ is unused', unused.map((f) => `source/${f}: no page and not the stylesheet uses it`), '', 'Delete the file, or use it.');
else if (unused.length) info('Files in assets/ that no page and not the stylesheet uses', unused.map((f) => `source/${f}`).join(', '));

// § One stylesheet, one script
check(
	'One stylesheet and one script, both in assets/',
	Object.entries(html).flatMap(([page, text]) => [
		...attrs(text, ['link'], ['href']).filter((a) => /rel="stylesheet"/i.test(a.tag) && a.value !== 'assets/site.css').map((a) => `source/${page}: links ${a.value}`),
		...attrs(text, ['script'], ['src']).filter((a) => a.value !== 'assets/site.js').map((a) => `source/${page}: runs ${a.value}`),
		.../<style\b/i.test(text) ? [`source/${page}: has a <style> block`] : [],
		.../<script\b(?![^>]*\bsrc=)[^>]*>\s*\S/i.test(text) ? [`source/${page}: has an inline script`] : [],
	]),
	'',
	'Move the CSS into assets/site.css and the script into assets/site.js, and link only those two.',
);

// ---------------------------------------------------------------- fonts

const faces = [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => m[1]);
const fontFiles = faces.flatMap((body) => [...body.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)].map((m) => m[1]));
const fontDir = path.join(src, 'assets', 'fonts');
const licenceIn = (dir) => fs.existsSync(dir) && fs.readdirSync(dir).some(isLicence);
// A licence is beside a font when it is in the font's own folder or in assets/fonts/.
const unlicensed = fontFiles.filter((v) => !isRemote(v)).map((v) => path.resolve(path.dirname(cssPath), v.split(/[?#]/)[0])).filter((file) => !licenceIn(path.dirname(file)) && !licenceIn(fontDir));
const licenceCount = fs.existsSync(fontDir) ? walk(fontDir).filter(isLicence).length : 0;
// § Local fonts; § Font licence files
check(
	'Fonts are local files with a licence beside them',
	[
		...fontFiles.filter((v) => isRemote(v) || !path.relative(src, path.resolve(path.dirname(cssPath), v)).startsWith(path.join('assets', 'fonts'))).map((v) => `source/assets/site.css: ${v} is not in assets/fonts/`),
		...[...new Set(unlicensed.map((file) => path.relative(root, path.dirname(file))))].map((dir) => `${dir}/: no licence file beside the font files`),
	],
	fontFiles.length ? `${fontFiles.length} font file${fontFiles.length === 1 ? '' : 's'}, ${licenceCount} licence${licenceCount === 1 ? '' : 's'}` : 'no @font-face rules: system fonts only',
	"Put each font file in assets/fonts/ and its family's licence beside it (OFL-<family>.txt, or OFL.txt in the family's folder).",
);

// ---------------------------------------------------------------- shared chrome

// § Shared chrome. The site's header is the first <header> before <main>, and its footer the first <footer> after it, each
// to its own closing tag: a post's or a comment's header and footer inside <main> are not the chrome.
const region = (text, tag) => {
	const open = text.search(/<main\b/i);
	const close = text.toLowerCase().lastIndexOf('</main>');
	const part = open < 0 || close < 0 ? text : tag === 'header' ? text.slice(0, open) : text.slice(close);
	const start = part.search(new RegExp(`<${tag}\\b`, 'i'));
	if (start < 0) return null;
	const tags = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi');
	tags.lastIndex = start;
	let depth = 0;
	for (let m = tags.exec(part); m; m = tags.exec(part)) {
		depth += m[1] ? -1 : 1;
		if (!depth) return part.slice(start, m.index + m[0].length);
	}
	return null;
};
for (const tag of ['header', 'footer']) {
	const groups = new Map();
	for (const [page, text] of Object.entries(html)) {
		const part = region(text, tag);
		if (part === null) continue;
		groups.set(part, [...(groups.get(part) || []), page]);
	}
	const variants = [...groups.values()];
	if (variants.length <= 1) pass(`The ${tag} is identical in every page that has one`, `${variants[0]?.length || 0} page${variants[0]?.length === 1 ? '' : 's'}`);
	else if (variants.length === 2 && tag === 'header') info('Two headers in the set', `${variants.map((v) => v.join(', ')).join(' | ')}. Allowed when the design draws two: views.md must name both`);
	else fail(`The ${tag} is identical in every page that has one`, [`source/: ${variants.length} versions of the ${tag}: ${variants.map((v) => v.join(', ')).join(' | ')}`], `Make the <${tag}> the same, byte for byte, in every page that has one${tag === 'header' ? ', or in each of two headers when the design draws two' : ''}: the build makes one template part of it.`);
}

// ---------------------------------------------------------------- links and the documents

const pageSet = new Set(pages);
// § Links and content
check(
	'Every internal link goes to a file in the set, or is # and recorded',
	Object.entries(links).flatMap(([page, list]) => list.filter((v) => !isRemote(v) && !/^(#|mailto:|tel:)/.test(v) && !fs.existsSync(path.join(src, v.split(/[?#]/)[0]))).map((v) => `source/${page}: ${v} is not a file in source/`)),
	'',
	"Point the link at a file in the set, or make it href=\"#\" and list it in the page's content status entry.",
);
// § views.md (Content status)
const hashCount = Object.fromEntries(Object.entries(links).map(([page, list]) => [page, list.filter((v) => v === '#').length]));
info('Links to # per page, to match against the content status in views.md', Object.entries(hashCount).map(([page, n]) => `${page}: ${n}`).join(', '));

// § views.md; § Files views.md names
check('views.md names every page in source/', pages.filter((p) => !mentions(views, p)).map((p) => `views.md: ${p} is not named`), '', 'Give the file its row in views.md § Views.');
// § Files views.md names. fig-to-html's views.md names no file it lacks anywhere. The harness's lists its
// files in these sections, and its Fixes to the homepage may name what the homepage linked to before.
const listing = fig ? views : ['Sitemap', 'Views', 'Shared chrome', 'Content status'].map((h) => section(views, h) || '').join('\n');
check(
	'Every page views.md lists as a file exists',
	[...new Set([...listing.matchAll(/`([a-z0-9-]+(?:--[a-z0-9-]+)?\.html)`/g)].map((m) => m[1]))].filter((p) => !pageSet.has(p)).map((p) => `views.md: ${p} is named as a file and is not in source/`),
	'',
	'Add the file to source/, or correct the name in views.md.',
);
const status = section(views, 'Content status');
// § views.md
check(
	'views.md has a content status with an entry per page',
	!views ? ['views.md: missing'] : status === null ? ['views.md: no "Content status" section'] : pages.filter((p) => !mentions(status, p)).map((p) => `views.md: § Content status has no entry for ${p}`),
	'',
	'Give every file in source/ an entry under § Content status: its placeholder strings, images and # links, or that it has none.',
);
// html-to-block-theme reads these sections by name: a destination with no file from the Sitemap, the
// differences it must not correct, and each behaviour the build has to make.
// § views.md; § fig-to-html (its views.md)
const viewsSections = fig ? ['Sitemap', 'Differences from the exports'] : ['Sitemap'];
if (!fig) figOnly.push('views.md § Differences from the exports');
check(
	fig ? 'views.md has the sitemap and the differences from the exports' : 'views.md has the sitemap',
	views ? viewsSections.filter((h) => section(views, h) === null).map((h) => `views.md: no "${h}" section`) : ['views.md: missing'],
	'',
	'Add the section under that heading: html-to-block-theme reads it by name.',
);
// § decisions.md; § fig-to-html (its decisions.md)
const decisionsSections = fig ? ['Content status', 'The designer.s notes', 'Interactions', 'Standards'] : ['Content status', 'Interactions'];
if (!fig) figOnly.push("decisions.md § The designer's notes and § Standards");
check(
	fig ? 'decisions.md carries the content status, the designer\'s notes, the interactions and the standards check' : 'decisions.md carries the content status and the interactions',
	docs['decisions.md'] ? decisionsSections.filter((h) => section(docs['decisions.md'], h) === null).map((h) => `decisions.md: no "${h.replace('.', '’')}" section`) : ['decisions.md: missing'],
	'',
	'Add the section under that heading: html-to-block-theme reads it by name.',
);

// § Links and content
const visible = (text) => text.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '').replace(/<[^>]+>/g, ' ');
check('Nothing visible on a page says "placeholder"', Object.entries(html).filter(([, text]) => /placeholder|lorem ipsum/i.test(visible(text))).map(([page]) => `source/${page}: says "placeholder" or "lorem ipsum"`), '', "Take the label off the page and record the item in the page's content status entry.");

// ---------------------------------------------------------------- DESIGN.md against the stylesheet

const design = docs['DESIGN.md'] || '';
const front = /^---\n([\s\S]*?)\n---/.exec(design)?.[1] || '';
const block = (key) => {
	const lines = front.split('\n');
	const at = lines.findIndex((l) => l.startsWith(`${key}:`));
	if (at < 0) return [];
	const out = [];
	for (const line of lines.slice(at + 1)) {
		if (/^\S/.test(line)) break;
		out.push(line);
	}
	return out;
};
const rootBlock = /:root\s*\{([^}]*)\}/.exec(css)?.[1] || '';
const rootVars = new Map([...rootBlock.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
// A custom property's value, following var() to the value it names.
const resolve = (value, depth = 0) => {
	const ref = /^var\(\s*--([\w-]+)\s*(?:,[^)]*)?\)$/.exec(value || '');
	return ref && depth < 10 ? resolve(rootVars.get(ref[1]), depth + 1) : value;
};
const cssVar = (name) => resolve(rootVars.get(name));
const colours = new Map();
for (const line of block('colors')) {
	const m = /^\s+([a-z0-9-]+):\s*(?:\{\s*value:\s*)?"([^"]+)"/.exec(line);
	if (m) colours.set(m[1], m[2]);
}
const same = (a, b) => (a || '').toLowerCase() === (b || '').toLowerCase();
const rootValues = [...rootVars.keys()].map(cssVar);
// § Colours in site.css. fig-to-html names each colour --color-<slug> in site.css. The harness keeps the
// design's palette and role aliases in :root, so its colour is right when --color-<slug> has its value
// or, with none, a property in :root does.
const colourProblems = [...colours].filter(([slug, value]) => (fig || cssVar(`color-${slug}`) !== undefined ? !same(cssVar(`color-${slug}`), value) : !rootValues.some((v) => same(v, value))));
check(
	fig ? 'DESIGN.md\'s colours equal --color-<slug> in site.css' : 'DESIGN.md\'s colours are in site.css\'s :root',
	colours.size
		? colourProblems.map(([slug, value]) => `DESIGN.md: ${slug} is ${value}, and site.css ${cssVar(`color-${slug}`) !== undefined ? `has --color-${slug}: ${cssVar(`color-${slug}`)}` : fig ? `has no --color-${slug}` : 'has no :root property with that value'}`)
		: ['DESIGN.md: no colours in its frontmatter'],
	`${colours.size} colours`,
	colours.size ? (fig ? 'site.css is right: give DESIGN.md its value, and name the property --color-<slug>.' : 'site.css is right: give DESIGN.md its value.') : 'List the palette under colors: in the frontmatter, keyed by palette slug.',
);
// § DESIGN.md
check('No palette slug collides with a class WordPress core uses', [...colours.keys()].filter((slug) => ['border', 'text', 'link'].includes(slug)).map((slug) => `DESIGN.md: ${slug}, and core puts has-${slug}-color on blocks`), '', 'Rename the colour by its role, in DESIGN.md and in site.css.');

// Contrast of the pairings DESIGN.md lists: `- [ink, canvas]`, with `large` or `ui` as a third item for the 3:1 cases.
const parse = (value) => {
	const hex = /^#([0-9a-f]{3,8})$/i.exec(value.trim())?.[1];
	if (hex) {
		const full = hex.length <= 4 ? [...hex].map((c) => c + c).join('') : hex;
		return { r: parseInt(full.slice(0, 2), 16), g: parseInt(full.slice(2, 4), 16), b: parseInt(full.slice(4, 6), 16), a: full.length === 8 ? parseInt(full.slice(6, 8), 16) / 255 : 1 };
	}
	const rgb = /^rgba?\(([^)]+)\)$/i.exec(value.trim())?.[1].split(/[,\s/]+/).filter(Boolean).map(Number);
	return rgb ? { r: rgb[0], g: rgb[1], b: rgb[2], a: rgb[3] ?? 1 } : null;
};
const over = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
const luminance = ({ r, g, b }) => [r, g, b].map((c) => c / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
};
const pairs = block('pairs').map((l) => /^\s+-\s*\[\s*([a-z0-9-]+)\s*,\s*([a-z0-9-]+)\s*(?:,\s*(large|ui)\s*)?\]/.exec(l)).filter(Boolean);
// § fig-to-html (its DESIGN.md); § sp-site-design-harness. fig-to-html lists the pairings under pairs; the
// harness checks contrast in its design steps and lists none.
if (!pairs.length && fig) fail('DESIGN.md lists the colour pairings the pages use, under pairs', ['DESIGN.md: no pairs in the frontmatter, so contrast was not checked'], 'List each text or icon colour with the background it sits on under pairs: - [ink, canvas], with large or ui as a third item for the 3:1 cases.');
else if (!pairs.length) figOnly.push("DESIGN.md's pairs, so contrast");
else {
	const low = [];
	const unknown = [];
	const seen = [];
	for (const [, fg, bg, kind] of pairs) {
		const front = parse(colours.get(fg) || '');
		const back = parse(colours.get(bg) || '');
		if (!front || !back) {
			unknown.push(`${fg} on ${bg}`);
			continue;
		}
		const value = ratio(over(front, back), back);
		const need = kind ? 3 : 4.5;
		seen.push({ fg, bg, value });
		if (value < need) low.push(`DESIGN.md: ${fg} on ${bg} is ${value.toFixed(2)}:1, and needs ${need}:1`);
	}
	check('Every colour pairing reaches its contrast', [...low, ...unknown.map((u) => `DESIGN.md: ${u}, and a colour is not in its colors`)], `${pairs.length} pairings; lowest: ${seen.sort((a, b) => a.value - b.value).slice(0, 1).map((p) => `${p.fg} on ${p.bg} at ${p.value.toFixed(2)}:1`)}`, 'Change the colour until it reaches the ratio. A pairing the design draws and the page reproduces is the designer\'s to change: record it as such.');
}

// ---------------------------------------------------------------- standards readable from the source

// § The type-rendering baseline. fig-to-html's standards put the type-rendering baseline in site.css. The
// harness's put it in the built theme.
const baseline = ['font-synthesis: none', 'text-rendering: geometricPrecision', '-webkit-font-smoothing: antialiased', '-moz-osx-font-smoothing: grayscale', 'text-wrap-style: pretty', 'scroll-behavior: smooth'].filter((rule) => !css.replace(/\s+/g, ' ').includes(rule));
if (fig) check('The type-rendering baseline is in site.css', baseline.map((rule) => `source/assets/site.css: missing ${rule}`), '', "Add the baseline as fig-to-html's standards.md gives it.");
else if (baseline.length) info('The type-rendering baseline is not all in site.css; the harness has the build apply it to the theme', `missing ${baseline.join(', ')}`);
else pass('The type-rendering baseline is in site.css');
// § Structure and accessibility, for this check and the rest of this part
check('site.css writes text-wrap-style, never the text-wrap shorthand', /(^|[\s;{])text-wrap\s*:/.test(css) ? ['source/assets/site.css: uses the text-wrap shorthand'] : [], '', 'Write text-wrap-style: the shorthand also sets text-wrap-mode, which undoes an inherited nowrap.');
check('Motion stops for prefers-reduced-motion', /animation|transition/.test(css) && !/prefers-reduced-motion:\s*reduce/.test(css) ? ['source/assets/site.css: animates and has no prefers-reduced-motion rule'] : [], '', 'Add a @media (prefers-reduced-motion: reduce) rule that stops what moves.');
check('A focus indicator is styled', /:focus-visible/.test(css) ? [] : ['source/assets/site.css: no :focus-visible rule'], '', 'Style :focus-visible for links, buttons and fields.');

for (const [page, text] of Object.entries(html)) {
	const problems = [];
	if (!/<html[^>]*\slang="[a-z-]+"/i.test(text)) problems.push('no lang on <html>');
	if (!/<meta[^>]*name="viewport"/i.test(text)) problems.push('no viewport meta');
	if (/user-scalable\s*=\s*no|maximum-scale\s*=\s*1(\.0)?\b/i.test(text)) problems.push('the viewport meta blocks zoom');
	const levels = [...text.matchAll(/<h([1-6])\b/gi)].map((m) => Number(m[1]));
	if (levels.filter((l) => l === 1).length !== 1) problems.push(`${levels.filter((l) => l === 1).length} h1 elements`);
	levels.forEach((l, i) => { if (i && l > levels[i - 1] + 1) problems.push(`h${levels[i - 1]} is followed by h${l}`); });
	for (const tag of ['header', 'main', 'footer']) if (!new RegExp(`<${tag}\\b`, 'i').test(text)) problems.push(`no <${tag}>`);
	const navs = text.match(/<nav\b[^>]*>/gi) || [];
	if (navs.length > 1 && navs.some((n) => !/aria-label(ledby)?=/.test(n))) problems.push('more than one <nav> and one has no label');
	if (!/<a[^>]*href="#[a-z][^"]*"[^>]*>\s*skip/i.test(text)) problems.push('no skip link');
	for (const img of text.match(/<img\b[^>]*>/gi) || []) if (!/\salt="/i.test(img)) problems.push(`an image has no alt: ${/src="([^"]*)"/.exec(img)?.[1]}`);
	for (const a of text.match(/<a\b[^>]*target="_blank"[^>]*>/gi) || []) if (!/new (tab|window)/i.test(a)) problems.push('a link opens a new tab without saying so in its label');
	const labelled = new Set([...text.matchAll(/<label\b[^>]*\sfor="([^"]+)"/gi)].map((m) => m[1]));
	for (const field of text.match(/<(input|select|textarea)\b[^>]*>/gi) || []) {
		if (/type="(hidden|submit|button|image|reset)"/i.test(field)) continue;
		const id = /\sid="([^"]+)"/.exec(field)?.[1];
		if (!(id && labelled.has(id)) && !/aria-label(ledby)?=/.test(field)) problems.push(`a field has no label: ${field.slice(0, 60)}`);
	}
	check(`${page}: structure, landmarks, alt text and labels`, problems.map((p) => `source/${page}: ${p}`), '', 'One h1, no skipped heading level, a <header>, <main> and <footer>, a label on each of two or more <nav>, a skip link, lang, a viewport that allows zoom, alt on every image, a label on every field.');
}
// § Which producer wrote it; § What each producer adds
if (figOnly.length) info("Not checked, because only fig-to-html's packages have them", figOnly.join('; '));

// ---------------------------------------------------------------- report

// § The package checker; § What it cannot check
for (const r of results) {
	console.log(`${r.ok === null ? 'NOTE' : r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? ` — ${r.detail}` : ''}`);
	if (r.ok === false) {
		for (const problem of r.problems.slice(0, 8)) console.log(`      ${problem}`);
		if (r.problems.length > 8) console.log(`      and ${r.problems.length - 8} more`);
		if (r.fix) console.log(`      Fix: ${r.fix}`);
	}
}
const failed = results.filter((r) => r.ok === false).length;
const passed = results.filter((r) => r.ok).length;
const notes = results.filter((r) => r.ok === null).length;
console.log(`\n${failed ? `${failed} check${failed === 1 ? '' : 's'} failed` : 'Every check passed'}: ${passed} passed, ${notes} to read.`);
console.log("Not checked here, because it needs a browser: sideways scroll at each width, target sizes, keyboard order, and the comparison with the design. fig-to-html's scripts/page-audit.js measures the first three.");
console.log(`HANDOFF_PACKAGE_CHECK result=${failed ? 'fail' : 'pass'} producer=${fig ? 'fig-to-html' : 'sp-site-design-harness'} failed=${failed} passed=${passed} notes=${notes}`);
process.exit(failed ? 1 : 0);
