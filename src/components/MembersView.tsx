import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Trash2, X } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { ORGANIZATIONS_KEY } from '../hooks/useOrganizations'
import { useWorkspace } from '../hooks/useWorkspace'
import { authClient, unwrap } from '../lib/auth'
import { formatShort, toKey } from '../lib/date'
import { inviteUrl } from '../lib/invite'
import type { Invitation, InviteLink, Member, Organization, Role } from '../types'
import { Dialog } from './Dialog'
import { InviteDialog } from './InviteDialog'
import { InviteLinkCard } from './InviteLinkCard'
import { SelectField } from './SelectField'

const ROLE_LABELS: Record<Role, string> = {
  owner: 'Chủ sở hữu',
  admin: 'Quản trị viên',
  member: 'Thành viên',
}

type AssignableRole = Exclude<Role, 'owner'>

const ROLE_OPTIONS: { value: AssignableRole; label: string; description: string }[] = [
  { value: 'member', label: ROLE_LABELS.member, description: 'Xem, thêm, giao và tick việc' },
  { value: 'admin', label: ROLE_LABELS.admin, description: 'Thêm quyền mời và quản lý thành viên' },
]

type Confirming = { type: 'remove'; member: Member } | { type: 'leave' } | { type: 'delete' }

const CONFIRM_COPY = {
  remove: {
    submit: 'Xóa thành viên',
    body: 'Người này không xem được việc của nhóm nữa. Việc đã giao cho họ về trạng thái chưa giao.',
  },
  leave: {
    submit: 'Rời nhóm',
    body: 'Bạn không xem được việc của nhóm nữa. Muốn vào lại thì cần được mời lại.',
  },
  delete: {
    submit: 'Xóa nhóm',
    body: 'Mọi việc chung bị xóa với tất cả thành viên và không khôi phục được.',
  },
}

function confirmTitle(confirming: Confirming, organization: Organization) {
  if (confirming.type === 'remove') return `Xóa ${confirming.member.name}?`
  return `${CONFIRM_COPY[confirming.type].submit} ${organization.name}?`
}

interface Props {
  organization: Organization
}

export function MembersView({ organization }: Props) {
  const { user } = useWorkspace()
  const client = useQueryClient()
  const emailId = useId()
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<AssignableRole>('member')
  const [confirming, setConfirming] = useState<Confirming | null>(null)
  const [sending, setSending] = useState<Pick<Invitation, 'id' | 'email'> | null>(null)
  const [sharedLink, setSharedLink] = useState<InviteLink | null>(null)
  const organizationId = organization.id
  const canManage = organization.role !== 'member'

  const change = useMutation({
    mutationFn: async (request: () => Promise<unknown>) => {
      await request()
      // Rời hoặc xóa tổ chức thì danh sách việc cũng đổi theo.
      await client.invalidateQueries()
    },
  })

  const invite = useMutation({
    mutationFn: async () => {
      const invitation = await unwrap(
        authClient.organization.inviteMember({ organizationId, email: email.trim(), role }),
      )
      await client.invalidateQueries({ queryKey: ORGANIZATIONS_KEY })
      return invitation
    },
    onSuccess: (invitation) => {
      setEmail('')
      setSending(invitation)
    },
  })

  const confirm = useMutation({
    mutationFn: async (action: Confirming) => {
      const { organization: api } = authClient
      if (action.type === 'remove') {
        await unwrap(api.removeMember({ organizationId, memberIdOrEmail: action.member.id }))
      } else if (action.type === 'leave') {
        await unwrap(api.leave({ organizationId }))
      } else {
        await unwrap(api.delete({ organizationId }))
      }
      setConfirming(null)
      await client.invalidateQueries()
    },
  })

  const openConfirm = (next: Confirming) => {
    confirm.reset()
    setConfirming(next)
  }

  const handleInvite = (event: FormEvent) => {
    event.preventDefault()
    invite.mutate()
  }

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <h1>Thành viên</h1>
          <p>{organization.name}</p>
        </div>
      </header>

      <div className="columns columns-end">
        {(canManage || organization.invitations.length > 0) && (
          <div className="stack">
            {canManage && <InviteLinkCard organization={organization} onShare={setSharedLink} />}
            {canManage && (
              <form className="card stack" onSubmit={handleInvite}>
                <div className="invite-form">
                  <div className="form-field">
                    <label htmlFor={emailId}>Mời riêng một người bằng email</label>
                    <input
                      id={emailId}
                      type="email"
                      className="input"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      autoComplete="off"
                      required
                    />
                  </div>
                  <SelectField
                    label="Vai trò của người được mời"
                    value={role}
                    options={ROLE_OPTIONS}
                    onChange={setRole}
                  />
                  <button className="button" disabled={invite.isPending}>
                    Tạo lời mời
                  </button>
                </div>
                {invite.error ? (
                  <p className="form-error" role="alert">
                    {invite.error.message}
                  </p>
                ) : (
                  <p className="hint">
                    App chưa tự gửi email mời. Tạo xong, bạn gửi link qua Zalo, Messenger hoặc cho họ quét mã
                    QR.
                  </p>
                )}
              </form>
            )}

            {organization.invitations.length > 0 && (
              <section className="card">
                <h2>Lời mời đang chờ</h2>
                <ul className="member-list invitation-list">
                  {organization.invitations.map((invitation) => (
                    <li key={invitation.id}>
                      <div className="member-text">
                        <strong className="truncate">{invitation.email}</strong>
                        <span>{ROLE_LABELS[invitation.role]}</span>
                      </div>
                      <button
                        className="button"
                        aria-label={`Gửi link mời: ${invitation.email}`}
                        onClick={() => setSending(invitation)}
                      >
                        Gửi link
                      </button>
                      <button
                        className="icon-button icon-button-danger"
                        aria-label={`Thu hồi lời mời: ${invitation.email}`}
                        onClick={() =>
                          change.mutate(() =>
                            unwrap(
                              authClient.organization.cancelInvitation({ invitationId: invitation.id }),
                            ),
                          )
                        }
                      >
                        <X />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}

        <section className="card member-card">
          <div className="card-head">
            <h2>{organization.members.length} thành viên</h2>
          </div>
          {change.error && (
            <p className="form-error" role="alert">
              {change.error.message}
            </p>
          )}
          <ul className="member-list">
            {organization.members.map((member) => {
              const isSelf = member.userId === user.id
              const editable = canManage && !isSelf && member.role !== 'owner'

              return (
                <li key={member.id}>
                  <div className="member-text">
                    <strong className="truncate">
                      {member.name}
                      {isSelf && ' (bạn)'}
                    </strong>
                    <span className="truncate">{member.email}</span>
                  </div>
                  {editable ? (
                    <>
                      <SelectField
                        label={`Vai trò của ${member.name}`}
                        value={member.role as AssignableRole}
                        options={ROLE_OPTIONS}
                        onChange={(next) =>
                          change.mutate(() =>
                            unwrap(
                              authClient.organization.updateMemberRole({
                                organizationId,
                                memberId: member.id,
                                role: next,
                              }),
                            ),
                          )
                        }
                      />
                      <button
                        className="icon-button icon-button-danger"
                        aria-label={`Xóa thành viên: ${member.name}`}
                        onClick={() => openConfirm({ type: 'remove', member })}
                      >
                        <Trash2 />
                      </button>
                    </>
                  ) : (
                    <span className="member-role">{ROLE_LABELS[member.role]}</span>
                  )}
                </li>
              )
            })}
          </ul>
        </section>

        <section className="card setting">
          <div>
            <h2>Vai trò của bạn</h2>
            <p className="hint">{ROLE_LABELS[organization.role]}</p>
          </div>
          {organization.role === 'owner' ? (
            <button
              className="button button-danger-text"
              onClick={() => openConfirm({ type: 'delete' })}
            >
              Xóa nhóm
            </button>
          ) : (
            <button
              className="button button-danger-text"
              onClick={() => openConfirm({ type: 'leave' })}
            >
              Rời nhóm
            </button>
          )}
        </section>
      </div>

      {sending && (
        <InviteDialog
          link={inviteUrl({ type: 'email', id: sending.id })}
          organizationName={organization.name}
          message={`Mời bạn vào nhóm “${organization.name}” trên BusyBamboo. Đăng nhập hoặc đăng ký bằng email ${sending.email} để tham gia:`}
          onClose={() => setSending(null)}
        >
          Chỉ <strong>{sending.email}</strong> dùng được link này, trong 7 ngày kể từ lúc mời.
        </InviteDialog>
      )}

      {sharedLink && (
        <InviteDialog
          link={inviteUrl({ type: 'link', id: sharedLink.token })}
          organizationName={organization.name}
          message={`Mời bạn vào nhóm “${organization.name}” trên BusyBamboo:`}
          onClose={() => setSharedLink(null)}
        >
          Ai có link cũng vào được nhóm, đến {formatShort(toKey(new Date(sharedLink.expiresAt)))}. Chỉ
          gửi cho người bạn muốn mời.
        </InviteDialog>
      )}

      {confirming && (
        <Dialog
          title={confirmTitle(confirming, organization)}
          submitLabel={CONFIRM_COPY[confirming.type].submit}
          danger
          pending={confirm.isPending}
          error={confirm.error?.message}
          onSubmit={() => confirm.mutate(confirming)}
          onClose={() => setConfirming(null)}
        >
          <p>{CONFIRM_COPY[confirming.type].body}</p>
          {confirming.type === 'remove' && organization.inviteLink && (
            <p>Link mời cả nhóm vẫn đang bật. Tắt link nếu không muốn họ tự vào lại.</p>
          )}
        </Dialog>
      )}
    </div>
  )
}
