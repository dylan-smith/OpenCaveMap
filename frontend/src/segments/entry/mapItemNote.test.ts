import { expect, it } from 'vitest'
import contract from '../../../../backend/OpenCaveMap.Api.Tests/openapi.snapshot.json'
import { mapItemNoteMaxLength } from './mapItemNote'

it.each([
  'LineMarkerRequest',
  'ShotLineMarkerRequest',
  'ShotUnsurveyedLineRequest',
  'UnsurveyedLineRequest',
] as const)('is the longest note the API takes in a %s', (request) => {
  const { note } = contract.components.schemas[request].properties
  expect(mapItemNoteMaxLength).toBe(note.maxLength)
})
