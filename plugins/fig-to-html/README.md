# fig-to-html

Convert frames of a Figma `.fig` export into responsive vanilla HTML, CSS and
JavaScript, working from the file alone: no Figma app, account or API.

Say to Claude:

> Convert the homepage in `~/Downloads/Client.fig` to HTML.

Run it from the project's repository (a clone of one generated from `a8cteam51/a8csp-project-template`) and the package is written to `design/handoff/` in that repository, which is where `html-to-block-theme` looks for it. Anywhere else, say where it goes: the skill asks if you do not, and never writes to wherever the session happens to be.

Where this sits among the other plugins, from a design to a built theme: [From a design to a block theme](../../README.md#from-a-design-to-a-block-theme).

## What you supply

The skill starts by asking for whatever the request leaves out of these:

- The `.fig` file (Figma → File → Save local copy), or a folder it was unzipped into.
- What to convert. It looks first for the file's hand-off page ("Ready for
  dev", "Dev handoff" and the like), sorts that page into designs, style
  guides and theme assets, and has you confirm the list. Style guides are read
  as reference for the pages, not built.
- Optionally, a folder of 1:1 PNG exports of the designs from Figma. The `.fig`
  holds no picture of a frame, so the reader draws one from the outlines the
  file stores, and the result is checked against that. An export from Figma is
  used instead wherever you supply one.
- Anything the designer or client said outside the file, such as Figma comments.

## What you get

```text
<out>/
├── handoff/
│   ├── DESIGN.md      rules, tokens, reasoning
│   ├── decisions.md   what the build must do that the HTML does not show, and the designer's notes
│   ├── annotations.md every annotation in the frames read, as the reader found it
│   ├── views.md       sitemap, each view, what it builds as, content status
│   └── source/        home.html, <slug>.html …, assets/site.css, assets/fonts/, assets/…
└── extract/           what was read from the file, per frame
```

`<out>` is the repository's `design/` folder, or the directory you named; `scripts/out-root.mjs` decides which, and checks that the repository keeps `design/` out of a deploy (`.deployignore`) and `design/extract/` out of git. Keep the `.fig` and the exports outside the repository.

`handoff/` is the same package `sp-site-design-harness` writes with `/prep-handoff`, so `html-to-block-theme` builds from either. In a project repository, 0.13.0 or later finds it at `design/handoff/` by itself; anywhere else, run it (0.11.1 or later, the first to read everything this package holds) on `handoff/source/`. The file names, the single stylesheet, local fonts and the sections of the three documents are specified in `skills/fig-to-html/references/handoff-package.md`, one document that the harness and html-to-block-theme ship too; what this plugin does to write the package from a `.fig` is in `skills/fig-to-html/references/writing-the-package.md`.

`annotations.md` is this plugin's own addition to that package: every annotation the designer left on the frames that were read, each once and exactly as written, with the frames and layers it is on. The reader writes it, so nothing in it is paraphrased. `html-to-block-theme` 0.11.1 or later reads it beside `decisions.md`.

Two things differ from a harness package. It can be partial: it holds the frames converted so far, `views.md` lists the pages still to come, and a later run adds to it. And nothing is designed that the file lacks: a gap is recorded as inferred or as an open item.

The desktop frame is treated as the source of truth and the mobile frame, when
the design has one, as the narrow end. The widths between are decided by the
model.

## Standards

The pages are also held to the team's accessibility and design standards (WCAG 2.1 AA), kept in `skills/fig-to-html/references/standards.md` until they move to a shared place:

- What the HTML controls (structure, labels, focus, motion, the type-rendering baseline) the page must meet.
- What the designer drew (contrast, target sizes, states) is checked. A failure is fixed where the fix cannot be seen, and otherwise built as drawn and reported for the designer with its measured value.
- The file is checked against the team's hand-off checklist: which views, mobile frames, states and theme assets it holds.
- A gap is filled from a named team default, and said to be one.
- Palette colours take the team's slot names (`canvas`, `surface`, `ink`, `accent`) where they play those roles.

Two tools do the checking: `scripts/check-package.mjs <handoff folder>` reads the package and exits non-zero on a failure, and `scripts/page-audit.js` is run in the page for what only a browser can measure. A reviewer that did not build the page compares it with the exports once at the end.

**Then the pages are tested, when the [Kosh](https://github.com/a8cteam51/kosh) plugin is installed.** The run serves the pages on this computer and runs Kosh's functional and accessibility tests on them, in Kosh's own browser. It writes every finding to `kosh-findings.md` beside the package, fixes each one that is the pages' own, and runs the tests once more. What the second test still finds is reported and not fixed. A fault the designer drew is built as drawn and recorded for the designer, as above. Without Kosh the run ends at the package check and says the pages were not tested. The step is `references/kosh-on-a-package.md`, one document that sp-site-design-harness ships too.

## The reader on its own

`scripts/fig.mjs` has no dependencies and can be used without the skill:

```bash
node scripts/fig.mjs pages   Client.fig
node scripts/fig.mjs frames  Client.fig --page "Mockups"
node scripts/fig.mjs find    Client.fig "homepage"
node scripts/fig.mjs extract Client.fig --node 7311:4776 --out ./extract/home-desktop
node scripts/fig.mjs render  Client.fig --node 7311:4776 --out ./pictures/home-desktop.png
node scripts/fig.mjs annotations ./extract --out ./annotations.md
```

`extract` writes `node.json` (the tree as drawn, with component instances
expanded), `outline.txt`, `layers.txt` (the tree as text, one line per layer
with its values), `tokens.json`, `notes.md`, `notes.json`, `assets.json` and
`assets/`. Only the images the node draws are copied out of the file.

`render` draws one node as a PNG at 1x, the picture Figma's own export would
give. It draws the outline the file stores for every shape and every letter,
each where Figma's layout put it, so it needs no font file and lays nothing
out again. It turns the drawing into pixels with Chrome, Chromium, Edge or
Brave (`CHROME_PATH` names another), and `--scale 2` draws at twice the size.
Its summary lists what it could not draw as Figma does.

`annotations` reads every extract in a folder and writes one log of the
designer's annotations.

## Limits

- The `.fig` format is undocumented and can change. The reader was written
  against format version 106 and tested on one production file, from which one
  page has been converted and checked against its exports at two widths.
- A component instance can read as complete while showing its component's
  default content. The check against the PNG export is what catches that.
- An image fill with a custom crop is reported as cropped, without the crop.
  `render` draws the crop.
- `render` was measured against Figma's own exports of one page at two widths:
  0.2% and 0.4% of pixels differed by more than 8%, nearly all at the edges of
  shapes and letters, where a browser softens an edge in quarter-pixel steps.
  Those frames hold solid and linear-gradient fills, cover and cropped images,
  drop shadows, inside and centre strokes, opacity and text. Drawn, but never
  checked against an export: masks, radial gradients, inner shadows, layer
  blur, tiled and fitted images, outside strokes, underlines and blends.
- `render` does not apply a background blur, an image adjustment, an angular
  or diamond gradient, or a blend a browser lacks. It counts each in its
  summary. Where two layers meet between whole pixels its picture can show a
  hairline. A node past 16,384 pixels on a side is not drawn.
- An instance resized with Figma's Scale tool is read at its scaled size and
  position. Its paddings, gaps and stroke weights in `layers.txt` are still
  the component's own.
- Figma comment threads are stored on Figma's servers, not in the file.
- Fonts are named in the file but not included. A freely licensed family is
  fetched and stored in the package; any other needs you to confirm its licence.
- Radial, angular and diamond gradients inside SVG artwork fall back to their
  first colour. Masks are reported on the layer, not applied.

## Requirements

Node.js 22.15 or later. `unzip` on `PATH` when reading a `.fig` directly. Chrome, Chromium, Edge or Brave for `render`. A browser the agent can drive, for the checks.
