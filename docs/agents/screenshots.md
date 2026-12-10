# Screenshots

A pull request that changes the UI shows the change in screenshots in its description. This doc says how to take a
screenshot of a screen of the running app, and how to put it in the description with the `gh` CLI alone.

## Taking a screenshot

Run the app as E2E does, with test sign-in and an in-memory database, and take the screenshot with Playwright's
`screenshot` command. No spec is needed. The ports below are for ticket 67; in a worktree use 20000 and 30000 plus
the ticket's number, as `docs/agents/parallel-work.md` says.

1. **Start the API**, from the repo root, in the background:

   ```bash
   ASPNETCORE_URLS=http://localhost:20067 ASPNETCORE_ENVIRONMENT=Development \
     Cors__AllowedOrigins__0=http://localhost:30067 UseInMemoryDatabase=true Authentication__AllowTestSignIn=true \
     dotnet run --project backend/OpenCaveMap.Api --no-launch-profile
   ```

2. **Start the frontend**, from `frontend/`, in the background. The dev server turns test sign-in on:

   ```bash
   VITE_API_BASE_URL=http://localhost:20067 npm run dev -- --port 30067 --strictPort
   ```

3. **Sign in.** Write a storage state file, outside the repo, that holds a test user's session for the frontend's
   address. A new user is given the sample project, so most screens have data already. Add more through the API,
   with the header `Authorization: Bearer test:Screenshots`.

   ```json
   {
     "cookies": [],
     "origins": [
       {
         "origin": "http://localhost:30067",
         "localStorage": [
           {
             "name": "opencavemap.session",
             "value": "{\"token\":\"test:Screenshots\",\"name\":\"Screenshots\",\"provider\":\"test\"}"
           }
         ]
       }
     ]
   }
   ```

4. **Take it**, from `frontend/`. Get the ids in the page's address from the API, never assume them:
   `curl -H "Authorization: Bearer test:Screenshots" http://localhost:20067/api/projects`. Wait for text the screen
   shows once its data has loaded:

   ```bash
   npx playwright screenshot --load-storage signed-in.json --viewport-size "1280, 800" \
     --wait-for-selector "text=Downstream to the sump" http://localhost:30067/projects/<id> project-page.png
   ```

   Add `--full-page` for the whole page. Keep the image outside the repo, and look at it before uploading it.

5. **Stop both servers**, and check nothing still listens on the two ports.

A screen that needs clicks or typing first is beyond this command. Take it from a short Playwright script outside the
repo, with the same storage state, rather than a spec in `frontend/e2e/`.

## Putting it in the description

GitHub's own attachment upload has no API, so the images go on the repository's `screenshots` branch instead, one
folder for each pull request. `main` never has them, and no workflow runs for that branch. The repo is public, so
anyone who can read the pull request sees the images.

1. **Upload**, from the repo root, after the pull request is open:

   ```bash
   bash .github/scripts/upload-screenshot.sh <pr-number> project-page.png [more.png...]
   ```

   It commits the images through `gh api` and prints a Markdown image line for each, linked to that commit. A file
   name may hold only letters, digits, `.`, `_` and `-`, and no two images may share one.
2. **Add the lines** to the description's screenshots section. Edit the body in a file, then
   `gh pr edit <pr-number> --body-file <file>`.
3. **Check** that the body has them: `gh pr view <pr-number> --json body`.

To replace an image, upload it again under the same name and use the new line: each line names its own commit.
