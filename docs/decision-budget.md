# How much comparison work are we asking for?

**Start with three works.** A complete order is feasible in a few decisions. Let the fourth entry be the first voluntary test of the product. These are calculated bounds for a particular interaction, not observations of real users.

## What “two or three” means

Suppose the three movies are *Arrival*, *Parasite* and *Moonlight*. Start with the first two in randomized screen positions. Imagine the user chooses *Arrival*.

- Ask *Moonlight* against *Parasite*. If the user chooses *Parasite*, the order follows immediately. Two comparisons are enough in that branch.
- If the user chooses *Moonlight*, it could still sit on either side of *Arrival*. Ask that pair. There are now three decisions.

For each possible winner of the first pair, one path ends in two answers and two paths end in three. Together those are all six possible strict orders. With a randomly ordered input and a consistent strict preference, the mean is 8/3 answers. Do not market that number as a real completion time. Finding and selecting the works also costs effort.

## Varying the opponent

The figures below split at the exact middle. The app now deliberately does not, because every new title would open against the same film, then the same film a quarter of the way in. [The ranking module](../src/ranking.ts) instead picks from the middle third of the open positions, favoring titles that have not appeared lately. Placement works the same way.

Only the first question may cost an extra comparison, so the maximum for one more title is one above the last column below. In a simulation of 3,000 random placements at each size, the average rose from 4.48 to 4.49 questions for 20 titles, 6.73 to 6.76 for 100 and 8.98 to 9.09 for 500. With 100 titles, 34 different ones served as the opening opponent instead of one.

## Double-checking a finished list

Insertion always compares a new title with both of its final neighbors, so asking about neighbors again adds little. One wrong early answer instead strands a title beside that opponent, with few answers holding it on that side. Double-check asks about those titles against others between a twelfth and a fifth of the list away.

This was simulated with an invented person whose close calls vary and who gives a wrong answer 3% of the time. It is not evidence about real users. For 100 titles, 6.3% of all pairs started out of order. Ten checks brought that to 5.3%, 30 to 4.6% and 100 to 4.0%. The worst misplacement fell from 39 places to 29, 23 and 18. Ten checks took about 27 questions, including placing titles again. Picking pairs by fewest total comparisons barely helped at that size.

## Starting from scratch versus adding one

A decision with two possible answers supplies at most one bit. There are n! strict orders. A comparison-only method therefore needs at least ceil(log₂(n!)) decisions in the worst case to identify an arbitrary strict order. See the [MIT decision-tree argument](https://live.ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/cda4cc0c0e626bfbd30bc15fb78c3994_MIT6_006S20_r05.pdf). An exact lower bound need not be attainable.

Inserting the kth work into an existing order gives k possible gaps. Split the gaps as evenly as possible each time. The worst case is ceil(log₂ k). Summing from k = 2 through n gives the full setup cost below.

| Titles in a completed list | Lower bound for a full sort | Proposed insertion method from scratch, maximum | One more title afterward, maximum |
|---:|---:|---:|---:|
| 3 | 3 | 3 | 2 |
| 5 | 7 | 8 | 3 |
| 10 | 22 | 25 | 4 |
| 20 | 62 | 69 | 5 |
| 50 | 215 | 237 | 6 |
| 100 | 525 | 573 | 7 |

The assumptions matter. Strict answers, no skips, no changes of mind, no prior knowledge. An approximate recommendation can use fewer answers. Asking all pairs wastes effort. For 100 works it would mean 4,950 choices. Do not force anyone to rank a whole import.

## What to save after three questions

Represent a list as ordered groups. Equal works share a group. With n groups, number gaps 0 through n, starting above the first group. While inserting, keep inclusive gap bounds L and H. Initially L = 0 and H = n. For the opening trio use the lower-ranked opponent as described above. For later additions compare with group floor((L + H + 1) / 2), using one-based group numbers. A win against group j sets H to j − 1. A loss sets L to j. A tie joins that group by explicit consent. Stop as soon as L = H. Choose a different informative pivot after a skip, or pause if none remains.

With 20 distinct works, imagine the newcomer beats #10, loses to #5, then beats #7. Its remaining positions are #6–7. Show “6th or 7th · Finish ranking.” It stays outside the numbered order. With 100 existing works, three decisive splits can still leave 13 places. A range is conditional on the current order and those choices. It is not a statistical confidence interval. When existing groups contain ties, use the two bounding titles as labels so group indices never masquerade as item ranks.

## How it can fail

A single wrong answer at the first split can rule out the correct half of the list. For instance, tapping #10 over a true new favorite forces it to #11 or lower. More comparisons inside that interval cannot repair the error. Keep Undo visible throughout and show the direct choices in the result. “Place again” starts with the full range and keeps the prior place until the user accepts the replacement.

An insertion exercise can conceal cycles. A person may prefer A over B, B over C and C over A. If a later edit conflicts with the active order, show the conflicting choices and offer a fresh placement or keep the previous order. Preserve earlier choices as dated history. Never count an inference as a direct win. If the order changes during a draft, re-evaluate its bounds from surviving answers and ask again if inconsistent.

The product makes **a personal ordering editable**. It cannot remove mood, recall, popularity, question order or the constraints of a linear list. [Sengupta, Srebro and Evans](https://arxiv.org/abs/1901.09659) found that the tradeoff between effort and prediction depends on the task. Their study used images and GIFs. It cannot establish a winner for Slottd. [Research on noisy comparisons](https://proceedings.mlr.press/v70/maystre17a.html) motivates testing mistakes separately from an idealized sort.

## Checks completed during planning

A mathematical check enumerated every possible gap for lists with 1–100 groups (5,150 cases). The midpoint rule reached the intended gap in every case under consistent strict preferences, and the largest question count for each list size matched the bound. This checks the calculation only. No application or user behavior was tested.

## Pre-release checks

1. Exhaust all six strict initial orders and all insertion gaps for lists of 1 through 100 groups. Check order preservation, answer bounds, pause and replay. Check shared ranks and group splitting separately.
2. Inject one wrong first answer, undo it, then verify the original path is available. Skip all candidates, interrupt a write, remove a boundary, replay an event twice and resume a stale draft.
3. In a later consenting study, sample new pairs independent of the ranking procedure. Compare predicted choices from insertion, regularized Bradley–Terry and simple baselines on the same held-out pairs. Separate repeat consistency, skips, ties, effort and perceived control. With two disconnected comparison sets, abstain until connected.
4. Try a statistical model in the background only if users frequently repair placements. Require improved held-out agreement at equal effort and preference for the suggested order before replacing the simpler method. See [model choices](research/ranking.md).
