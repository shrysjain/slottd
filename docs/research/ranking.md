# Ranking a personal collection with a few choices

**Start with binary insertion and save unfinished placements.** Keep a separate ordered list for each person’s movies, shows and albums. The goal is a list the person recognizes and can correct. Adding an album should leave the relative order of every other album intact. Keep the actual answers separately so Slottd can explain a placement and later test whether a statistical model would do better.

## Three works in two or three decisions

Ask which of A and B the person prefers. Call the winner A. Compare C with B next.

- If C loses, show A, B, C immediately. The person chose A over B and B over C. Slottd inferred A over C.
- If C wins, both A and C beat B. Ask A versus C, then show either A, C, B or C, A, B.

This assumes consistent, decisive answers. Three works have six possible strict orders. Two binary questions can distinguish at most four outcomes, so any method sometimes needs a third question. Show the list as soon as the order is determined. Offer an optional “Adjust” action beside each work.

## Saving a placement

With 20 ranked works there are 21 possible gaps, including both ends. Compare the newcomer with the work that splits those gaps as evenly as possible. A win keeps the gaps above that work and a loss keeps those below. Repeat until one gap remains. This [bisection procedure](https://docs.python.org/3/library/bisect.html) takes at most `ceil(log2(n + 1))` decisive answers for n existing rank groups, or five for 20 and seven for 100.

After each answer, save the newcomer, the closest known work above and below it, and the list revision. Use open ends when either boundary is unknown. Someone who stops after two questions might see “Between #6 and #12” and resume later. That range describes the possible placements given the current order and answers. It carries no statistical confidence level. If the list changes, rebuild the bounds from surviving answers before resuming.

**“Rank equally”** puts both works in one group. Show the group together in later comparisons and allow a split. **“Can’t decide”** leaves the bounds unchanged. Offer a different comparison inside the range or save for later. Skips can extend the session.

## Mistakes and changing preferences

One mistaken tap near the start can eliminate half the list. Offer immediate undo and let people remove and reinsert a work later. Keep a history of direct choices with dates and screen positions. Mark corrected answers as superseded. Never count an inferred relationship as another vote.

Insertion alone rarely exposes contradictions because it avoids asking questions the existing order appears to settle. Suppose a later review yields C over A despite A over B and B over C. Show the three choices together and invite the person to revise one. If they decline, preserve the last accepted order and flag the conflict for later. Use the same review when edited boundaries cross. A cycle can reflect genuine changes in taste.

## What a score would add

**Regularized Bradley–Terry** is the strongest alternative when repeated answers disagree. [Turner and Firth](https://www.jstatsoft.org/article/view/v048i09) describe paired comparison models and presentation effects. Fit one score per work so the probability of preferring A to B is `1 / (1 + exp(sB − sA))`. Fit all active decisive choices together, adding a [quadratic penalty](https://choix.lum.li/en/stable/regularization.html) on scores to the negative log likelihood. This keeps undefeated works finite and pulls lightly tested works toward the middle. It can reconcile cycles, but a refit can move unrelated-looking titles. If two groups have never been compared, ask a question connecting them before claiming a relative order. Preserve explicit ties as shared scores.

**Online Elo** adjusts each rating by a step size times the difference between actual and expected results. [FIDE’s rating rules](https://handbook.fide.com/chapter/B022024) illustrate the arithmetic over rating periods. Updating after every tap makes the sequence matter. If A beats two equally rated opponents, the second loses fewer points because A is already stronger. Reversing the questions reverses which loser ranks higher.

**Z-scores** [center and scale existing values](https://stat.ethz.ch/R-manual/R-devel/library/base/html/scale.html). They preserve order when the spread is positive and are undefined at zero spread. Standardizing win rates still rewards an easy set of opponents.

## How to validate the choice

Check all six initial orders, every insertion gap, ties, skips, undo and interrupted sessions. Simulate occasional wrong answers and vary arrival order to measure how far one mistake propagates.

In a pilot, randomize left and right placement, hide popularity and current ranks, and measure side preference. Give each method the same answers and predict fresh pairs sampled independently of insertion, including close neighbors and distant works. Record predictions before asking. Report agreement per person, tie and skip rates, time to first list and subsequent corrections by list size. Test Bradley–Terry as a suggested reorder only if it consistently improves agreement at the same question budget and people prefer the revised lists.
