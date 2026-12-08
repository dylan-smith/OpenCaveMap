import type { RecordingSummary } from './api'

// The excerpt's recordings, as the API lists them for a metric project. B01's clock was unset.
export const recordings: RecordingSummary[] = [
  {
    position: 0,
    name: 'B01',
    date: null,
    shotCount: 1,
    totalLength: 2.98,
    maxDepth: 0.02,
    unitSystem: 'metric',
    alreadyImported: false,
  },
  {
    position: 1,
    name: 'B03',
    date: '2026-03-06',
    shotCount: 2,
    totalLength: 15.84,
    maxDepth: 6.99,
    unitSystem: 'metric',
    alreadyImported: false,
  },
  {
    position: 2,
    name: 'B52',
    date: '2026-11-09',
    shotCount: 1,
    totalLength: 2.29,
    maxDepth: 0,
    unitSystem: 'metric',
    alreadyImported: false,
  },
]
