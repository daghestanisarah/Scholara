import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { CONVERSATION_TITLE_MAX } from '@/services/conversationService'
import type { Conversation } from '@/types'

interface RenameConversationModalProps {
  /** Open while set. */
  conversation: Conversation | undefined
  onClose: () => void
  /** Saves the title; a thrown error is shown in the dialog. */
  onSubmit: (title: string) => Promise<void>
}

/** Gives a conversation a title. Mount with a new `key` each time it opens so it starts from the current title. */
export function RenameConversationModal({ conversation, onClose, onSubmit }: RenameConversationModalProps) {
  const [title, setTitle] = useState(conversation?.title ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const formId = 'rename-conversation-form'

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const clean = title.trim()
    if (!clean) {
      setError('Enter a title.')
      return
    }
    setSaving(true)
    try {
      await onSubmit(clean)
    } catch {
      setError('The title could not be saved. Please try again.')
      setSaving(false)
    }
  }

  return (
    <Modal
      open={conversation !== undefined}
      onClose={onClose}
      title="Rename conversation"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={saving}>
            Save title
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate>
        <Input
          label="Title"
          value={title}
          maxLength={CONVERSATION_TITLE_MAX}
          onChange={(event) => {
            setTitle(event.target.value)
            if (error) setError(null)
          }}
          error={error ?? undefined}
          hint={`Up to ${CONVERSATION_TITLE_MAX} characters.`}
          data-autofocus
        />
      </form>
    </Modal>
  )
}
