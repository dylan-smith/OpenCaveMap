import { useNavigate } from 'react-router'

// The import screen gets the Mnemo file the user picked in its navigation state, and holds it while it is open.

// Opens project's import screen with a picked file. Nothing happens when the picker was cancelled. replace swaps the
// import screen already open for one with the new file, so Back still returns to the project.
export function useMnemoFilePicker(projectId: number, replace = false) {
  const navigate = useNavigate()
  return (file: File | undefined) => {
    if (file !== undefined) {
      void navigate(`/projects/${projectId}/segments/import`, {
        state: { file },
        replace,
      })
    }
  }
}

// The file in the import screen's navigation state, or null when it was opened without one, as from a bookmark. A
// reload keeps the state, so the screen reads the file again.
export function pickedFile(state: unknown): File | null {
  if (typeof state === 'object' && state !== null && 'file' in state) {
    return state.file instanceof File ? state.file : null
  }
  return null
}
