# Writing the package from a Figma file

What fig-to-html does, beyond `SKILL.md`, to write the package from a `.fig`. What the package holds, file by file, and what fig-to-html's package adds to it, is in `handoff-package.md` beside this file, the one document sp-site-design-harness and html-to-block-theme ship too.

## Local fonts

- For a family served by a font host, fetch that host's stylesheet with a current browser User-Agent and take the files it serves, for the latin subsets the content needs. When it serves one variable file for several weights, keep it as one file.
- A family that is not freely licensed: stop and ask the user to confirm the licence. Until then, use the closest open family and record the substitution.

## Adding to a package

When a run adds pages to an existing package, the header and footer already in `source/` are the ones to use. A new frame that draws them differently is a second header or an open item, not a silent change.

## `DESIGN.md`

- The four slots and the rule for naming the other colours are in `standards.md` § Token names.
- Take the reasoning from the designer where the file gives it: annotations, the style guide's text, presentation slides. Quote it.
- What is marked *inferred* is what the file does not say and no team default covers: a breakpoint, a narrow layout with no mobile frame. What is marked *team default* is filled from `standards.md` § Named defaults: a focus indicator, a hover with no variant, a pause control.
- Where a colour in the frontmatter and in `site.css` differ, `site.css` is right because it was checked against the exports.
