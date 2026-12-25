/** Lời mời đang mở: dành cho một email, hoặc link chung của cả nhóm. */
export interface Invite {
  type: 'email' | 'link'
  /** Id lời mời, hoặc token của link chung. */
  id: string
}

const PARAMS: Record<Invite['type'], string> = { email: 'invite', link: 'join' }

export const inviteUrl = ({ type, id }: Invite) =>
  `${window.location.origin}/?${PARAMS[type]}=${id}`

export function readInvite(): Invite | null {
  const params = new URLSearchParams(window.location.search)
  for (const type of ['email', 'link'] as const) {
    const id = params.get(PARAMS[type])
    if (id) return { type, id }
  }
  return null
}
