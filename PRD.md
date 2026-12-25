# afterword.

*a companion for the curious mind*

**Product requirements document · Hackathon MVP · Draft for review**  
Sarvam AI Year-End Hackathon · Read More Books · Android first

## 1. Product decision

Build for the moment a reader opens a physical book after a few days away. Within a minute, they should be able to remember an idea from their last session, reconnect it to something they thought or experienced, and return to the page.

The experience starts during the previous session. A reader can ask about a confusing line, capture a thought in their own language, or do both. Each item they choose to keep becomes material for their next visit.

**The core product promise is continuity across reading sessions.** A successful session can be as short as saving one sentence and putting the phone down.

## 2. Reader and problem

The initial audience is people who read physical books in short or interrupted sessions. Some read in a language different from the one they use to think or speak. They already look up words, photograph pages, use AI chats or write notes. Finding those fragments again and remembering why they mattered takes effort.

| Moment | Reader's question | Desired outcome |
| --- | --- | --- |
| Mid-page | What does this phrase mean here? | Resolve the confusion and resume reading. |
| Closing the book | What do I want to take away? | Keep a thought while it is fresh, in my own words. |
| Returning later | What was I thinking about last time? | Retrieve one idea before looking at the answer. |
| Applying an idea | Where did I put that example? | Find the original line and my reflection together. |

The initial hypothesis is that readers will return for a small, personally relevant prompt when saving its source takes little effort. The hackathon should test both sides of that hypothesis.

## 3. Scope and priorities

P0 defines the end-to-end demo. P1 features follow once the P0 journey works twice on a physical Android phone, including a cold restart. All priorities are proposed for the hackathon.

| Area | P0 · Required | P1 · Next |
| --- | --- | --- |
| Books | Add by title, optional author, switch books, resume last book, browse and manage saved items | Cover lookup and library search |
| Understand | Type or photograph a passage, correct extracted text, explain a selected word or passage, ask follow-ups, save an excerpt, word or insight | Gallery import, pronunciation playback and persistent conversation history |
| Reflect | Voice or text input, editable transcript, structured draft, reader approval, save original alone | Combine reflections across sessions |
| Recall | Last-session review, one personalized question, vocabulary cards, self-rating and simple spaced review | Personalized audio recap with playback controls |
| Language | English and Hindi pilot, independent input and response languages | Expand language pairs based on testing |

Defer full-book ingestion, automated chapter summaries, e-reader functionality, social features, streaks, leaderboards, push reminders, cross-device sync and subscription flows. The MVP assumes one reader per installation. A public launch requires a separate account, data access and recovery decision.

## 4. Experience and navigation

### First open and home

A new reader sees the supplied book mark, **afterword.**, the tagline and **Add a book**. A title is enough. Offer a language choice with a visible default and allow changes later. Request device permissions only when the reader invokes the relevant action.

On subsequent opens, home leads with the current title, author when available, and a book switcher. Show three large, equally discoverable actions above the fold on a typical Android phone.

| Action | Supporting copy | Destination |
| --- | --- | --- |
| **Understand** | Ask about a word or passage | Camera or text entry |
| **Reflect** | Say or write what stayed with you | Voice or text journal |
| **Recall** | Revisit what you saved | Latest learning and optional practice |

Below the actions, show the latest saved item with a link to **All saved**. With an empty book, show a short explanation of what will appear here. A reader can go straight to any action. No session timer, mandatory check-in or required order.

Use the supplied brand assets and Nunito Bold for headings, Nunito Regular for body copy, forest green `#26372F`, ivory `#F1EFE6` and secondary text `#536359`. Favor solid shapes, borderless groups and generous spacing. Keep one dominant action per task screen. Support system font scaling, screen-reader labels, 48 dp touch targets and visible recording state. Check Hindi glyphs and line wrapping on-device and use a compatible fallback font where needed.

### An example across two visits

A reader adds a book and photographs the sentence “A habit is a vote for the person I hope to become.” They select *vote*, request a Hindi explanation and save the word with the sentence. They record “I could leave my book on my pillow so I remember to read.” They edit the suggested note and save it.

The next evening, **Recall** asks “What change did you plan to make to help yourself read?” The reader thinks, reveals their own note, and marks it **Remembered**. They can revisit *vote* in context or return to the book. This example uses illustrative text and requires no preloaded content.

## 5. Functional requirements and acceptance criteria

### B · Books and saved items

- **B1** Creating a book with a nonblank title opens its home. Two books with the same title have distinct identities. Switching or restarting restores the selected book and its saved items.
- **B2** Each item belongs to one book and includes a type, creation time, original content, optional page reference and any reader-approved generated content. Distinguish excerpts, vocabulary, insights and reflections. Keep original language and translated text separately.
- **B3** All saved lists newest first and supports filtering by type. Readers can open, edit and delete items. Deletion requires confirmation and removes associated review prompts. Editing invalidates outdated questions and answers.
- **B4** Switching books during a pending request must never attach its result to another book. Repeated taps and retries produce a single saved item.

### U · Understand

- **U1** Offer camera and manual entry together. After capture, show editable extracted text with **Retake** and **Use text**. Allow selection of a smaller passage. If recognition fails or camera access is denied, keep typing available.
- **U2** For a word, show the meaning in this sentence and a short example. For a passage, lead with a plain-language explanation and offer more detail on request. Preserve the original beside the explanation. Allow a quote to be saved directly without generation.
- **U3** Follow-up questions use the current excerpt, the current conversation and relevant saved material from this book only. When the reader provides a word alone, label the general meaning and invite sentence context. Ask for more context when a claim depends on unseen pages.
- **U4** Save only on reader action. Let readers choose the original quote, a vocabulary entry with context, or an editable insight. Show confirmation and a quick way back to home. Discarding the conversation leaves explicitly saved items intact.

### R · Reflect

- **R1** Start with “What stayed with you?” Offer **Record** and **Write**. Recording shows elapsed time, stop and discard controls. Target clips up to 60 seconds for the demo. Show the limit before recording and stop safely at the limit.
- **R2** After stopping, provide playback, re-record and transcription. Let the reader correct the transcript before organizing it. On permission denial offer typing. On transcription failure retain the current clip for retry or discard.
- **R3** Generate an editable draft with a short note, key learning and personal insight where supported. Omit unsupported sections. Preserve uncertainty and disagreement. Never invent a personal experience, commitment or quote.
- **R4** Offer **Save original** and **Save reviewed note**. Keep the approved source text alongside the edited note. Back navigation with unsaved changes offers a choice to continue or discard. Generation failure leaves the source available to edit and save.

### C · Recall and repeat

- **C1** With saved material, offer **Review latest** and **Try a question**. With none, explain how to save a first item and link to Understand and Reflect. Never substitute generic book trivia.
- **C2** Practice opens with one question grounded in a saved item. Keep the answer hidden until **Reveal**. Show a concise suggested answer and a link to the source. Readers may answer mentally, skip, or exit. Self-rating replaces automated scoring for the MVP.
- **C3** Vocabulary cards show the word and original sentence first. Reveal the contextual meaning and example on demand. Use a saved explanation or source excerpt as a fallback when question generation is unavailable.
- **C4** New items are eligible immediately. Prioritize overdue items, then unseen items. **Again** schedules the next calendar day and resets progress. Consecutive **Remembered** ratings schedule review after 3, 7 and then 14 days, capped at 14. Use the reader's local calendar. Skipping, previewing and exiting leave the schedule intact.
- **C5** After each rating offer **Back to book** and **One more** while eligible items remain. When all are reviewed, allow voluntary browsing. Persist the schedule across restarts. This timing is a pilot assumption to validate with readers.

### P1 acceptance boundaries

Pronunciation plays the selected word in its source language. Audio recaps use only reader-approved material from the active book, show the script and allow pause, replay and stop. A speech failure leaves the text usable. Gallery imports pass through the same correction step as camera captures. Saved conversations, when introduced, must be removable per book.

## 6. AI, language and data boundaries

| Intended capability | Proposed service | Quality requirement |
| --- | --- | --- |
| Extract printed text | Sarvam Document AI | Reader can correct OCR before asking or saving. |
| Explain, discuss, structure and generate questions | Sarvam 105B | Ground output in supplied content and link each recall answer to a saved item. |
| Transcribe voice journals | Saaras | Preserve the reader's meaning and allow correction. |
| Bridge language gaps | Sarvam Translate where needed | Preserve quotations and names in the source text. |
| Pronunciation and recaps | Bulbul | Start playback only on request. |

These are proposed service assignments. Validate model availability, accepted media formats, latency, quotas, language pairs and data handling with small real samples before committing to the demo.

- The preferred response language applies to explanations, generated notes and prompts. Changing it preserves original excerpts and prior edits. Test English text with Hindi explanations and Hindi speech with English notes. If a language pair fails, offer the source and a supported retry choice.
- Label generated interpretations and distinguish them from the author's words and the reader's words. Treat passages as content to analyze. Instructions embedded in a photographed page cannot change app behavior or access other material.
- The Expo client calls an Express backend. Keep provider keys and MongoDB Atlas credentials server-side. Send only the material needed for the selected task. Explain remote processing before the first upload.
- For the pilot, keep approved items and schedules locally so review works offline. Use Express for AI calls. Defer Atlas persistence until reader identity, access control and deletion rules are defined. Local-only data can be lost on uninstall.
- Keep photos and recordings temporary. Clear app-managed media after completion or discard. Exclude raw content from analytics and logs. Confirm provider retention terms before testing with private journals.

## 7. Reliability and measurable outcomes

Saving, browsing and revealing previously stored answers should work without connectivity. During remote operations show progress promptly, allow cancellation and preserve input on failure. A late response must never overwrite reader edits. Provide a text path through the full cycle even when both device permissions are denied.

**Primary outcome** — the share of readers who save something on their first visit and return on a later day within seven days to reveal an answer or review a saved learning from the same book. Use first-time savers with a complete seven-day observation window as the denominator. Count each reader once. This measures return behavior. Assess actual recall separately.

| Pilot measure | Proposed target | How to evaluate |
| --- | --- | --- |
| First useful save | 4 of 5 readers within two minutes | Observe from first open without coaching. |
| Return to reading | 4 of 5 finish one recall interaction within 60 seconds | Time from home to Back to book on the second visit. |
| Reflection fidelity | 4 of 5 say the draft preserves their intent | Compare the source and reviewed note with the reader. |
| Grounding | All 10 sampled questions have a supported answer | Manually inspect the linked source, including edited notes. |
| Memory | Record unaided recall before reveal | Ask readers to explain one saved idea on the next day and compare with their original note. |

Use a moderated pilot and anonymized counts for the hackathon. A small pilot informs usability decisions. Longer-term retention requires follow-up observation.

## 8. Delivery sequence and demo gate

1. **Prove the loop with text.** Add and switch books, save an excerpt and a written reflection, restart, reveal a saved answer and update its schedule.
2. **Add contextual intelligence.** Validate explanations, book-scoped follow-ups, structured notes and personalized questions against a small bilingual sample.
3. **Add camera and voice.** Test real printed pages, ambient noise, permission denial, correction, retry and discard on Android.
4. **Polish the return visit.** Verify offline review, deletion, readable typography and the complete demo. Add P1 audio only after the required journey passes.

### Three-minute hackathon walkthrough

| Time | Demonstration |
| --- | --- |
| 0:00–0:30 | Open the current book and describe the idea the reader wants to remember. |
| 0:30–1:15 | Scan a line, correct it, ask about a word in Hindi and save it in context. |
| 1:15–2:00 | Speak a personal reflection, edit the generated note and approve it. |
| 2:00–2:45 | Reopen the app to simulate the next visit. Reveal a personalized answer, rate it and flip the vocabulary card. |
| 2:45–3:00 | Switch books to show distinct saved material, then return to reading. |

**Release gate** — run this journey twice on the target phone with real provider responses. Repeat the text path with camera and microphone denied. Verify that a cold restart retains approved work, an offline review succeeds, a deleted source never resurfaces and a second book receives no context from the first. Record failures and retest before presenting.

### Decisions to confirm

- Which second language best matches the pilot readers if Hindi is unsuitable?
- Does the hackathon require cloud persistence for the demo, or can Atlas follow the single-device pilot?
- Which provider limits and retention terms apply to the team's account, and how do they affect clip duration and page capture?
