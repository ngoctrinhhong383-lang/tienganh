# IELTS VOCAB LAB

A responsive IELTS vocabulary learning website built with vanilla HTML, CSS and JavaScript.

## Features
- **2,024 searchable entries**: 994 original vocabulary records plus 1,030 collocation entries derived from the project's existing collocation lists. There are 2,000 distinct headwords/phrases after deduplication. Original vocabulary records include IPA, definitions, Vietnamese meanings, examples and memory hints; collocation entries are labelled as collocations and linked to their base word.
- **18 topic collections:** Education, Environment, Technology, Health, Society, Work, Culture, Tourism, Transport, Science, Food & Agriculture, Media, Government & Policy, Housing & Urban Life, Globalisation, Law, Family and Architecture.
- Band filters and topic-based discovery across vocabulary and collocations.
- Cambridge Dictionary and Oxford Learner's Dictionaries reference links.
- Seven interactive practice games: flashcards, word matching, meaning quiz, sentence builder, listening lab, spelling sprint and timed sprint.
- Practice decks can be filtered by target band and topic.
- 12 original Reading passages and 12 original Listening scripts, each with three multiple-choice questions and automatic answer checking.
- Browser text-to-speech playback for Listening scripts; voice quality depends on the user's device and browser.
- Original IELTS-style Speaking and Writing prompts for extra practice.
- Official IELTS sample-test links from IELTS.org, British Council and Cambridge English.
- Original Voca owl mascot, colourful topic cards and responsive light/dark themes.
- Browser-based English pronunciation with Speech Synthesis, saved words and local progress tracking.

## Practice sources and editorial approach
The website's original vocabulary explanations, example sentences and practice prompts are learning content created for this project. They are not copied from live IELTS papers or proprietary dictionaries. The practice sections are informed by the public task formats and preparation guidance published by:
- [IELTS.org — Academic sample test questions](https://www.ielts.org/take-a-test/preparation-resources/sample-test-questions/academic-test)
- [IELTS.org — General Training sample test questions](https://www.ielts.org/take-a-test/preparation-resources/sample-test-questions/general-training-test)
- [British Council — Free IELTS practice and mock tests](https://takeielts.britishcouncil.org/prepare/ielts-free-practice-mock-tests)
- [Cambridge English — IELTS preparation](https://www.cambridgeenglish.org/exams-and-tests/ielts/preparation/)

## Run locally
Open `index.html` in a modern browser. No build step or package installation is required.

## Publish with GitHub Pages
1. Open repository **Settings → Pages**.
2. Under **Build and deployment**, select **Deploy from a branch**.
3. Choose branch **main** and folder **/(root)**, then save.
4. Wait for the Pages deployment to finish; the site URL will appear in the Pages section.

## Dictionary and media notes
Cambridge and Oxford dictionary pages are linked as external references. This project does not reproduce their proprietary dictionary databases. Pronunciation uses the browser's available English voice; voice quality depends on the device and browser. Vocabulary images use Unsplash image URLs and require an internet connection.

## Project structure
- `index.html` — application structure
- `styles.css` — responsive visual system
- `data.js` — vocabulary dataset
- `app.js` — navigation, search, practice, games and local progress
- `owl-mascot.svg` — original Voca mascot illustration


## Vocabulary expansion and Speaking Studio

- The vocabulary collection now contains 994 learning entries across 18 IELTS themes, with at least 52 unique terms in every theme, with band levels, Vietnamese meanings, English definitions, examples, collocations, memory hints, and topic filters.
- Cambridge and Oxford are linked as external dictionary references. Their full proprietary dictionary databases are not copied into this project.
- Speaking Studio includes original topic prompts for Parts 1–3, structured answer outlines, topic vocabulary suggestions, microphone transcription where supported by the browser, and basic text-based practice feedback.
- The Speaking page can call a secure server endpoint when `window.VOCA_AI_ENDPOINT` is configured. The endpoint receives JSON with `task`, `topic`, `part`, `question`, `answer`, `history`, and `targetBand`, and may return `{ "reply": "...", "feedback": "..." }`.
- Do not put an AI provider API key in `app.js`, `index.html`, or any public GitHub file. Configure a server-side proxy and keep its key in a server secret. Without that endpoint, the page uses a clearly labelled practice-mode heuristic; it is not a real AI examiner and cannot reliably score pronunciation.
- Browser speech recognition support varies by browser and device. Microphone access requires user permission.

 
## Vocabulary scale and accuracy
- The current bundled dataset contains 994 records and 970 distinct word or phrase forms; some terms appear in more than one relevant topic. Record IDs have been checked and made unique. This is not 170,000 entries.
- A 170,000-entry target is a long-term expansion goal, not a completed feature. The site must not inflate the count with duplicated words, invented definitions, or unverified translations.
- Cambridge and Oxford remain linked reference services; their proprietary dictionary content is not bulk-copied. Large-scale expansion requires a licensed or clearly reusable source, deduplication, editorial validation, and staged imports.


## Vocabulary count note
The 2,024 records comprise 994 original vocabulary records and 1,030 collocation records. The collocation records are supplementary phrase-learning entries linked to their base vocabulary item; they are not 1,030 additional standalone dictionary definitions. Repeated headwords/phrases are deduplicated in the 2,000 distinct searchable terms count.


## IELTS Reading & Listening mock practice
- The practice area now includes an original Reading mock and an original Listening mock, each with 40 multiple-choice questions and automatic answer checking.
- Reading contains three themed passages. Listening contains four sections and can be played using the device/browser's English text-to-speech voice; it is not professionally recorded IELTS audio.
- These are original practice materials, not official IELTS papers. The current passages and listening scripts are shorter than the full official test's typical timing and length; further expansion is still needed before describing them as full-length exam simulations.
