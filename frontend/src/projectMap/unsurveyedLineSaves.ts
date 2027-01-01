import {
  createUnsurveyedLine,
  deleteUnsurveyedLine,
  replaceUnsurveyedLine,
  unsurveyedLineFailedMessage,
} from './api'
import { itemSaves } from './itemSaves'
import type { ItemSaves } from './itemSaves'

// Saves the changes to a project's unsurveyed lines, one at a time for each (see itemSaves).
export function unsurveyedLineSaves(projectId: number) {
  return itemSaves({
    list: 'unsurveyedLines',
    create: (line) => createUnsurveyedLine(projectId, line),
    replace: (line) => replaceUnsurveyedLine(projectId, line),
    remove: (id) => deleteUnsurveyedLine(projectId, id),
    name: 'UnsurveyedLine',
    failedMessage: unsurveyedLineFailedMessage,
  })
}

export type UnsurveyedLineSaves = ItemSaves<'unsurveyedLines'>
