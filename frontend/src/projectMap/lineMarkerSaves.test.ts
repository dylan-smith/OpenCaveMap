import { afterEach, describe, expect, it, vi } from 'vitest'
import { jsonResponse, mockFetch } from '../test/mockFetch'
import { projectMap } from './fixtures'
import { newItemId } from './itemId'
import { lineMarkerSaves } from './lineMarkerSaves'
import type { ItemChanges, ShotItem } from './shotItems'

const red: ShotItem<'lineMarkers'> = {
  id: 301,
  shotId: 1001,
  position: 0.5,
  type: 'cookie',
  direction: null,
  color: 'red',
  note: null,
}

afterEach(() => vi.restoreAllMocks())

// The API, which answers each request in turn as answer is called, whatever it is. sent is each request, with the
// path's end and the values of the line marker that tests change.
function heldApi() {
  const answers: ((response: Response) => void)[] = []
  const sent: string[] = []
  mockFetch((url, init) => {
    const { color, note } = JSON.parse((init?.body as string) ?? '{}') as {
      color?: string
      note?: string | null
    }
    sent.push(
      [init?.method, url.split('/').pop(), color, note]
        .filter((part) => part !== undefined && part !== null)
        .join(' '),
    )
    return new Promise((resolve) => answers.push(resolve))
  })
  return {
    sent,
    answer: async (response: Response) => {
      await vi.waitFor(() => expect(answers).not.toHaveLength(0))
      answers.shift()?.(response)
    },
  }
}

// The project's saves, each change to a line marker on segment 1's second shot sent as it is made.
function sentSaves() {
  const map = projectMap()
  const [segment] = map.groups[0].segments
  const saves = lineMarkerSaves(7)
  const at = (item: ShotItem<'lineMarkers'>) => ({ item, shot: 1 })
  return {
    added: (item: ShotItem<'lineMarkers'>) =>
      saves.addition(segment, at(item)).send(map),
    changed: (
      item: ShotItem<'lineMarkers'>,
      changes: ItemChanges<'lineMarkers'>,
    ) => saves.change(segment, at(item), changes).send(map),
    removed: (item: ShotItem<'lineMarkers'>) =>
      saves.removal(segment, at(item)).send(map),
  }
}

const saved = () => new Response(null, { status: 204 })
const failed = () => new Response(null, { status: 500 })

describe('lineMarkerSaves', () => {
  it('sends the changes to one line marker one after the other, each made to what the last stored', async () => {
    const { sent, answer } = heldApi()
    const saves = sentSaves()

    const first = saves.changed(red, { color: 'blue' })
    const second = saves.changed({ ...red, color: 'blue' }, { note: 'Exit' })
    await answer(saved())
    await first
    expect(sent[0]).toBe('PUT 301 blue')
    await answer(saved())
    await second

    expect(sent).toEqual(['PUT 301 blue', 'PUT 301 blue Exit'])
  })

  it('makes the next change without one that failed', async () => {
    const { sent, answer } = heldApi()
    const saves = sentSaves()

    const first = saves.changed(red, { color: 'blue' })
    const second = saves.changed({ ...red, color: 'blue' }, { note: 'Exit' })
    await answer(failed())
    await expect(first).rejects.toThrow('Unable to save the line marker.')
    await answer(saved())
    await second

    expect(sent).toEqual(['PUT 301 blue', 'PUT 301 red Exit'])
  })

  it('holds the changes to a new line marker until the API has given it its id', async () => {
    const { sent, answer } = heldApi()
    const saves = sentSaves()
    const added = { ...red, id: newItemId() }

    const adding = saves.added(added)
    const changing = saves.changed(added, { color: 'blue' })
    expect(sent).toEqual(['POST line-markers red'])
    await answer(jsonResponse({ ...red, id: 302, shotId: undefined }, 201))
    await adding
    const removing = saves.removed({ ...added, color: 'blue' })
    await answer(saved())
    await changing
    await answer(saved())
    await removing

    expect(sent).toEqual([
      'POST line-markers red',
      'PUT 302 blue',
      'DELETE 302',
    ])
  })

  it('sends no change to a new line marker that was never stored', async () => {
    const { sent, answer } = heldApi()
    const saves = sentSaves()
    const added = { ...red, id: newItemId() }

    const adding = saves.added(added)
    const changing = saves.changed(added, { color: 'blue' })
    await answer(failed())

    await expect(adding).rejects.toThrow('Unable to save the line marker.')
    await expect(changing).rejects.toThrow('Unable to save the line marker.')
    expect(sent).toEqual(['POST line-markers red'])
  })
})
