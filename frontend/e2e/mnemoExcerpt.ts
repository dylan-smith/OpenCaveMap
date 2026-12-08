import { fileURLToPath } from 'node:url'

// A Mnemo file of four recordings cut from a real one, which the backend's tests read too. Three have shots, so the
// import screen lists three.
export const mnemoExcerptPath = fileURLToPath(
  new URL(
    '../../backend/OpenCaveMap.Api.Tests/MnemoExcerpt.dmp',
    import.meta.url,
  ),
)
