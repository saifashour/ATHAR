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
The static entry includes four authored bilingual exercises with no Firestore,
team portal, Gemini or field reporting. Practice results stay in the current tab.

## Learners and team members

Explore is the default. The public catalogue contains published initiatives and
practice activities. A reviewed open-response activity has a **?lesson=** link.
Earlier **?clinic=** links no longer start interviews. Publishing a lesson requires
a separate approval. When an approved lesson is linked to a published initiative, the public shelf shows only the canonical initiative; direct lesson links and existing follow-ups remain supported.

**Team portal** requires the server access code. Only the team can capture
interviews, simulate follow-up questions, author activities and open detailed
reports. A simulation is excluded from measurement. A 48-hour participant link
only grants access to that participant's follow-up, objection and withdrawal.
Verify the deployed release under **About ATHAR** and /api/clinic/status.
Use a synthetic practice goal to verify an actual model response.

### Launch and persistence

Use Node 24 and run `npm ci`, `npm run build`, then `NODE_ENV=production npm start`.
Set GEMINI_API_KEY and TEAM_ACCESS_CODE only on the server. Production disables the
initial passcode setup. Optionally set GEMINI_CLINIC_MODEL, ATHAR_REVISION
or ATHAR_TIMINGS=1. Check-in links and browser speech require HTTPS outside localhost.

The new interview module uses a private server SQLite file at
`~/.athar-data/clinic.sqlite` by default. Configure ATHAR_CLINIC_DB to an absolute
file on a persistent, writable, private volume outside the public build. Run one server
process for this release. Live interviews are held in RAM for up to 45 minutes.
Restarting the process ends them. Ephemeral containers can lose their database,
including approved editions and 48-hour receipts. Do not rely on them for field work
without persistent storage. Keep database files and backups outside Git and dist.
Public clients request only published initiatives and the specific records
needed by a follow-up or referral link. The team encrypts newly saved interview
records on the server with AES-256-GCM before writing them to Firestore.
Configure a stable random ATHAR_SOURCE_KEY in the server environment before
collecting interviews. Without it the server uses a sufficiently long SESSION_SECRET
or falls back to GEMINI_API_KEY. Changing the effective key makes old ciphertext
unreadable. Plan a controlled re-encryption before rotation and retain keys privately.
Prior plaintext records and direct Firestore rules are unchanged. Restrict access
and migrate old records separately before collecting sensitive data. Review
all public fields with the contributor before publication. Open-response
assessments use the separate server database.

### Render web service

Deploy the repository root as a Node web service. Use the checked-in Node 24
version, `npm ci --include=dev && npm run build` and `npm start`. Set
`NODE_ENV=production` and keep `GEMINI_API_KEY`, `TEAM_ACCESS_CODE` and
`SESSION_SECRET` on the server. A dashboard `NODE_VERSION` overrides the
repository setting. The server listens on Render's assigned port, trusts the
reverse proxy (`trust proxy = 1`) for per-visitor rate limiting, and exposes
`GET /api/health` for Render health checks.

Check the live release in **About ATHAR**. The app and server should show the
same first twelve characters of the deployed Git commit. A configured provider
or database is a settings check only. Test both before starting a field event.
For lasting results and persisted prepared blueprints, set `ATHAR_POSTGRES_URL`
or point `ATHAR_CLINIC_DB` at a file on a mounted persistent disk. On Render,
the app flags local SQLite because it cannot tell whether the directory is
mounted. Default local files can disappear when the instance restarts. Save any
existing results before redeploying or switching storage. Changing the URL does
not migrate data.

### Two-minute walkthrough

1. Enter **Team portal**, then **Interviews**. Use **Field interview** for
   audio or text. **Interview simulation** lets the team test a vague answer
   and a specific answer and compare follow-up questions.
2. Use **Design a lesson**. Select approved rules, an existing initiative or
   enter a redacted incident. Generate the lesson. Review the rules, exceptions,
   anchors and two matched tasks with the contributor and correct them before
   confirming permission to publish. Pressure prompts stay in team simulations.
3. Open the lesson through **Preview learning**. Try a baseline response,
   practise the targeted skill and complete an independent second task. Review
   the evidence and score change. A real learner can save results by consent.
   Only share the lesson link. The participant's return link is private.
4. In **Impact**, the default report groups consented online lesson sessions.
   Older interviews can be selected individually.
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
   when AI is unavailable a source summary remains accessible in the same interface, without generating a score. The legacy player is no longer available.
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
draft are not written to that record. Legacy text submissions and AI mentoring endpoints retain their separate server flows for compatibility; the old learner player no longer links to them. Do not collect sensitive personal material.
The existing Firestore rules permit public reads and client-created records.
Review access and consent before field deployment. The portal alone does not
secure direct database access. Follow-ups are self-reports, not authenticated
identity checks. The dashboard summarises the loaded sample of up to 100 records
per collection. It counts assessments, not unique people. Very old follow-up
links may fall outside the current sample.

Test bilingual rendering, keyboard-only navigation, screen reader announcements
and device speech support on the actual event equipment. The test suite uses
simulated model responses, not a live Gemini key.

## Optional AI personalisation for choice-based activities

After the diagnostic, choose **Tailor practice**. Review the skill summary.
Typing or dictating a goal is optional. **Personalise my practice** sends the
diagnostic, preferences and goal to Gemini for generation in a single step.
The standard path uses the same priorities without sending the goal to Gemini.
Use the full app for AI personalisation. GEMINI_PERSONAL_MODEL is optional.

For field initiatives, the server re-reads the initiative by ID, checks publication
or team access, and derives the route from the source assessment. It includes
the related component excerpt and criteria in the prompt, without the original
expert transcript. Existing validated blueprints may be reused across learners.
Personalised activities bypass shared caches. A stale version or
malformed output cannot replace the reference criteria or scoring keys. One
repair is allowed per invalid response. Generated content is labelled as such.
It is not human-reviewed and can be wrong.

The learner sees an explanation, example, practice task, scenario with feedback,
a 48-hour action for each skill, and a fill-in template for a concrete deliverable.
A missed decision moves to a different source challenge after coaching. The
separate transfer assessment uses the original question set to preserve scoring.
The generated text stays in the original diagnostic language when changing the UI language.

The screen explains the data transfer before submission. Common email,
URL and phone patterns are masked, but this is not comprehensive anonymisation.
Avoid personal data. Only the AI option sends the goal through the server to the
model. When generation fails, the learner sees a checked reason category and
can continue immediately with source exercises matched to baseline answers.
The optional goal for this path, generated exercises and the learner's draft
remain in tab storage. The local path never claims new model-generated material.
End the session between participants. Analytics use canonical skill titles
and scores, never raw interview text or personalized examples.

For a smoke test use the same source, pace and diagnostic choices twice.
Try a student with a design portfolio, then someone changing into sales.
Compare the concrete examples, tasks and action plan. Confirm a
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

### Graduation project initiative

Open `?initiative=capstone` for bilingual practice. The adaptive engine prioritizes gaps
across user need, feasibility, prototype scope and evaluation. Practice scores and
the 48-hour project brief stay in the learner's tab unless the learner downloads the brief.
AI personalization is opt-in.

In Team portal → Design a lesson → Review graduation project draft, the team can
edit four scoring criteria and two matched tasks. Review these with the contributor
before confirming permission. Loading the draft uses no model call and records no
interview or approval. Once published, the matching language of the open-response
challenge is available inside the same initiative and through its own lesson link.
