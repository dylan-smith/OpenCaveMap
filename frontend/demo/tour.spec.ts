import { expect, test, type Page } from '@playwright/test'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { importFromMnemo } from '../e2e/mnemoExcerpt'
import { Director } from './director'
import { encode } from './encode'
import { mnemoSurvey } from './mnemoSurvey'
import { narrated } from './narration'

// The demo video's storyboard: what the video shows, in order, and what its captions say. Each scene is a function,
// and the test at the end plays them. How to change it and record it again is in .claude/skills/demo-video/SKILL.md.

const outDir = fileURLToPath(new URL('./out', import.meta.url))

// The cave the tour's own project is for, and the segment typed into it as if from a slate: each shot's distance and
// azimuth, and the depth of the station it ends at.
const cave = 'Cenote Azul'
const firstDepth = '3'
const slate = [
  { distance: '12.5', azimuth: '40', depth: '6.5' },
  { distance: '9', azimuth: '75', depth: '9' },
  { distance: '14', azimuth: '110', depth: '12.5' },
  { distance: '8.5', azimuth: '85', depth: '14' },
]

const segmentList = (page: Page) =>
  page.getByRole('list', { name: 'Segments' }).getByRole('listitem')

const segmentMap = (page: Page) =>
  page.getByRole('img', { name: /^Segment map of segment/ })

async function createProject(d: Director) {
  const { page } = d
  await d.caption(
    'Each cave you survey is a project. A new account starts with a sample one.',
  )
  await d.hover(page.getByRole('link', { name: 'Sample: Crystal Cave' }))
  await d.caption('Start a project for your own cave.')
  await d.type(page.getByLabel('Project name'), cave)
  await d.click(page.getByRole('button', { name: 'Create project' }))
  await d.click(page.getByRole('link', { name: cave, exact: true }))
  await expect(page.getByText('No segments yet.')).toBeVisible()
}

async function typeSegmentFromSlate(d: Director) {
  const { page } = d
  await d.caption(
    'A segment is a run of stations joined by shots, surveyed in one go.',
  )
  await d.click(page.getByRole('link', { name: 'Add segment' }))
  await d.fill(page.getByLabel('Survey date'), '2026-12-12')
  await d.type(page.getByLabel('Name', { exact: true }), 'Main line downstream')

  await d.caption(
    'Type it in straight from your slate: a depth at each station, a distance and an azimuth for each shot.',
  )
  await d.click(page.getByLabel('Station 1.0 depth (m)'))
  await d.rest()
  await d.keys(firstDepth)
  for (const [index, shot] of slate.entries()) {
    if (index === 1) {
      await d.caption(
        'Enter moves to the next reading, and the segment map draws itself as you go.',
      )
    }
    await d.press('Enter')
    await d.keys(shot.distance)
    await d.press('Enter')
    await d.keys(shot.azimuth)
    await d.press('Enter')
    await d.keys(shot.depth)
  }
  await d.pause(1200)
  await d.click(page.getByRole('button', { name: 'Save segment' }))
  await expect(segmentList(page)).toHaveCount(1)
  await d.caption('Saved, with its length worked out for you.')
  await d.hover(segmentList(page).first())
}

async function importFromSurveyDevice(d: Director) {
  const { page } = d
  await d.caption(
    'Surveyed with a Mnemo? Import its recordings and skip the typing.',
  )
  await d.hover(page.getByRole('button', { name: 'Import from Mnemo' }), 400)
  await importFromMnemo(page, mnemoSurvey())
  await expect(page.getByRole('button', { name: 'Select all' })).toBeVisible()
  await d.pause(1200)
  await d.click(page.getByRole('button', { name: 'Select all' }))
  await d.caption('Each recording becomes a segment.')
  await d.click(page.getByRole('button', { name: 'Import' }).last())
  await expect(segmentList(page)).toHaveCount(4)
  await d.hover(segmentList(page).first(), 1500)
}

async function openSampleSegment(d: Director) {
  const { page } = d
  await d.caption('')
  await d.click(page.getByRole('link', { name: 'Back to projects' }))
  await d.click(page.getByRole('link', { name: 'Sample: Crystal Cave' }))
  await d.caption('A saved segment opens on its segment map.')
  await d.click(
    segmentList(page)
      .filter({ hasText: 'Main line upstream' })
      .getByRole('link'),
  )
  await expect(segmentMap(page)).toBeVisible()
  await d.pause(800)

  await d.caption('Point at a station or a shot to find its readings.', 'top')
  const stations = segmentMap(page).getByTestId('segment-map-station')
  for (const index of [2, 3, 4]) {
    await d.hover(stations.nth(index), 700)
  }
}

async function markTheLine(d: Director) {
  const { page } = d
  const map = segmentMap(page)

  await d.caption(
    'Record what is on the line: arrows, cookies and REMs, each with a color and a note.',
    'top',
  )
  await d.click(map.getByTestId('segment-map-shot').nth(1))
  await d.click(page.getByRole('menuitem', { name: 'Add arrow here' }))
  const arrow = page.getByRole('dialog', { name: /^Arrow on Shot/ })
  await d.click(arrow.getByRole('combobox', { name: 'Color' }))
  await d.click(page.getByRole('option', { name: 'Blue' }))
  await d.type(arrow.getByLabel('Note'), 'Exit 200 m')
  await d.pause(600)
  await d.press('Escape')

  await d.caption('Mark a station as open water, an end of line or a T.', 'top')
  // By test id: the page is hidden from assistive technology while a menu or a panel is open, and for a moment after.
  await d.click(page.getByTestId('segment-map-station').last())
  await d.click(page.getByRole('menuitem', { name: 'Mark as end of line' }))

  await d.caption(
    'Saw a line you did not survey? Place it by eye, so it is not forgotten.',
    'top',
  )
  await d.click(page.getByRole('button', { name: 'Add unsurveyed line' }))
  const shot = await d.centre(page.getByTestId('segment-map-shot').nth(3))
  const start = { x: shot.x - 10, y: shot.y - 45 }
  await d.clickAt(start)
  await d.clickAt({ x: start.x + 45, y: start.y - 70 })
  await d.rest()
  await d.pause(1500)

  await d.caption('')
  await d.click(page.getByRole('button', { name: 'Save segment' }))
  await expect(segmentList(page)).toHaveCount(3)
}

async function switchUnitSystem(d: Director) {
  const { page } = d
  await d.caption('Dive in feet? Switch a project between metric and imperial.')
  await d.click(page.getByRole('button', { name: 'Imperial' }))
  await d.pause(1500)
}

// The sample project's jump is left unconnected for this: its first station meets the main line's "jump left".
async function connectOnProjectMap(d: Director) {
  const { page } = d
  await d.caption('')
  await d.click(page.getByRole('link', { name: 'Map', exact: true }))
  const map = page.getByRole('img', { name: 'Project map' })
  const connected = map.getByTestId('project-map-spot-label')
  await expect(connected).toHaveText(['1.0 / 3.0'])
  await d.caption(
    'The project map draws every segment of the cave together, each placed where it meets the others.',
  )
  await d.hover(page.getByRole('button', { name: 'Station 1.0 / 3.0' }), 1500)

  await d.caption(
    'A segment sits apart until you connect it: pick its station, then the station it meets.',
  )
  await d.click(page.getByRole('button', { name: 'Station 2.0', exact: true }))
  await d.click(page.getByRole('menuitem', { name: 'Connect to…' }))
  await expect(page.getByRole('status')).toBeVisible()
  await d.pause(800)
  await d.click(page.getByRole('button', { name: 'Station 1.5', exact: true }))
  await expect(connected).toHaveCount(2)
  await d.pause(600)
  // The station pressed first keeps its place, which can put the rest past the window's edge.
  await d.click(page.getByRole('button', { name: 'Fit to view' }))
  await d.rest()
  await d.caption('Now the jump lies where it belongs in the cave.')
  await d.pause(2000)
}

test('records the demo video', async ({ browser }, testInfo) => {
  const d = await Director.start(
    browser,
    'Alex Rivera',
    testInfo.outputPath('recording'),
    join(outDir, 'narration'),
  )

  try {
    await d.card('Survey data for underwater caves')
    await d.hideCard()
    await createProject(d)
    await typeSegmentFromSlate(d)
    await importFromSurveyDevice(d)
    await openSampleSegment(d)
    await markTheLine(d)
    await switchUnitSystem(d)
    await connectOnProjectMap(d)
    await d.card('Try it out at OpenCaveMap.com')
    await d.pause(1200)
  } catch (error) {
    // What the screen showed when a step found nothing to act on.
    await d.page.screenshot({ path: join(outDir, 'failed.png') })
    throw error
  }

  const made = encode(await d.finish(), outDir)
  console.log(`Demo video: ${made.video}`)
  console.log(
    narrated
      ? 'Narrated by Azure text to speech.'
      : 'Silent: AZURE_SPEECH_KEY and AZURE_SPEECH_REGION are not set.',
  )
  console.log(`Stills: ${made.frames ?? 'none: ffmpeg is not installed'}`)
})
