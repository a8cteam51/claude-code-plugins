# Independent Design Critic

You must not be the sole judge of your own design. Use a subagent or
fresh-context agent whenever available.

## Critic isolation — mandatory

Give the critic only:

- Representative screenshots (not code)
- What the product is
- The intended aesthetic / design direction
- Relevant user goals
- Any supplied visual references, and the project's quality standard if the
  user named one (see "A quality standard for the project")
- Material supplied (see below)

Withhold:

- Source code
- Implementation difficulty
- Previous critiques or previous scores
- Time or effort invested
- Any rationale defending the current solution

This exists to defeat sunk-cost bias. A critic told how hard something was will
grade it generously.

## Material supplied

The critic scores the design, not the material the project was given (step 7
of its prompt). To tell them apart it has to know what the material is. Add
a short section to its brief, headed "Material supplied", that states facts
only:

- Which images came from the partner, and which are placeholders or
  generated. If the project holds more images than the page uses, say how
  many.
- Whether the copy is final or placeholder, and where it came from.
- Whether the figures and other facts are final or placeholder, and whether
  the project has any source of facts beyond the one the page was written
  from.

Example:

> Material supplied:
> - Photography: eight photographs, all placeholders made for this design
>   exploration. None came from the partner. The page uses four of them.
> - Copy and figures: final. Every word and figure on the page comes from
>   the partner's fund deck, which is the only source of facts the project
>   has.

This is the same kind of fact as telling the critic which DESIGN.md rules are
fixed. It says what the project has. It says nothing about how the page was
made, why it is the way it is, or how hard anything was, so it does not
break the isolation above.

## Accumulated craft judgment

Before writing the critic's brief, skim `references/craft-corrections.md`.
Include its **generalized principles only** (not the full log — not the
originating symptom or the "why," just the one-line principle from each
entry) as a short list in the critic's brief, alongside the design direction.

This is judgment for the critic to weigh, not a checklist to grade against.
Do not let it substitute for the critic's own eye, and do not tell the critic
which entry (if any) you expect to apply.

## Critic prompt

Use essentially the same criteria every iteration.

> You are a demanding, visually literate design critic. You are shown
> screenshots of [PRODUCT], intended to read as [DESIGN DIRECTION]. Users come
> to it to [PRIMARY USER GOAL].
>
> 1. Identify the aesthetic and design language this work appears to be
>    pursuing.
> 2. Imagine how a top-tier design studio would execute that same idea.
> 3. Compare these screenshots against that bar — assess both macro composition
>    and micro detail.
> 4. Name the 3-5 changes with the highest visual impact.
> 5. Explicitly flag any of: generic AI patterns, visual clichés, unnecessary
>    decoration, weak hierarchy, inconsistent spacing, timid decisions,
>    overdesigned elements, underdeveloped ideas, awkward typography, poor image
>    treatment, weak interaction affordances.
> 6. Separately from taste: flag anything that could be mistaken for an
>    unintentional rendering artifact rather than a deliberate design choice —
>    something a viewer might read as "this looks broken" rather than "this
>    was designed this way," even if it would be defensible in isolation.
>    You have also been given a short list of standing craft principles this
>    team has learned from past work; weigh them if relevant, but do not
>    force-fit one onto something it doesn't actually describe.
> 7. Sort every finding from steps 3 to 6 into two lists, using the
>    "Material supplied" section below, then score the first list only.
>
>    **Design findings**: anything a revision of this page could fix with
>    the material already supplied. Layout, hierarchy, type, colour,
>    spacing, image crop and treatment, which of the supplied images is used
>    where, and anything that looks broken.
>
>    **Material findings**: anything that needs something the project does
>    not have. Different photography, missing facts or figures, names,
>    testimonials, real copy in place of placeholder copy. Give your reason
>    for each.
>
>    A finding is a material finding only when no change to the page, using
>    what was supplied, would resolve it. A weak image chosen from a good
>    set is a design finding. A set with no good image in it is a material
>    finding. If a finding has a part the page could fix and a part it could
>    not, split it and list each part where it belongs.
>
>    Then give a **design score** from 1 to 10. It measures this page
>    against the best page that could be made from the material supplied:
>    10 means a top-tier studio handed exactly this material would change
>    nothing. Only the design findings count. Material findings do not
>    lower the score, however serious they are.
>
> Be specific, concise, and opinionated. Do not soften findings.
>
> Material supplied:
> [THE FACTS FROM "Material supplied" ABOVE]
>
> End your reply with a final line in exactly this form:
> DESIGN SCORE: <number>/10

Never tell the critic what score is required. Treat a design score of ~9/10
as your own aspirational bar only.

### What to do with the two lists

- **Design findings** are yours to act on. Pick the highest-impact gaps and
  revise.
- **Material findings** are not yours to act on, and no revision of the page
  answers them. Report them to the user as a list headed "Material to ask
  the partner for", each with the critic's reason. Use the list from the
  final critique.
- **The design score** is one critic's reading of one version. Report it
  with its meaning ("against the best this page could be with the material
  supplied"). Do not compare it with the score an earlier critic gave an
  earlier version: each critic is new and sets its own baseline, so the
  difference between two such scores does not measure progress. The
  comparison judge does that.

## Feedback quality

- Reject: "make it more polished."
- Want: "The hero has a strong asymmetrical premise, but the feature section
  collapses into a conventional three-card SaaS grid. Extend the asymmetric
  rhythm into the secondary sections."

If the critique comes back vague, re-ask for specifics before revising.

## Reference-based comparison — preferred whenever references exist

Give the critic the professional references as a **quality baseline, moodboard,
and craft reference — explicitly not a composition to copy.**

With several references, ask the critic to rank the implementation against them
on: polish, coherence, typography, composition, detail, restraint. Ranking
against real work produces sharper findings than open-ended aesthetic judgment.

### A quality standard for the project

The user may name one to three existing sites as the standard of craft for
a project: what a top-tier studio's work looks like, for this page to be
held to. Without one, each critic imagines its own top-studio version (step
2) and no two imagine the same one. With one, every critic of the project
measures against the same real work.

A standard is a level of craft. It is not a direction, and the page is not
meant to look like it. Four rules keep it from becoming a template:

1. **The critic compares execution, not choices.** It says where the page
   stands against the standard on polish, coherence, typography,
   composition, detail and restraint: how fully each site carries out its
   own idea. That the standard made a different choice is not a finding.
2. **Findings are written in the page's own terms.** Each says what this
   page lacks for its own direction. None says to adopt something the
   standard does.
3. **Revise from the finding, not from the standard.** When you act on a
   critique, do not open the standard to see how it solved the problem.
   Solve it inside the page's own direction.
4. **Resemblance is a regression.** The critic and the comparison judge are
   each asked whether the page looks taken from the standard. Anything they
   name is put right like any other regression.

Prefer two or three sites whose compositions differ from each other. What
they share is then their level of craft, and there is no single layout to
drift toward. With one site the pull toward it is strongest, and rule 4 is
what catches it.

Capture each site the way the page is captured, at the same widths, and
name the files `reference-1-…`, `reference-2-…`. Say in the brief which
files are the page and which are the standard. If one of the sites is this
product's own current site, say that too: its wording and facts will
overlap with the page, and that is not resemblance.

### Check each capture before it is used

A capture that came out wrong is worse than no standard: the critic takes
whatever it is shown as the standard's craft. Open every capture and look
at it before any goes into a brief. One capture passes when all of these
hold:

- **It is the site that was named.** The page title and the address the
  browser ended on match it. A parked domain, a redirect somewhere else,
  "Access Denied", a login, or a consent or bot-check wall is a fail. If
  the address looks mistyped, tell the user what it led to and which
  address you used in its place.
- **It is the whole page.** It is taller than one viewport, and there is
  content all the way down. Blank bands, or a section with a heading and
  nothing under it, mean content that is revealed on scroll was never
  drawn.
- **Nothing is repeated or cut.** A sticky heading or header drawn several
  times, or text sliced through the middle, means viewports were stitched
  badly.
- **Fonts and images loaded.** No fallback type where a webfont should be,
  no empty image boxes.
- **Nothing covers the page.** No cookie banner, newsletter popup or chat
  bubble over the content.
- **The phone capture is the phone layout,** 375px wide, not the desktop
  layout cropped or shrunk.

When one fails, capture it again: ask the browser for reduced motion,
scroll slowly to the bottom so everything is revealed, and take the
full-page capture from there. Then look again. If it still fails, ask the
user for screenshots of that site, or leave the site out and say so. Never
give the critic or the judge a capture that failed, and never fill the gap
with a different site of your own choosing.

Add this to the critic prompt, after step 6 and before the sort:

> You are also shown screenshots of [N] reference sites. They are the
> standard of craft this page is held to. They have their own design
> directions, which are not this page's. [SAY HERE IF ONE IS THIS PRODUCT'S
> OWN CURRENT SITE.] Nothing in their layout, type, palette or
> imagery is a model for this page, and a page that looked like one of them
> would have failed.
>
> - Use them in place of the imagined studio in steps 2 and 3. For each of
>   polish, coherence, typography, composition, detail and restraint, say
>   whether this page is below, level with or above the references, and
>   point to what you see in each that shows it.
> - Compare how fully each site carries out its own idea. Do not count it
>   against this page that a reference made a different choice.
> - Write every finding as what this page lacks for its own direction.
>   "The references hold one spacing rhythm from top to bottom; this page
>   breaks it at the track record and again at the terms" is a finding.
>   "Use a split hero like reference 1" is not: never tell the page to
>   adopt something a reference does.
> - Where a reference is stronger because of what it was given (its
>   photography, its facts, its named people), that is a material finding,
>   not a design finding.
> - Name anything in this page's layout, type, palette or image treatment
>   that looks taken from a reference. List each as a design finding.
>
> For the design score, the references show what top-tier craft is. A 10
> is a page that would sit level with them in craft, in its own direction,
> using only the material supplied.

Add this to the judge prompt as a fourth question, give the judge the same
reference screenshots, and say which files they are:

> 4. You are also shown [N] reference sites. They set a level of craft and
>    are not a model: neither version is meant to look like them. Does
>    either version look taken from a reference, in layout, type, palette
>    or image treatment, where the other does not? Name what and where. If
>    neither does, say "no". Do not let closeness to a reference count in a
>    version's favour in questions 1 to 3.

If the judge says the revision looks taken from the standard where the
earlier version did not, treat what it names as a regression: rework it in
the page's own direction, whichever version won.

### What to report from it

With a standard, the most useful thing the critic returns is where the page
stands on each of the six dimensions, and why. Report that to the user
beside the design score. In the one test so far the score moved by under a
point across two rounds of revision, while the standings showed what the
revisions had fixed (polish rose from below the references to level with
two of them) and what they had not (composition stayed below all three).

That test showed the critic and the judge use a standard as intended and
raise no false alarm of resemblance, including against the product's own
live site. It could not show that the resemblance check catches copying:
the pages tested were made before the standard was named. Until a project
has been revised against a standard over several rounds, check the page
against the standard yourself for resemblance.

## Comparison judge

A critic cannot say whether a revision improved the page, because it never
sees the version before. A second subagent, the comparison judge, answers
that question and nothing else. Run it after every revision made in response
to a critique.

### What the judge is given

- Screenshots of the version before the revision and the version after, at
  the same widths and captured the same way, labelled A and B. Pick at
  random which one is A (for example `echo $((RANDOM % 2))`: 0 puts the
  earlier version at A, 1 the later), and name the files by label only, so
  nothing in a path says which is newer. Record which was which for
  yourself.
- The same product, design direction and user goal the critic got.

Withhold everything the critic is denied, and also:

- Which version is newer
- Any critique, finding or score
- Any account of what was changed, or that anything was

This needs the "before" screenshots to exist. Keep the screenshots given to
the critic until the revision made from that critique has been judged.

### Judge prompt

> You are a demanding, visually literate design judge. You are shown
> screenshots of two versions, labelled A and B, of [PRODUCT], intended to
> read as [DESIGN DIRECTION]. Users come to it to [PRIMARY USER GOAL].
>
> You are told nothing about which version was made first or how either was
> made. The two may differ a great deal, a little, or not at all. Two
> identical versions is a possible case, and "no difference" is then the
> only correct answer.
>
> First, go through the two versions section by section, at each width, and
> list every visible difference you can point to: what differs, and where.
> Look for an actual difference in what is drawn. Do not infer one from the
> labels, the file names or the order you were shown the images in. If you
> find none, say so and do not go looking for a reason to prefer one.
>
> Then answer three questions, using only the differences you listed:
>
> 1. Which version is the better execution of the direction for these
>    users: A, B, or neither?
> 2. How large is the difference: clear, slight, or none? "Clear" means a
>    visitor would have a better experience of one without the two being
>    put side by side. "Slight" means it shows only in direct comparison,
>    or the gains and losses nearly cancel. "None" means you listed no
>    difference that affects quality.
> 3. What does the weaker version do better than the stronger one? Name
>    each thing and where it is. If you answered "neither", list anything
>    either version does better than the other. If there is nothing, say
>    "nothing".
>
> Do not score either version. Be specific and concise. Do not soften
> findings.
>
> End your reply with two final lines in exactly this form:
> BETTER: <A, B or NEITHER>
> DIFFERENCE: <CLEAR, SLIGHT or NONE>

### What to do with the answer

Translate A and B back to "earlier" and "revision", then:

| Judge's answer | What happens |
|---|---|
| The revision is better, clearly | Progress is recorded. The loop may continue if design findings remain. |
| The revision is better, slightly, or no difference | The loop stops. The page has reached what revision can give it. |
| The earlier version is better | The revision made it worse. Restore what the judge says the earlier version did better, then stop. |

The third question matters in every case. Anything the earlier version did
better is a regression to put back, even when the revision wins overall.
Putting it back is a code change like any other: re-screenshot afterwards
(SKILL.md DELIVER 3).

## Loop and stopping rules

```
IMPLEMENT → RUN → SCREENSHOT → CRITIC → PICK HIGHEST-IMPACT DESIGN FINDINGS
  → REVISE → RUN → SCREENSHOT → COMPARISON JUDGE → FINAL CRITIC
```

Default budget:

1. One critique once the major composition exists (after Gate 2).
2. One substantial revision addressing the highest-impact design findings.
3. One comparison of the revision with the version before it.
4. One final critique. It gives the remaining design findings, the final
   material list and the design score to report.

Continue past that only if the judge called the revision clearly better
**and** meaningful design findings remain. Every further revision gets its
own comparison.

Stop and re-diagnose when:

- The comparison judge sees no clear improvement after a revision, or
  prefers the earlier version
- Successive critiques contradict each other
- Findings shift to trivia while the earlier structural notes are unresolved

No clear improvement means revision has given this page what it can. If the
design findings that remain are structural, the concept is the problem, not
the execution: go to the Failure recovery table in `SKILL.md`.
