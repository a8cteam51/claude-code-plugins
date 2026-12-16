#!/usr/bin/env node
// The pictures and the markup of the index page's "Side by side" section: for each option, one
// full-page desktop JPG and one full-page phone JPG, and the <section id="compare"> that shows
// them in scroll windows. The options' own files are read and never written.
//
//   capture-compare.mjs --root <dir> --section <file> [--out <dir>] "<name>=<path>" ...
//
//   --root <dir>      The folder the index page is in. It is served on loopback for the capture.
//   --section <file>  Where to write the section's HTML, the value of {{COMPARE}}. Outside --root:
//                     everything in --root may be published.
//   --out <dir>       Where the pictures go. Default <root>/assets/compare. Inside --root.
//   <name>=<path>     One per option, in the index's order: the name a reviewer sees, and the
//                     option's entry file relative to --root (01-slug.html, 01-slug/index.html).
//                     The same path is the link each column opens.
//
// It takes 2 to 6 options: 2, 3 and 4 share one row, 5 and 6 wrap in rows of three. One option
// has nothing to compare, and more than 6 gets no section.
//
// Desktop is drawn 1440 wide and saved 960 wide; the phone is drawn and saved 375 wide. Before a
// picture is taken the page is scrolled to its end and back, every image has loaded or failed,
// and every font the page asked for has loaded. Motion is reduced, so content that animates in
// is drawn in place.
//
// It is all or nothing. If any picture cannot be taken, the pictures this run wrote are removed,
// no section is written, and the index goes out without the section.
//
// It needs Chrome, Chromium, Edge or Brave (CHROME_PATH names another) and nothing else.
//
// It prints one JSON object, then a last line that says what happened:
//   COMPARE_OK options=<n> section="<file>"
//   COMPARE_SKIP reason="<why>"    exit 1: no section, nothing was written
//   COMPARE_FAIL reason="<why>"    exit 1: no section, nothing is left behind

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const MIN_OPTIONS = 2;
const MAX_OPTIONS = 6;
const VIEWS = [
	{ id: 'desktop', width: 1440, height: 900, scale: 960 / 1440, mobile: false },
	{ id: 'mobile', width: 375, height: 812, scale: 1, mobile: true },
];
const MAX_SIDE = 16000; // A browser draws no more than 16384 pixels a side.
const BUDGET = 900 * 1024; // A picture over this is saved again at the next quality down.
const QUALITIES = [90, 82, 74, 66];
const LOAD_TIMEOUT = 45000;

const TYPES = {
	'.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
	'.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json',
	'.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
	'.webp': 'image/webp', '.avif': 'image/avif', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2',
	'.ttf': 'font/ttf', '.otf': 'font/otf', '.mp4': 'video/mp4', '.webm': 'video/webm', '.txt': 'text/plain; charset=utf-8',
};

const written = [];
let madeOut = null;

function finish(kind, reason, detail = {}) {
	if (kind !== 'OK') {
		for (const file of written) fs.rmSync(file, { force: true });
		if (madeOut) fs.rmSync(madeOut, { recursive: true, force: true }); // The folders this run made, and nothing older.
	}
	console.log(JSON.stringify({ ok: kind === 'OK', ...(reason ? { reason } : {}), ...detail }, null, 1));
	console.log(kind === 'OK' ? `COMPARE_OK options=${detail.options.length} section="${detail.section}"` : `COMPARE_${kind} reason="${reason.replace(/\s+/g, ' ').replace(/"/g, "'")}"`);
	process.exit(kind === 'OK' ? 0 : 1);
}

function parseArgs(argv) {
	const opts = { options: [] };
	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i];
		if (arg === '--root' || arg === '--out' || arg === '--section') opts[arg.slice(2)] = argv[++i];
		else if (arg.startsWith('--')) throw new Error(`Unknown option ${arg}.`);
		else {
			const at = arg.lastIndexOf('=');
			if (at < 1 || at === arg.length - 1) throw new Error(`"${arg}" is not <name>=<path>.`);
			opts.options.push({ name: arg.slice(0, at).trim(), href: arg.slice(at + 1).trim().replace(/^\.\//, '') });
		}
	}
	return opts;
}

function findBrowser() {
	const apps = ['Google Chrome', 'Chromium', 'Microsoft Edge', 'Brave Browser'].map((name) => `/Applications/${name}.app/Contents/MacOS/${name}`);
	for (const file of [process.env.CHROME_PATH, ...apps]) if (file && fs.existsSync(file)) return file;
	for (const name of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'microsoft-edge-stable', 'brave-browser'])
		for (const dir of (process.env.PATH || '').split(path.delimiter)) if (dir && fs.existsSync(path.join(dir, name))) return path.join(dir, name);
	return null;
}

const inside = (dir, file) => file === dir || file.startsWith(dir + path.sep);

function serve(root) {
	const server = http.createServer((req, res) => {
		let file;
		try {
			file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
		} catch {
			res.writeHead(400).end();
			return;
		}
		if (!inside(root, file)) return void res.writeHead(403).end();
		fs.stat(file, (error, stat) => {
			if (!error && stat.isDirectory()) file = path.join(file, 'index.html');
			fs.readFile(file, (failed, body) => {
				if (failed) return void res.writeHead(404).end();
				res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(body);
			});
		});
	});
	return new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', () => resolve(server)));
}

// The browser's own protocol over a pipe: JSON messages, each ended by a zero byte.
function connect(child) {
	const [, , , toBrowser, fromBrowser] = child.stdio;
	const waiting = new Map();
	const listeners = new Set();
	let next = 0;
	let buffer = Buffer.alloc(0);
	let closed = null;
	const close = (why) => {
		closed = closed || new Error(why);
		for (const { reject } of waiting.values()) reject(closed);
		waiting.clear();
	};
	fromBrowser.on('data', (chunk) => {
		buffer = Buffer.concat([buffer, chunk]);
		for (let end = buffer.indexOf(0); end !== -1; end = buffer.indexOf(0)) {
			const message = JSON.parse(buffer.subarray(0, end).toString('utf8'));
			buffer = buffer.subarray(end + 1);
			if (message.id === undefined) {
				for (const listener of listeners) listener(message);
				continue;
			}
			const call = waiting.get(message.id);
			waiting.delete(message.id);
			if (!call) continue;
			if (message.error) call.reject(new Error(`${call.method}: ${message.error.message}`));
			else call.resolve(message.result);
		}
	});
	fromBrowser.on('close', () => close('The browser closed.'));
	toBrowser.on('error', () => close('The browser closed.'));
	child.on('exit', () => close('The browser closed.'));
	return {
		send(method, params = {}, sessionId) {
			if (closed) return Promise.reject(closed);
			const id = ++next;
			return new Promise((resolve, reject) => {
				waiting.set(id, { resolve, reject, method });
				toBrowser.write(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }) + '\0');
			});
		},
		on(listener) {
			listeners.add(listener);
			return () => listeners.delete(listener);
		},
	};
}

const within = (promise, ms, what) =>
	new Promise((resolve, reject) => {
		const timer = setTimeout(() => reject(new Error(`${what} took more than ${Math.round(ms / 1000)} seconds.`)), ms);
		promise.then(
			(value) => (clearTimeout(timer), resolve(value)),
			(error) => (clearTimeout(timer), reject(error))
		);
	});

// Runs in the page. Scrolling to the end makes lazy images load and scroll-revealed content
// appear; the page is back at the top, with images and fonts settled, when it returns.
const SETTLE = `(async () => {
	const pause = (ms) => new Promise((done) => setTimeout(done, ms));
	const root = document.scrollingElement || document.documentElement;
	for (const img of document.images) img.loading = 'eager';
	const started = Date.now();
	for (let y = 0; y < root.scrollHeight && Date.now() - started < 20000; y += Math.max(200, Math.round(innerHeight * 0.75))) {
		scrollTo(0, y);
		await pause(120);
	}
	scrollTo(0, root.scrollHeight);
	await pause(200);
	scrollTo(0, 0);
	await Promise.race([
		Promise.all([...document.images].map((img) => img.complete ? null : new Promise((done) => { img.addEventListener('load', done); img.addEventListener('error', done); }))),
		pause(15000),
	]);
	await Promise.race([document.fonts.ready, pause(15000)]);
	await Promise.all([...document.images].map((img) => img.decode ? img.decode().catch(() => {}) : null));
	await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
	await pause(400);
	const faces = [...document.fonts];
	return {
		width: Math.max(root.scrollWidth, document.body ? document.body.scrollWidth : 0),
		height: Math.max(root.scrollHeight, document.body ? document.body.scrollHeight : 0),
		viewport: innerWidth,
		fontsFailed: [...new Set(faces.filter((face) => face.status === 'error').map((face) => face.family.replace(/["']/g, '')))],
		fontsLoading: [...new Set(faces.filter((face) => face.status === 'loading').map((face) => face.family.replace(/["']/g, '')))],
		imagesPending: [...document.images].filter((img) => !img.complete).map((img) => img.currentSrc || img.src),
		imagesBroken: [...document.images].filter((img) => img.complete && (img.currentSrc || img.src) && !img.naturalWidth).map((img) => img.currentSrc || img.src),
	};
})()`;

// Width and height of a JPEG, from its frame header.
function jpegSize(buffer) {
	for (let at = 2; at + 9 < buffer.length; ) {
		if (buffer[at] !== 0xff) return null;
		const marker = buffer[at + 1];
		if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) return { width: buffer.readUInt16BE(at + 7), height: buffer.readUInt16BE(at + 5) };
		at += 2 + buffer.readUInt16BE(at + 2);
	}
	return null;
}

async function capture(browser, origin, option, view, file) {
	const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
	try {
		const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
		const send = (method, params) => browser.send(method, params, sessionId);
		const warnings = [];
		const requests = new Map();
		const loaded = new Promise((resolve) => {
			browser.on((message) => {
				if (message.sessionId !== sessionId) return;
				const p = message.params;
				if (message.method === 'Page.loadEventFired') resolve();
				else if (message.method === 'Network.requestWillBeSent') requests.set(p.requestId, p.request.url);
				else if (message.method === 'Network.responseReceived' && p.response.status >= 400) warnings.push(`${p.response.status} ${p.response.url}`);
				else if (message.method === 'Network.loadingFailed' && !p.canceled) warnings.push(`did not load: ${requests.get(p.requestId) || 'a request'} (${p.errorText})`);
			});
		});
		await send('Page.enable');
		await send('Network.enable');
		await send('Emulation.setDeviceMetricsOverride', { width: view.width, height: view.height, deviceScaleFactor: 1, mobile: view.mobile });
		await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
		const url = `${origin}/${option.href.split('/').map(encodeURIComponent).join('/')}`;
		const went = await send('Page.navigate', { url });
		if (went.errorText) throw new Error(`${option.href} did not open: ${went.errorText}.`);
		await within(loaded, LOAD_TIMEOUT, `Loading ${option.href}`);
		if (warnings.some((line) => line.endsWith(` ${url}`) && /^\d/.test(line))) throw new Error(`${option.href} was not found under --root.`);

		const settled = await within(send('Runtime.evaluate', { expression: SETTLE, awaitPromise: true, returnByValue: true }), 75000, `Settling ${option.href}`);
		if (settled.exceptionDetails) throw new Error(`${option.href}: ${settled.exceptionDetails.exception?.description || settled.exceptionDetails.text}`);
		const page = settled.result.value;
		if (page.fontsFailed.length) throw new Error(`${option.href} at ${view.width}: these fonts did not load: ${page.fontsFailed.join(', ')}.`);
		if (page.fontsLoading.length) throw new Error(`${option.href} at ${view.width}: these fonts were still loading: ${page.fontsLoading.join(', ')}.`);
		if (page.imagesPending.length) throw new Error(`${option.href} at ${view.width}: these images were still loading: ${page.imagesPending.join(', ')}.`);
		if (page.viewport !== view.width) throw new Error(`${option.href}: the browser drew ${page.viewport} wide, not ${view.width}.`);
		for (const src of page.imagesBroken) warnings.push(`broken image: ${src}`);
		if (page.width > view.width) warnings.push(`the page is ${page.width} wide at ${view.width}: it scrolls sideways, and the picture shows the first ${view.width}`);

		let height = Math.max(1, Math.ceil(page.height));
		if (height * view.scale > MAX_SIDE) {
			height = Math.floor(MAX_SIDE / view.scale);
			warnings.push(`the page is ${page.height} tall: the picture stops at ${height}`);
		}
		const expected = Math.round(view.width * view.scale);
		let saved = null;
		for (const quality of QUALITIES) {
			const shot = await within(
				send('Page.captureScreenshot', { format: 'jpeg', quality, captureBeyondViewport: true, clip: { x: 0, y: 0, width: view.width, height, scale: view.scale } }),
				60000,
				`Drawing ${option.href}`
			);
			const bytes = Buffer.from(shot.data, 'base64');
			const size = jpegSize(bytes);
			if (!size || size.width !== expected) throw new Error(`${option.href}: the picture is ${size ? size.width : 'unreadable'}, not ${expected} wide.`);
			saved = { bytes, quality, ...size };
			if (bytes.length <= BUDGET) break;
		}
		fs.writeFileSync(file, saved.bytes);
		written.push(file);
		return { width: saved.width, height: saved.height, bytes: saved.bytes.length, quality: saved.quality, warnings: [...new Set(warnings)] };
	} finally {
		await browser.send('Target.closeTarget', { targetId }).catch(() => {});
	}
}

const esc = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const link = (href) => esc(href.split('/').map(encodeURIComponent).join('/'));

function sectionHtml(options, prefix) {
	const n = options.length;
	const cols = n === 2 ? 'cols cols--two' : n === 4 ? 'cols cols--four' : 'cols';
	const win = n === 2 ? 'win win--tall' : 'win';
	const columns = options.map((o, i) => {
		const k = i + 1;
		const name = esc(o.name);
		const pic = (view) => `${link(`${prefix}${o.slug}-${view}.jpg`)}" width="${o[view].width}" height="${o[view].height}"`;
		return `    <section class="col" aria-labelledby="compare-${k}">
      <div class="col__head">
        <span class="col__num" aria-hidden="true">${k}</span>
        <h3 id="compare-${k}">${name}</h3>
      </div>
      <div class="${win}" tabindex="0" role="region" aria-label="${name}, full homepage (scrolls)">
        <picture>
          <source media="(max-width:48rem)" srcset="${pic('mobile')}>
          <img src="${pic('desktop')} alt="${name}: the homepage from top to bottom." loading="lazy" decoding="async">
        </picture>
      </div>
      <a class="col__open" href="${link(o.href)}">Open ${name}</a>
    </section>`;
	});
	return `<section id="compare" class="compare" aria-labelledby="compare-title">
  <div class="compare__top">
    <div>
      <h2 id="compare-title">Side by side</h2>
      <p class="compare__lede">The full homepage of each option. Scroll inside any window to read it top to bottom.</p>
    </div>
  </div>
  <div class="${cols}">
${columns.join('\n')}
  </div>
</section>
`;
}

async function main() {
	let opts;
	try {
		opts = parseArgs(process.argv.slice(2));
		if (!opts.root || !opts.section) throw new Error('Give --root <dir> and --section <file>.');
	} catch (error) {
		console.error(`capture-compare.mjs: ${error.message}\n  capture-compare.mjs --root <dir> --section <file> [--out <dir>] "<name>=<path>" ...`);
		process.exit(2);
	}
	if (!fs.existsSync(opts.root) || !fs.statSync(opts.root).isDirectory()) finish('FAIL', `--root ${opts.root} is not a folder`);
	const root = fs.realpathSync(opts.root);
	const out = path.resolve(opts.out || path.join(root, 'assets', 'compare'));
	const section = path.resolve(opts.section);
	const { options } = opts;

	if (options.length < MIN_OPTIONS) finish('SKIP', options.length ? 'One option: nothing to compare' : 'No options given');
	if (options.length > MAX_OPTIONS) finish('SKIP', `${options.length} options: the section holds ${MAX_OPTIONS} at most`);
	// --root may be reached through a symlink (/tmp on macOS), so a path is tried against both spellings.
	const plain = path.resolve(opts.root);
	const base = [plain, root].find((dir) => inside(dir, out) && out !== dir);
	if (!base) finish('FAIL', '--out is not a folder inside --root, so the index could not load the pictures');
	if (inside(root, section) || inside(plain, section)) finish('FAIL', '--section is inside --root, where it would be published');

	const slugs = new Set();
	for (const option of options) {
		const file = path.resolve(root, option.href);
		if (!inside(root, file) || !fs.existsSync(file) || !fs.statSync(file).isFile()) finish('FAIL', `${option.href} is not a file under --root`);
		const stem = option.href.replace(/(^|\/)index\.html?$/i, '').replace(/\.html?$/i, '') || 'index';
		let slug = stem.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'option';
		for (let i = 2; slugs.has(slug); i++) slug = `${slug.replace(/-\d+$/, '')}-${i}`;
		slugs.add(slug);
		option.slug = slug;
	}

	const chrome = findBrowser();
	if (!chrome) finish('FAIL', 'No Chrome, Chromium, Edge or Brave was found. Set CHROME_PATH to one');

	madeOut = fs.mkdirSync(out, { recursive: true }) || null; // The topmost folder that had to be made.
	const prefix = path.relative(base, out).split(path.sep).join('/') + '/';
	const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'compare-browser-'));
	const server = await serve(root);
	const child = spawn(
		chrome,
		['--headless=new', '--remote-debugging-pipe', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', `--user-data-dir=${profile}`, 'about:blank'],
		{ stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] }
	);
	const cleanUp = async () => {
		const gone = new Promise((resolve) => child.once('exit', resolve));
		if (child.exitCode === null && child.signalCode === null) {
			child.kill();
			await Promise.race([gone, new Promise((resolve) => setTimeout(resolve, 5000))]);
		}
		server.close();
		// The browser may still be letting go of its profile. A folder left in the temporary
		// directory is no reason to fail.
		try {
			fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
		} catch {}
	};
	let failure = null;
	try {
		const browser = connect(child);
		const origin = `http://127.0.0.1:${server.address().port}`;
		for (const option of options) {
			for (const view of VIEWS) {
				const file = path.join(out, `${option.slug}-${view.id}.jpg`);
				option[view.id] = { file, ...(await capture(browser, origin, option, view, file)) };
			}
		}
	} catch (error) {
		failure = error;
	}
	await cleanUp();
	if (failure) finish('FAIL', failure.message.replace(/\.$/, ''));

	fs.mkdirSync(path.dirname(section), { recursive: true });
	fs.writeFileSync(section, sectionHtml(options, prefix));
	finish('OK', null, {
		section,
		out,
		options: options.map(({ name, href, desktop, mobile }) => ({ name, href, desktop, mobile })),
	});
}

main().catch((error) => finish('FAIL', error.message));
