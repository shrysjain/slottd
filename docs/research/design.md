# Slottd design research

**Recommendation:** Build the identity around one object, the slot. A comparison is two covers and a question. Its result is a gap opening in your list and the title dropping into it. Unless a source is linked, the choices below are proposals to test.

## What the precedents teach

- **Flickchart:** It [shows two film posters and you click the better one](https://thenextweb.com/news/flickchart-crack-movie-fans), with a ["haven't seen" option](https://www.orlandoweekly.com/movies-tv/pulling-rank-2275117/). Keep that directness. An early reviewer also [questioned how one win by *The Sting* could outweigh several by *Blade Runner*](https://www.filmbuffonline.com/FBOLNewsreel/wordpress/2009/06/28/ranking-your-favorite-films-with-flickchart/). Placements need a visible reason.
- **Beli:** Users [compare places they have visited, and the app adds scores, leaderboards and streaks](https://en.wikipedia.org/wiki/Beli_(app)). Borrow the comparison and leave out the rest. Streaks reward volume over honest answers.

These accounts are secondary, and Flickchart's date from around 2009. Check both current products.

## Visual direction: the labeled shelf

Take cues from video-store shelves and record dividers: printed labels, tight rows, physical gaps. Use proportion and type, never fake wood or plastic.

- **Color:** Cool off-white and near-black, plus one signal color (start with a strong yellow) that means "this just moved" and nothing else. Set dark text on yellow. Cover art supplies the rest.
- **Type:** A condensed grotesque for ranks and titles, and a plain, readable companion for metadata. Use [tabular numerals](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/font-variant-numeric) so ranks align. Test non-Latin scripts before choosing.
- **Shape:** Square corners, hairline rules, no shadows. Keep movie and show posters portrait and album covers square.

## Comparison

1. Ask "Which do you prefer?" above two equal covers, side by side where legible, stacked at high zoom or narrow widths. Print title and year beneath each, plus artist for music.
2. Make each cover and its label one button. Tapping commits the answer.
3. Below, offer "Rank equally" and "Skip". Put "Haven't seen it" (or "Haven't heard it") under each cover, because it applies to one title. Tie and skip mean different things in the [ranking model](ranking.md), so never merge them.
4. Keep Undo in a fixed position after every answer. Do not hide it in a toast that expires.
5. Show no rank, score or community average before the choice. They could anchor the answer.
6. Reveal a completed placement immediately. After three answers on longer lists, offer "Save for later" and "Keep going".

Avoid swiping: with titles on the left and right, its meaning is ambiguous.

## Placement result

This is the signature moment. Show the title between its real neighbors, for example:

> **4  Heat**
> Between *Alien* and *Fargo*
> You picked it over *Fargo*.

The neighbors part, the cover enters the gap, and the yellow marker fades to a thin rule. Aim for under 400 ms and let the next tap interrupt it. Save this for a title's first placement or a meaningful move.

Insertion preserves the existing relative order. Distinguish a direct choice from an inferred neighbor. When several gaps remain, show the possible range under “Finish ranking” and offer “Continue”. Leave out decimal scores and confetti.

## Navigation and list

- Put Movies, Shows and Music at the top as text labels, always in the [same relative order](https://www.w3.org/WAI/WCAG22/Understanding/consistent-navigation.html). Give each its own URL and scroll position.
- Use ordinary navigation links with the current page marked. Adopt the [ARIA tabs pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/), including its arrow-key behavior, only if these become panels within one page.
- Anchor one "Compare" action within thumb reach, padded with [safe-area insets](https://developer.mozilla.org/en-US/docs/Web/CSS/env).
- Use compact rows: rank, small cover, title, year. Give the top three larger covers in the same column, keeping rank order clear.
- Tapping a row opens its comparisons, where answers can be changed. Keep unranked titles in a separate section with a count.
- Open an empty tab on title selection.

## Accessibility requirements

- **Targets:** WCAG AA requires [24 by 24 CSS pixels, with exceptions](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html). Aim for the AAA size of [44 by 44](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html).
- **Input:** Act on [release, not press](https://www.w3.org/WAI/WCAG22/Understanding/pointer-cancellation.html). Any drag needs a [single-pointer alternative](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html).
- **Contrast:** Text needs [4.5:1, or 3:1 when large](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html). Controls and meaningful graphics need [3:1](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html). Never set text over artwork. Pair yellow with words, since [color cannot be the only cue](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html).
- **Screen readers:** Announce placement as a [status message without moving focus](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html). When a new pair loads, move focus to the question. Give covers [empty alt text](https://www.w3.org/WAI/tutorials/images/decorative/) when the adjacent label already names them.
- **Motion:** Under [`prefers-reduced-motion`](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion), show the finished list with the marker in place.
- **Layout:** Support [320 CSS pixels without two-dimensional scrolling](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html). Sticky bars must not [fully hide focused items](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html).

## Anti-generic review

Anthropic's own guidance names [Inter, purple gradients on white, predictable layouts and convergence on Space Grotesk](https://platform.claude.com/cookbook/coding-prompting-for-frontend-aesthetics) as AI defaults. Another fashionable font does not fix that. Review real screens at 320 and 390 pixels wide, and reject the design if any answer is no:

1. With the logo hidden, does the placement screen still look like Slottd?
2. Would the layout stop making sense if the covers became software features?
3. Does every container do a job that spacing could not?
4. Does yellow appear only where something moved?
5. Is all copy specific to a title, list or action, with no "Discover your taste" slogans?
6. Are gradients, glass, glow, sparkle icons, pill clusters and decorative statistics absent?
7. Does it hold up with missing art, a 70-character title, two items and 500 items?

Then ask five people to compare titles and explain one placement in their own words. If they cannot, fix the explanation before polishing the animation.
