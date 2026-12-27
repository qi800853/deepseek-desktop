import * as React from 'react'

interface FileInputProps {
  accept?: string
  multiple?: boolean
  onFiles: (files: File[]) => void
  ref?: React.Ref<HTMLInputElement>
}

export function FileInput({ accept, multiple = false, onFiles, ref }: FileInputProps) {
  return (
    <input
      ref={ref}
      type="file"
      accept={accept}
      multiple={multiple}
      className="sr-only"
      tabIndex={-1}
      aria-hidden="true"
      onChange={(event) => {
        const files = Array.from(event.target.files ?? [])
        event.target.value = ''
        if (files.length > 0) {
          onFiles(files)
        }
      }}
    />
  )
}
