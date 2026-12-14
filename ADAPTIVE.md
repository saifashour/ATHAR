# ATHAR adaptive initiatives

## Run

Use Node 24 and npm. Run `npm ci`, `npm test`, `npm run lint`, then `npm run dev`.
The client entry is `src/main.tsx`. The old root React files are outside the app graph.
For the full app configure Gemini and team access on the server as described in
`.env.example`. Keep the Gemini key off the client. Use the matching Firebase
project and Firestore rules. For production run `npm run build` and start
`npm start` with NODE_ENV set to production and dependencies installed.

For a standalone practice site run `npm run build:practice` and serve `dist-practice`
over HTTPS. The full application remains in `dist`.
The static entry includes three authored bilingual exercises with no Firestore,
team portal, Gemini or field reporting. Practice results stay in the current tab.

## Evidence-based interviews

Open the full home page and use **Start my interview**. The sample is also reachable at
`/?clinic=first-internship`. The learner may practise offline without a grade. Verify
the full build under **About ATHAR** and check `/api/clinic/status`. A configured key
only indicates configuration. Run an interview to verify the provider actually responds.

### Launch and persistence

Use Node 24 and run `npm ci`, `npm run build`, then `NODE_ENV=production npm start`.
Set GEMINI_API_KEY and TEAM_ACCESS_CODE only on the server. Production disables the
old anonymous passcode setup. Optionally set GEMINI_CLINIC_MODEL, ATHAR_REVISION
or ATHAR_TIMINGS=1. Check-in links and browser speech require HTTPS outside localhost.

The new interview module uses a private server SQLite file at
`~/.athar-data/clinic.sqlite` by default. Configure ATHAR_CLINIC_DB to an absolute
file on a persistent, writable, private volume outside the public build. Run one server
process for this release. Live interviews are held in RAM for up to 45 minutes.
Restarting the process ends them. Ephemeral containers can lose their database,
including approved editions and 48-hour receipts. Do not rely on them for field work
without persistent storage. Keep database files and backups outside Git and dist.
The separate legacy Firestore app and its rules are unchanged. Its public read and
client write policy is unsuitable for personal details. Do not use it for confidential
information. The new clinic does not write answers, scores or receipts to Firestore.

### Render web service

Deploy the repository root as a Node web service. Use the checked-in Node 24
version, `npm ci --include=dev && npm run build` and `npm start`. Set
`NODE_ENV=production` and keep `GEMINI_API_KEY`, `TEAM_ACCESS_CODE` and
`SESSION_SECRET` on the server. A dashboard `NODE_VERSION` overrides the
repository setting. The server listens on Render's assigned port.

Check the live release in **About ATHAR**. The app and server should show the
same first twelve characters of the deployed Git commit. A configured provider
or database is a settings check only. Test both before starting a field event.
For lasting results, set `ATHAR_POSTGRES_URL` or point `ATHAR_CLINIC_DB` at
a file on a mounted persistent disk. On Render, the app flags local SQLite
because it cannot tell whether the directory is mounted. Default local files
can disappear when the instance restarts. Save any existing results before
redeploying or switching storage. Changing the URL does not migrate data.

### Two-minute walkthrough

1. From the home page choose **Start my interview**. Give a goal, select a time budget,
   review consent and start. Describe a real situation without names. Check that the
   follow-up, when needed, responds to the answer. Compare a vague team contribution
   with a detailed action lacking evidence in two separate practice sessions.
2. Open the rationale, attempt the personal task and review coaching. A retry can use a
   different approach. Then take a separate matched challenge. Open the evidence per
   criterion, edit the practice draft, download the plan and clear the tab between users.
3. **Share your experience** opens the team portal. Enter a redacted incident or adapt
   an existing published initiative. Generate the edition, check every anchor, exception
   and both pressure prompts with the contributor. Correct the draft before approval.
   The check is the team's attestation. A new version gets a new link. The last linked
   edition opens from the corresponding older initiative. Share only the public
   initiative link, never a participant return link. A team preview is excluded from
   live reporting. Use a separate learner tab to verify the actual participant flow.
4. **Impact Observatory** in the team portal shows only consented interview sessions.
   A field participant can opt into anonymous score storage for 90 days, then receive
   a private link. Use the link after 48 hours for one self-report. Shared excerpts
   and objections are opt-in, may include identifying details, and are visible to
   the team. Manual review only assesses whether the excerpt supports a step.
   The community suggestion requires at least five complete pairs with a common
   gap in at least three. It is a draft for human review. Old metrics remain separate.

### Evidence and calibration

The model receives the current task, response, optional clarification and four anchored
criteria only. One repair is allowed. Unmatched quotes or invalid IDs cannot produce
a total. Missing evidence and flagged answers remain unscored. The server computes
the signed difference over the same four criteria and stores only the optional aggregate
record plus four mark pairs, edition, task order and model identifier. Short assessments
estimate immediate task performance. They cannot establish causal impact or employment.

The twelve fictional Arabic and English items in server/calibration.json are separate
from production data. Give a reviewer the first task and criterion anchors in
src/clinic/core.ts. Ask them to assess each item independently before seeing any
generated scores. In a private copy fill human with four ratings in criterion order,
using 0, 1, 2 or null for insufficient evidence. Run `npm run calibrate` for a dry
inventory. With authorization and a budget run
`RUN_CLINIC_CALIBRATION=1 npm run calibrate -- /path/to/reviewed.json`. This runs two
judgments per rated item, plus at most one repair per judgment. Inspect disagreements
and cross-language consistency. The fixture has no human labels or measured accuracy
until reviewed. Never use a synthetic evaluation as a field outcome.

## Earlier field workflow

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

## Legacy measurement and limitations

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

## Earlier optional interviews within choice-based activities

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

## Vercel deployment

The root vercel.json builds the full Vite app and rewrites API calls to the Express
adapter in api/athar.js. Use Node 24. The server-only settings are GEMINI_API_KEY
for assessment, TEAM_ACCESS_CODE for team sign-in, a long random SESSION_SECRET
shared across instances and ATHAR_POSTGRES_URL for persistent field data. Use a
private TLS Postgres database with permission to create the two athar_clinic tables.
Keep preview and production databases separate. The local SQLite path is ignored
on Vercel. Without a configured database Vercel permits practice, while saving field
initiatives is disabled. The status route reports the storage mode without secrets.

On Vercel the tab carries an encrypted, authenticated continuation that expires
45 minutes after starting. This lets interviews move between short-lived instances.
It is still important to clear shared devices. Production records use conditional
writes for completion and replies. Each deployment's data is independent of older
SQLite files. Expired records are removed on database access. The server does not
automatically move any earlier data or provision paid services.
