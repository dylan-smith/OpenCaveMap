import Button from '@mui/material/Button'
import type { ButtonProps } from '@mui/material/Button'
import { useRef } from 'react'
import type { ReactNode } from 'react'
import { useMnemoFilePicker } from './mnemoFile'

// A button that opens the browser's file picker for a Mnemo file, and then the project's import screen with the file.
// replace is for the import screen itself, which swaps its file for the new one.
function MnemoFileButton({
  projectId,
  replace = false,
  variant,
  disabled,
  children,
}: {
  projectId: number
  replace?: boolean
  variant?: ButtonProps['variant']
  disabled?: boolean
  children: ReactNode
}) {
  const pick = useMnemoFilePicker(projectId, replace)
  const fileInput = useRef<HTMLInputElement>(null)

  return (
    <>
      {/* The browser's own file input can't be styled, so the button opens it. */}
      <input
        ref={fileInput}
        type="file"
        accept=".dmp"
        aria-label="Choose a Mnemo file"
        hidden
        onChange={(event) => {
          pick(event.target.files?.[0])
          // So picking the same file again reads it again.
          event.target.value = ''
        }}
      />
      <Button
        variant={variant}
        disabled={disabled}
        onClick={() => fileInput.current?.click()}
      >
        {children}
      </Button>
    </>
  )
}

export default MnemoFileButton
