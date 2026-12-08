# AI Explorer (static HTML)

The AI Explorer 2026 course site and its assessments (AS1 to AS4, P1) as a fully static site. There is no server of our own: the pages run in the browser, learners sign in with Google, and submissions are saved to a Google Sheet through a Google Apps Script web app.

- Course site: a Docsify site from `content/`, served at the site root.
- Assessments: `aix-2026-11-as1/` to `aix-2026-11-p1/`, with short links `as1/`, `as2/`, `as3/`, `as4/`, `p1/`.
- All scores for a learner: `score.html`.
- Backend: `apps-script/Code.gs`. It checks the Google ID token, the exam window and the single-submission rule, grades the answers again, and appends one row per submission.
- Screenshots are not uploaded. The browser checks them (OCR) and only the passed check is sent.
- Admins read results in the Google Sheet. There is no admin results page.

All URLs are relative, so the built site works under a sub-path (GitHub Pages) and on any static host.

## Layout

- `content/` Docsify course site.
- `src/` browser code (exam engine, questions, OCR, link rules). `src/config.js` reads `config.js`.
- `pages/` HTML templates for the exam pages, score page and short-link redirects.
- `config.js` the one place for `GOOGLE_CLIENT_ID` and `APPS_SCRIPT_URL`. It is copied unchanged into `dist/`, so it can also be edited on the host.
- `apps-script/` `Code.gs` and `appsscript.json`.
- `scripts/build.mjs` builds `dist/`. `scripts/generate-info.js` is used by the tests to compare the exam table in `Code.gs` with the client exams.
- `test/` vitest tests. `e2e/` Playwright end-to-end run.

## Run locally

```
npm install
npm run build
npm run serve
```

Open http://127.0.0.1:8788/ai-explorer-html/. The server mounts `dist/` under `/ai-explorer-html/` the way GitHub Pages does. Until `APPS_SCRIPT_URL` is set, exams show "Submissions not configured yet" and Check still works.

## Tests

```
npm test
npm run test:e2e
```

`npm test` runs the Apps Script logic in node with stubbed `SpreadsheetApp`, `UrlFetchApp` and `LockService`, plus checks that `Code.gs` agrees with the client link rules, exam windows, weights and admin list.

`npm run test:e2e` builds nothing itself: run `npm run build` first. It drives Chromium (set `PW_CHROMIUM` to a Chromium or headless shell binary if Playwright's own is not installed) against the built site, a stubbed Google sign-in and a local mock of the web app that runs the real `Code.gs`. Set `SCREENSHOT_DIR` to save screenshots.

## Deploy the site to GitHub Pages

1. Create the repository and push `main`.
2. In Settings > Pages, set Source to GitHub Actions.
3. The workflow `.github/workflows/pages.yml` runs the tests, builds `dist/` and deploys it. The site is at `https://<user>.github.io/<repo>/`.

For other static hosting, run `npm run build` and upload the contents of `dist/`.

## Deploy the Apps Script backend

1. Create a Google Sheet for the results. Copy its ID from the URL (`.../spreadsheets/d/<ID>/edit`).
2. Go to https://script.google.com and create a project. Paste `apps-script/Code.gs` into `Code.gs`. In Project Settings, tick "Show appsscript.json" and paste `apps-script/appsscript.json`.
3. In Project Settings > Script properties, add `SHEET_ID` with the sheet ID. If the script is created from the sheet (Extensions > Apps Script), the property is optional.
4. Deploy > New deployment > type Web app. Execute as: Me. Who has access: Anyone. Authorize when asked.
5. Copy the Web app URL (`https://script.google.com/macros/s/<id>/exec`) into `APPS_SCRIPT_URL` in `config.js`, then rebuild and redeploy the site.
6. After changing `Code.gs`, use Deploy > Manage deployments > Edit > New version. The URL stays the same.

The script creates a `Submissions` tab with the columns Time, Email, Quiz, Score, Max, Answers. If you change an exam (questions, weights, dates), change both the client exam and the `EXAMS` table in `Code.gs`; `npm test` fails when they differ.

## Set the Google OAuth origin

In Google Cloud Console, open the OAuth client whose ID is in `config.js` (Credentials > OAuth 2.0 Client IDs) and add the site origin under Authorized JavaScript origins, for example `https://sujalpradhan.github.io` (origin only, no path) and `http://localhost:8788` for local runs. Only the client ID is used; never put a client secret in this repo.

## Notes

- The Google ID token expires after about an hour. Learners who stay on a page longer are asked to sign in again; their answers are kept in the browser.
- Admins can submit more than once and outside the window. Only the admin list in `Code.gs` is trusted.
- Image answers cannot be verified on the server, because screenshots are not sent. The server accepts the marker the browser sends after its own check passes.

## License

MIT, see `LICENSE`.
