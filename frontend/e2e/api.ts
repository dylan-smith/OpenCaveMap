import type { APIRequestContext } from '@playwright/test'
import type { Project, ProjectRequest } from '../src/projects/api'
import type { Segment, SegmentRequest } from '../src/segments/api'
import { expect } from './fixtures'
import { projectsApiUrl } from './urls'

// The data a spec makes through the API before it opens a page. The bodies are the frontend's own request types, so
// the typecheck fails on a body that lacks a field the API has come to require.

// The frontend's segment request, but with the name, the notes, the row ids and the shots' line markers optional,
// since the API lets a body leave them out, and the stations' open water, which postSegment sends as false when it's
// left out. Every other field stays required.
type Row<T extends { id: unknown; note: unknown }> = Omit<T, 'id' | 'note'> &
  Partial<Pick<T, 'id' | 'note'>>

type SegmentBody = Omit<
  SegmentRequest,
  'name' | 'note' | 'stations' | 'shots'
> &
  Partial<Pick<SegmentRequest, 'name' | 'note'>> & {
    stations: (Omit<Row<SegmentRequest['stations'][number]>, 'openWater'> &
      Partial<Pick<SegmentRequest['stations'][number], 'openWater'>>)[]
    shots: (Omit<Row<SegmentRequest['shots'][number]>, 'lineMarkers'> &
      Partial<Pick<SegmentRequest['shots'][number], 'lineMarkers'>>)[]
  }

export async function postProject(
  request: APIRequestContext,
  body: ProjectRequest,
) {
  const response = await request.post(projectsApiUrl, { data: body })
  expect(response.ok()).toBe(true)
  return (await response.json()) as Project
}

export async function postSegment(
  request: APIRequestContext,
  projectId: number,
  body: SegmentBody,
) {
  const response = await request.post(
    `${projectsApiUrl}/${projectId}/segments`,
    {
      data: {
        ...body,
        stations: body.stations.map((station) => ({
          openWater: false,
          ...station,
        })),
      },
    },
  )
  expect(response.ok()).toBe(true)
  return (await response.json()) as Segment & { id: number }
}
