# ATHAR adaptive initiatives

## Run

Use Node 24 and npm. Run `npm ci`, `npm test`, `npm run lint`, then `npm run dev`.
The client entry is `src/main.tsx`. The old root React files are outside the app graph.
For the full app configure Gemini and team access on the server as described in
`.env.example`. Keep the Gemini key off the client. Use the matching Firebase
project and Firestore rules. For production run `npm run build` and start
`npm start` with NODE_ENV set to production and dependencies installed.

For a standalone practice site run `npm run build:practice` and serve `dist`
over HTTPS. This replaces the build output. Rebuild normally for the full app.
The static entry includes three authored bilingual exercises with no Firestore,
team portal, Gemini or field reporting. Practice results stay in the current tab.

## Field workflow

1. In isolated test mode, capture an interview, correct the facts and expert rules,
   review the source material, then generate the initiative.
2. New initiatives attempt one structured four-skill plan and one translation at
   authoring time. Structural validation permits one repair for an invalid plan.
   The first component stores the reviewed editions as learningPlans, so existing
   immutable documents and top-level Firestore keys do not need migration.
3. Review each edition with the contributor. Inspect goal mappings, sources,
   examples, answer keys and feedback. If content is incorrect, leave the draft
   unpublished and generate a corrected version. A check records acknowledgement
   in the current UI before publication. It does not verify the contributor’s identity.
   Missing editions are marked as generated on demand. For older initiatives,
   when AI is unavailable the original material is still accessible.
4. Open the initiative as a learner. Choose the time budget, goal and obstacle.
   Answer one baseline scenario for every skill. A wrong or unsure answer takes
   priority over profile preferences. Ties use the ranked profile selections.
   Focused practice covers two skills, extended practice three. Other misses
   remain visible for later review. Correct answers open a direct challenge,
   misses open guidance. A first decision error triggers coaching and one retry.
5. The transfer items use fresh scenarios with no displayed hints. The before
   and after percentages use the same selected skills. Gap closure is the share
   of initial misses answered correctly at transfer. It is undefined when there
   were no initial misses. A new miss still appears in the final score and review.
   These are brief checks, not a qualification or evidence of behaviour change.
6. Download the plan. For a saved production assessment it includes an optional
   48-hour return link. After the window a participant can self-report completion
   once. Never include the link in shared demo material. The report uses a related
   action record, excludes it from assessment counts, and separates nonresponses.
   No notification is sent. The measurement depends on the device clock.
7. End each shared-device session from Explore to clear the draft, progress and
   saved items. Downloaded files stay on the device. Device speech features may
   depend on installed voices, browser permissions or online transcription.

## Measurement and limitations

The adaptive record contains scores, counts and missed skill titles inside the
existing identifiedGap string. Profile answers, practice attempts and the final
draft are not written to that record. Legacy text submissions and AI mentoring
retain their separate server flows. Do not collect sensitive personal material.
The existing Firestore rules permit public reads and client-created records.
Review access and consent before field deployment. The portal alone does not
secure direct database access. Follow-ups are self-reports, not authenticated
identity checks. The dashboard summarises the loaded sample of up to 100 records
per collection. It counts assessments, not unique people. Very old follow-up
links may fall outside the current sample.

Test bilingual rendering, keyboard-only navigation, screen reader announcements
and device speech support on the actual event equipment. The test suite uses
simulated model responses, not a live Gemini key.

## Individual AI interviews in the full GitHub app

The full app uses the server-side GEMINI_API_KEY. GEMINI_PERSONAL_MODEL is
optional. The separate static practice build has no interview endpoint. Use
the Express app to try this flow, including on the three example initiatives.

After the diagnostic, select **Start interview**. The learner can describe a
situation by typing or dictation. The first Gemini request asks one follow-up
with three editable suggestions. The second generates a coherent personal
initiative from the response, the selected goals, the time budget and measured
gaps. Step-by-step mode asks for simpler language. The learner may use the
standard activities instead at any point during the interview.

For field initiatives, the server re-reads the initiative by ID, checks publication
or team access, and derives the route from the source assessment. It includes
the related component excerpt and criteria in the prompt, without the original
expert transcript. Existing validated blueprints may be reused across learners.
Personal questions and activities bypass shared caches. A stale version or
malformed output cannot replace the reference criteria or scoring keys. One
repair is allowed per invalid response. Generated content is labelled as such.
It is not human-reviewed and can be wrong.

The learner sees an explanation, example, practice task, scenario with feedback,
a 48-hour action for each skill, and a fill-in template for a concrete deliverable.
A missed decision moves to a different source challenge after coaching. The
separate transfer assessment uses the original question set to preserve scoring.
The generated text stays in the interview language when changing the UI language.

The interview explains the data transfer before either submission. Common email,
URL and phone patterns are masked, but this is not comprehensive anonymisation.
Do not provide personal data. Free-text interview answers stay in component
memory and are sent to the AI service through the server. The generated program
can reflect those answers and stays in session storage with the learner's draft.
End the session between participants. Analytics use canonical skill titles
and scores, never raw interview text or personalized examples.

For a smoke test use the same source, pace and diagnostic choices twice.
Try a student with a design portfolio, then someone changing into sales.
Compare the follow-up, concrete examples, tasks and action plan. Confirm a
different decision follows an incorrect answer. Verify the transfer questions
remain stable. Test service unavailability by running locally without a key,
then choose the base activities to complete the exercise without AI.
