/**
 * AI Assistant conversations in Supabase (part 6, D-062). A new message moves its conversation's
 * `updated_at` forward (database trigger). A deleted course or material only clears the link.
 */
import { CONVERSATION_TITLE_MAX } from '@/lib/conversations'
import type { ConversationService } from '@/services/conversationService'
import type { Conversation, ID } from '@/types'
import { isUuid, rowsOrThrow, supabase } from './client'
import { chatContextColumns, chatMessageToRow, toChatMessage, toConversation, type ConversationRow, type MessageRow } from './rows'

/** The API returns at most 1000 rows per request (`max_rows`); a long history has more messages. */
const PAGE_ROWS = 1000

const notFound = (id: ID) => new Error(`Conversation ${id} not found`)

/** Messages oldest first (of one conversation, or all). */
async function readMessages(conversationId?: ID): Promise<MessageRow[]> {
  const rows: MessageRow[] = []
  for (;;) {
    let query = supabase().from('messages').select('*')
    if (conversationId) query = query.eq('conversation_id', conversationId)
    // "user" before "assistant" when two share a time
    const ordered = query.order('created_at').order('role', { ascending: false }).order('id')
    const page = rowsOrThrow(await ordered.range(rows.length, rows.length + PAGE_ROWS - 1))
    rows.push(...page)
    if (page.length < PAGE_ROWS) return rows
  }
}

async function updateConversation(id: ID, changes: Partial<ConversationRow>): Promise<Conversation> {
  if (!isUuid(id)) throw notFound(id)
  const { data, error } = await supabase().from('conversations').update(changes).eq('id', id).select('*').maybeSingle()
  if (error) throw error
  if (!data) throw notFound(id)
  return toConversation(data, await readMessages(id))
}

export const supabaseConversationService: ConversationService = {
  async getConversations() {
    const [conversations, messages] = await Promise.all([
      supabase().from('conversations').select('*').order('updated_at', { ascending: false }).order('id').then(rowsOrThrow),
      readMessages(),
    ])
    const byConversation = new Map<ID, MessageRow[]>()
    for (const message of messages) {
      const list = byConversation.get(message.conversation_id)
      if (list) list.push(message)
      else byConversation.set(message.conversation_id, [message])
    }
    return conversations.map((row) => toConversation(row, byConversation.get(row.id) ?? []))
  },

  async createConversation({ title, context }) {
    const row = { title: title.slice(0, CONVERSATION_TITLE_MAX), ...chatContextColumns(context) }
    return toConversation(rowsOrThrow(await supabase().from('conversations').insert(row).select('*').single()), [])
  },

  async addMessage(conversationId, input) {
    if (!isUuid(conversationId)) throw notFound(conversationId)
    const { data, error } = await supabase().from('messages').insert(chatMessageToRow(conversationId, input)).select('*').single()
    // 23503: the conversation isn't there (e.g. deleted in another tab)
    if (error) throw error.code === '23503' && error.message.includes('conversation_id') ? notFound(conversationId) : error
    return toChatMessage(data)
  },

  async renameConversation(id, title) {
    const clean = title.trim().slice(0, CONVERSATION_TITLE_MAX)
    if (!clean) throw new Error('A conversation needs a title')
    return updateConversation(id, { title: clean })
  },

  async setConversationContext(id, context) {
    return updateConversation(id, chatContextColumns(context ?? undefined))
  },

  async deleteConversation(id) {
    if (!isUuid(id)) throw notFound(id)
    const { data, error } = await supabase().from('conversations').delete().eq('id', id).select('id').maybeSingle()
    if (error) throw error
    if (!data) throw notFound(id)
  },
}
