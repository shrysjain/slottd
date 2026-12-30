# A first list in one sitting

Start with one format and three works the person knows. Ask for familiarity first. Asking only for favorites excludes anything the person disliked. Three is a design hypothesis, chosen because a person can see a real ordered list after at most three decisive comparisons.

## What the research supports

[Netflix](https://help.netflix.com/en/node/100639) describes an optional picker for new profiles. Slottd can borrow its low commitment while asking a different question. The familiarity picker supplies candidates. Only the later choices establish order. Research on [eliciting pairwise preferences](https://bia.unibz.it/esploro/outputs/conferenceProceeding/Eliciting-pairwise-preferences-in-recommender-systems/991005772686401241) concerns recommendations, so it does not establish that people will prefer this interaction for keeping a diary.

[Music recommendation research](https://arxiv.org/abs/1912.04696) found that people with less mainstream tastes can receive worse recommendations. That is a reason to test who recognizes the starting selection. It does not tell us the ideal mix of albums. A [randomized study of social ratings](https://pubmed.ncbi.nlm.nih.gov/23929980/) found prior votes influenced later votes in an online community. Keep community scores out of the decision and test for side preference separately.

## Proposed first visit

1. Show the actual **Movies · Shows · Music** navigation from the start. Default to Movies on an unqualified visit. Respect deep links. Remember the last tab. Start Music with an explicit “Albums” heading.
2. “Pick three movies you remember well.” Show search immediately and an initial batch of 12 suggestions, with “Show more” and “Skip setup.” Test six popular choices, three older works and three varied regional or genre picks. Deduplicate across batches until the pool runs out. Use a manually checked starter pool with permitted metadata where charts are unavailable. Allow a language or region change. Browser language is a hint, never evidence of location or taste.
3. Show a selection count, removable choices and a clear next action. Changing search or loading more preserves selections. Nothing selected lets someone browse. One selection enables “Save for later ranking.” Two enable “Compare two.” Three enable “Rank these three.” Never invent a viewing date or mark an untouched suggestion as disliked.
4. Randomly pick a first pair, then compare the remaining work with the lower of the two. If it loses, the order is known. If it wins, compare it with the higher one. The bound assumes consistent, strict choices. Randomize screen sides once per question and keep them stable through rerenders. See the [decision rules](ranking.md) for ties and skips.
5. Show the actual list with “Adjust” and “Add another.” Explain “Saved in this browser” after a successful local write. Keep account backup optional. Avoid auto-starting another tab.

## Where people might get stuck

**Nothing looks familiar.** Keep direct search available. Test alternate titles, artist names and non-Latin scripts. If the provider fails, preserve the selected works and offer manual entry. Distinguish no results from a failed request.

**A choice feels impossible.** “Rank equally” means an explicit shared place. “Skip” records no preference. “I don't know this one” removes a mistaken selection from the current exercise and offers a replacement. Never delete an existing log as a side effect.

**The next visit.** Open the existing list, with a short path to log another work and a separate “Finish ranking” action for interrupted placements. Keep comparison optional after logging. Watch whether someone adds a fourth work and later returns without a reminder.

## What would change the recommendation

Run the [moderated and beta studies](validation.md) first. If recognition fails, compare the balanced selection with search-first and locally curated alternatives. If people find works but abandon comparisons, test two works versus three. If they finish yet never add another, interview them about their last real viewing or listen before spending time on streaks or notifications.
