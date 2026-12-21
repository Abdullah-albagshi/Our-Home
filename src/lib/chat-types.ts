/** Chat rows and the unread count (no browser or Supabase imports, so tests can load it). */

export interface ChatMessage {
  id: string;
  household_id: string;
  sender: string | null;
  body: string | null;
  image_path: string | null;
  /** "b:<id>" for a built-in sticker, or the file path of one of the household's stickers. */
  sticker?: string | null;
  grocery_id: string | null;
  todo_id: string | null;
  ref_label: string | null;
  needs_approval: boolean;
  approval: "approved" | "rejected" | null;
  approved_by: string | null;
  approved_at: string | null;
  created_at: string;
  edited_at?: string | null;
  /** Deleted for everyone: the contents are cleared and a placeholder shows. */
  deleted_at?: string | null;
  /** Client only: still uploading/sending, or failed. */
  status?: "sending" | "failed";
  /** Client only: local preview of a photo being sent. */
  localImage?: string;
}

export interface ChatRead {
  household_id: string;
  user_id: string;
  last_read_at: string;
}

/** Messages from others that came after this user's read position. */
export function countUnread(messages: ChatMessage[], reads: ChatRead[], userId: string | null): number {
  if (!userId) return 0;
  const mine = reads.find((r) => r.user_id === userId)?.last_read_at;
  return messages.filter((m) => m.sender !== userId && !m.status && !m.deleted_at && (!mine || m.created_at > mine)).length;
}
