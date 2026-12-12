import { useEffect, useId, useRef, useState, type DragEvent, type FormEvent } from 'react'
import { FileText, FileUp, Info, Sparkles, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Textarea'
import { CALENDAR_FILE_ACCEPT, CALENDAR_FILES_TEXT, CALENDAR_MAX_MB, checkCalendarFile } from '@/lib/calendarFiles'
import { cn } from '@/lib/cn'
import { formatBytes } from '@/lib/materialFiles'

export type ImportSource = { kind: 'file'; file: File } | { kind: 'text'; text: string }

interface ImportChooserProps {
  /** What the student chose before (kept after Cancel or an error). */
  initial: ImportSource | null
  /** The extraction's error, if the last try failed. */
  error: string | null
  onChange: (source: ImportSource | null) => void
  onSubmit: (source: ImportSource) => void
}

export const PASTE_MAX_LENGTH = 20_000

/** Step 1 of the import: choose or drop a file, or paste the calendar's text. */
export function ImportChooser({ initial, error, onChange, onSubmit }: ImportChooserProps) {
  const inputId = useId()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [mode, setMode] = useState<'file' | 'text'>(initial?.kind ?? 'file')
  const [file, setFile] = useState<File | null>(initial?.kind === 'file' ? initial.file : null)
  const [text, setText] = useState(initial?.kind === 'text' ? initial.text : '')
  const [dragOver, setDragOver] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  const message = problem ?? error

  // Switching between file and text moves focus to the new field (not on the first render)
  const switched = useRef(false)
  const textRef = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (!switched.current) return
    if (mode === 'text') textRef.current?.focus()
    else fileInputRef.current?.focus()
  }, [mode])

  const pickFile = (next: File | null) => {
    const check = next && checkCalendarFile(next)
    setProblem(check)
    setFile(check ? null : next)
    onChange(next && !check ? { kind: 'file', file: next } : null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault()
    setDragOver(false)
    if (event.dataTransfer.files.length > 1) {
      setProblem('Drop one file at a time.')
      return
    }
    if (event.dataTransfer.files[0]) pickFile(event.dataTransfer.files[0])
  }

  const switchMode = (next: 'file' | 'text') => {
    switched.current = true
    setMode(next)
    setProblem(null)
    onChange(next === 'file' ? (file ? { kind: 'file', file } : null) : text.trim() ? { kind: 'text', text } : null)
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (mode === 'file') {
      if (!file) return setProblem('Choose your academic calendar first.')
      onSubmit({ kind: 'file', file })
    } else {
      if (!text.trim()) return setProblem('Paste the text of your academic calendar first.')
      onSubmit({ kind: 'text', text })
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-5">
      {mode === 'file' ? (
        <div className="space-y-2">
          {file ? (
            <div className="flex items-center gap-3 rounded-control border border-line bg-canvas p-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-control bg-surface text-ink-muted">
                <FileText aria-hidden="true" className="size-4.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-ink">{file.name}</span>
                <span className="block text-xs text-ink-muted tabular-nums">{formatBytes(file.size)}</span>
              </span>
              <Button variant="ghost" size="sm" icon={X} aria-label={`Remove ${file.name}`} onClick={() => pickFile(null)} />
            </div>
          ) : (
            <label
              htmlFor={inputId}
              onDragOver={(event) => {
                event.preventDefault()
                setDragOver(true)
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              className={cn(
                'flex cursor-pointer flex-col items-center gap-2 rounded-control border border-dashed px-4 py-10 text-center transition-colors',
                'focus-within:border-primary-500 focus-within:ring-3 focus-within:ring-primary-100',
                dragOver ? 'border-primary-500 bg-primary-50' : message ? 'border-danger' : 'border-line-strong hover:bg-canvas',
              )}
            >
              <span className="flex size-10 items-center justify-center rounded-control bg-primary-50 text-primary-600">
                <FileUp aria-hidden="true" className="size-5" />
              </span>
              <span className="text-sm font-medium text-ink">
                <span className="text-primary-600">Choose your academic calendar</span> or drag it here
              </span>
              <span className="text-xs text-ink-muted">
                {CALENDAR_FILES_TEXT}, up to {CALENDAR_MAX_MB} MB
              </span>
            </label>
          )}
          {/* Kept in the DOM (visually hidden) so the label above opens it and keyboard users can focus it */}
          <input
            ref={fileInputRef}
            id={inputId}
            type="file"
            accept={CALENDAR_FILE_ACCEPT}
            aria-label="Academic calendar file"
            aria-invalid={message ? true : undefined}
            aria-describedby={message ? `${inputId}-message` : undefined}
            onChange={(event) => pickFile(event.target.files?.[0] ?? null)}
            className="sr-only"
          />
        </div>
      ) : (
        <Textarea
          id={inputId}
          label="Calendar text"
          rows={10}
          value={text}
          maxLength={PASTE_MAX_LENGTH}
          placeholder={'Classes start: 28 September 2026\nMidterm exams: November\nWinter break: 28 Dec – 3 Jan'}
          hint="Copy the dates from your university’s website or PDF. One date per line works best."
          ref={textRef}
          onChange={(event) => {
            setText(event.target.value)
            setProblem(null)
            onChange(event.target.value.trim() ? { kind: 'text', text: event.target.value } : null)
          }}
        />
      )}

      {message && (
        <p id={`${inputId}-message`} role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
          {message}
        </p>
      )}

      <p className="flex gap-1.5 text-xs text-ink-muted">
        <Info aria-hidden="true" className="mt-px size-3.5 shrink-0" />
        Nothing is saved until you’ve checked the dates. Calendar files (.ics) and pasted text are read in your browser; other
        files use a sample calendar in this demo.
      </p>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
        <Button variant="ghost" onClick={() => switchMode(mode === 'file' ? 'text' : 'file')}>
          {mode === 'file' ? 'Paste text instead' : 'Upload a file instead'}
        </Button>
        <Button type="submit" icon={Sparkles}>
          Find important dates
        </Button>
      </div>
    </form>
  )
}
