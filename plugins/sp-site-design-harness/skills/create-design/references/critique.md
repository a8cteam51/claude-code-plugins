# Independent Design Critic

You must not be the sole judge of your own design. Use a subagent or
fresh-context agent whenever available.

## Critic isolation — mandatory

Give the critic only:

- Representative screenshots (not code)
- What the product is
- The intended aesthetic / design direction
- Relevant user goals
- Any supplied visual references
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
