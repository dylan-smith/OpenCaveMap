---
name: demo-video
description: Records a demo video of OpenCaveMap as it is today, a captioned tour of the running app saved as an MP4. Brings the tour's storyboard up to date with what the app can now do, records it, reviews the result frame by frame and fixes it until it is good. Use when the user asks for a demo video, to regenerate or update the demo, to show a new feature in the demo, or types /demo-video.
argument-hint: "[what to focus on, who it is for, or how long]"
---

# Demo video

The demo video is a tour of the real app, recorded by Playwright from a storyboard in the repo. Making a new one means
bringing the storyboard up to date with the app, recording it, and looking at what was recorded until it is good. The
user's arguments, if any, say what to focus on, who the video is for, or how long it should be. With none, make the
general tour: the whole app, for a cave surveyor who has never seen it, in 1.5 to 3 minutes.

## What is where

All of it is in `frontend/`:

| File                        | What it is                                                                          |
| --------------------------- | ----------------------------------------------------------------------------------- |
| `demo/tour.spec.ts`         | The storyboard: one function for each scene, played in order by the test at the end |
| `demo/director.ts`          | How the tour uses the app at a watchable pace: `click`, `type`, `caption`, `card`…  |
| `demo/overlay.ts`           | What is drawn over the app: the pointer, the press ring, the caption and the card   |
| `demo/mnemoSurvey.ts`       | The Mnemo file the tour imports, made to look like a day's survey                   |
| `demo/narration.ts`         | The voice: each caption read aloud by Azure text to speech, and how words are said  |
| `demo/encode.ts`            | Turns the recording into the MP4, with the narration over it, and the stills        |
| `playwright.demo.config.ts` | Runs the tour on the E2E run's two servers                                          |
| `demo/out/`                 | The result, ignored by git: `opencavemap-demo.mp4` and `frames/`                    |

The tour runs against the app as E2E does: an in-memory database, test sign-in, and a new user, who is given the
sample project. Nothing it does reaches a real database.

## 1. Find what the app can do now

The storyboard shows the app as it was when it was last recorded. Find what has changed since:

1. `git log -1 --format=%H -- frontend/demo/tour.spec.ts` is the commit that last changed the storyboard.
2. `git log --oneline <that commit>..HEAD -- frontend/src backend/OpenCaveMap.Api GLOSSARY.md` lists what the app has
   gained since. Read the pull requests or diffs of anything a user would see.
3. Read `frontend/demo/tour.spec.ts`, to know what the video shows today, `GLOSSARY.md`, for the words to use, and
   `frontend/src/routes.tsx`, for the screens there are.

Sort what you found into: new things worth a scene, scenes that now show the app wrongly (a label, a flow or a screen
changed), and scenes whose feature is gone.

## 2. Decide the storyboard

Write the scene list before any code, and put it in your reply to the user when you report. A good tour:

- **Tells one surveyor's story, in the order they would work.** A diver comes back with a slate or a survey device,
  gets the data in, looks at it, adds to it. Don't walk the menus.
- **Shows each capability once, by doing it.** One arrow stands for arrows, cookies and REMs: say the rest in the
  caption. Type a few stations, never twenty.
- **Gives a new headline feature room, and pays for it.** When the tour passes 3 minutes, shorten or cut the scene that
  shows the least, never speed everything up.
- **Leaves out what no one came to see**: sign-in, validation messages, deleting, renaming, empty states, error pages,
  and anything half built.
- **Uses data that looks like a real cave**: plausible depths, distances and azimuths, a real-sounding cave name, a
  recent survey date. The sample project is made for this, so use it for the scenes that need a full segment.

Captions carry the story, and the narration reads each one aloud as it appears, so a caption is written to be heard
as well as read:

- One idea each, in a sentence a diver would say, at most about 110 characters.
- Say what it does for the surveyor ("Import its recordings and skip the typing"), not what is being clicked.
- Use the glossary's terms exactly: segment, station, shot, azimuth, segment map, unsurveyed line. Never a term it
  lists under _Avoid_.
- No abbreviation or symbol the voice would stumble on. When it says a word wrongly, add the word and how to say it
  to `pronunciations` in `demo/narration.ts`, and leave the caption as it should read.
- The title and closing cards show the app's logo, as its signed-out home page does, over one line: `d.card(line)`.
- The first caption after the title says what the app is for a newcomer, and the closing card's line tells the viewer
  to try it out at OpenCaveMap.com.

## 3. Change the tour

Edit `frontend/demo/tour.spec.ts`. Each scene is an `async function` taking the `Director`, named for what the
surveyor does, and the test at the end calls them in order.

- **Act only through the director** (`d.click`, `d.type`, `d.fill`, `d.keys`, `d.press`, `d.hover`, `d.drag`,
  `d.clickAt`). The page's own `click` and `fill` act at once and leave the pointer where it was, which a viewer can't
  follow. Add a method to `director.ts` when the app gains a kind of interaction it lacks.
- **Find elements as the E2E specs do**, by role and label. `frontend/e2e/` has a spec for nearly every feature, with
  locators that are known to work: read the one for the feature you are adding. While a menu or a panel is open the
  rest of the page is hidden from assistive technology, so find things outside it by test id.
- **Wait with `expect` after a step that loads or saves** (`await expect(segmentList(page)).toHaveCount(1)`), so the
  next step can't run early. The director waits for an element to stop moving, but not for data.
- **Move between screens by clicking**, as a person does. `page.goto` after the start drops the caption and jumps.
- **A caption covers the bottom of the window.** Pass `'top'` (`d.caption(text, 'top')`) for a scene that happens
  there, as map mode's do. A caption stays up long enough to read by itself: the next one waits for it.
- **`d.rest()` moves the pointer aside** before typing with the keyboard, so it doesn't sit on the text.
- **`d.fill` is for a field that can't be typed a key at a time**, such as a date. Everything else is typed.
- **Data too slow to make on camera goes in through the API** before the title card is hidden, with the helpers in
  `frontend/e2e/api.ts` and a request context that sends `Authorization: Bearer test:<the tour's user>`.
- **An imported file should look like a real survey**: ten to fifteen shots in each recording. Change
  `demo/mnemoSurvey.ts` for different recordings, never the backend tests' excerpt, which has a shot or two in each.
- `d.pause` holds on a result worth a look. Give the outcome of every scene at least a second on screen.

Keep `director.ts`, `overlay.ts` and `encode.ts` for how the video is made, and the storyboard for what it shows.

## 4. Record it

From `frontend/`, with the dependencies installed (`npm ci`, and `dotnet build` at the root) and Playwright's Chromium
(`npx playwright install chromium`, once for the machine). In a worktree, give the run its own ports, as
`docs/agents/parallel-work.md` says:

```bash
export AZURE_SPEECH_REGION=westus2
export AZURE_SPEECH_KEY="$(az cognitiveservices account keys list -g OpenCaveMap -n opencavemap-speech --query key1 -o tsv)"
E2E_API_PORT=20901 E2E_WEB_PORT=30901 npm run demo:video > <scratch>/demo-video.log 2>&1
```

The two `AZURE_SPEECH` variables give the video its narration, from the free-tier Speech resource
`opencavemap-speech`. Never print the key or write it to a file. Without them the video is recorded silent, and the
log says so: tell the user, and don't deliver a silent video as the finished one unless they asked for it. Each
line's sound is kept in `demo/out/narration/`, so only changed lines are asked for again. `DEMO_VOICE` chooses
another of Azure's voices.

It builds the frontend, starts both servers, plays the tour and stops them, in two to four minutes. Run it unpiped and
read the end of the log. The last lines name the video and the stills, and say whether it is narrated.

- **A step failed**: the log names the line, and `demo/out/failed.png` shows the screen at that moment. Usually a
  label changed or a step ran before its data arrived. Fix the storyboard, never the app.
- **The API's port is taken**: another run has it. Choose other ports, and don't stop a server you didn't start.
- **No ffmpeg on the PATH**: the result is a `.webm` with no stills. Tell the user, since the stills are how the video
  is reviewed, and install it if they agree (`winget install Gyan.FFmpeg`).

## 5. Review what was recorded

A tour that ran is not yet a good video. `demo/out/frames/` holds a still every two seconds: `sheet-01.jpg` onwards
are contact sheets of nine, in order, and `001.jpg` onwards are the same stills singly. Read every sheet, then the
single stills of anything unclear, and check:

- Every scene shows what its caption says, and the result of each action is on screen, not cut off or scrolled away.
- No caption, menu or panel covers what the scene is about. Move the caption to the other edge if one does.
- What was typed is what was meant: dates, numbers and names read right in the fields.
- No error message, validation text, empty list or loading state is on screen, and no row is highlighted by a pointer
  left on it.
- The title and closing cards are readable, and the video is the length that was asked for
  (`ffprobe -v error -show_entries format=duration -of csv=p=0 demo/out/opencavemap-demo.mp4`).
- The narration is there and no line runs into the next. You can't hear it, so check what can be measured:
  `ffmpeg -i demo/out/opencavemap-demo.mp4 -af silencedetect=noise=-45dB:d=0.4 -f null -` lists the silences, and
  there should be one between every two captions. Ask the user to listen for words said wrongly.
- The app itself looks right. A real bug the tour shows up is worth telling the user about, not working around.

Fix what you find and record again. Expect two or three rounds. Stop when a sheet-by-sheet read finds nothing.

## 6. Finish

1. Run the frontend checks `AGENTS.md` lists that cover the files you changed: `npx tsc -b`,
   `npx eslint . --max-warnings 0`, `npx prettier --check .` and `npx knip`.
2. Give the user the video: its full path, its length, and the scene list with each scene's caption, saying which
   scenes are new or changed since the last video. When a tool for sending a file to the user is available, send the
   MP4 with it. The file is not in git, and it goes when its worktree is removed, so say so.
3. Put the storyboard's changes in a pull request, as `AGENTS.md` says, so the next video starts from this one. The
   video itself is never committed.
