# Slottd collaboration

Use subagents for parallel research, reviews, tests and implementation tasks that the orchestrator will integrate. Keep the synthesis and decisions in the main conversation.

Reserve separate top-level sidebar threads for work the user wants to follow up on directly, such as an independently continuing feature or design exploration. When creating those threads, omit `delegatedFrom`. Respect explicit instructions about thread creation and provider choices.

Keep everything needed after a conversation in the Slottd project directory. Use /tmp only for disposable intermediate work. Never depend on /tmp files to build, run or test the project.
