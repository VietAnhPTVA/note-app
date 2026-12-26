import { Check, ChevronsUpDown, LogOut, Plus, UserRound, UsersRound } from 'lucide-react'
import { useState } from 'react'
import { usePopover } from '../hooks/usePopover'
import { useWorkspace } from '../hooks/useWorkspace'
import { signOut } from '../lib/sign-out'
import { ThemeField } from './ThemeField'
import { CreateOrganizationDialog } from './CreateOrganizationDialog'

interface Props {
  onSelect: (organizationId: string | null) => void
}

/** Chuyển giữa không gian cá nhân và các tổ chức, kèm tài khoản đang đăng nhập. */
export function WorkspaceMenu({ onSelect }: Props) {
  const { user, organization, organizations } = useWorkspace()
  const { open, setOpen, ref } = usePopover<HTMLDivElement>()
  const [creating, setCreating] = useState(false)

  const spaces = [{ id: null, name: 'Cá nhân' }, ...organizations]
  const select = (id: string | null) => {
    onSelect(id)
    setOpen(false)
  }

  return (
    <div className="workspace" ref={ref}>
      <button
        className="workspace-trigger"
        aria-expanded={open}
        aria-label={`Không gian: ${organization?.name ?? 'Cá nhân'}`}
        onClick={() => setOpen(!open)}
      >
        {organization ? <UsersRound /> : <UserRound />}
        <span className="truncate">{organization?.name ?? 'Cá nhân'}</span>
        <ChevronsUpDown />
      </button>

      {open && (
        <div className="popover menu">
          <div className="menu-scroll">
            {spaces.map((space) => {
              const active = space.id === (organization?.id ?? null)
              return (
                <button
                  key={space.id}
                  className="menu-item"
                  aria-pressed={active}
                  onClick={() => select(space.id)}
                >
                  {space.id ? <UsersRound /> : <UserRound />}
                  <span className="truncate">{space.name}</span>
                  {active && <Check />}
                </button>
              )
            })}
          </div>
          <button
            className="menu-item"
            onClick={() => {
              setOpen(false)
              setCreating(true)
            }}
          >
            <Plus />
            <span>Tạo nhóm</span>
          </button>
          <div className="menu-account">
            <strong className="truncate">{user.name}</strong>
            <span className="truncate">{user.email}</span>
          </div>
          <ThemeField />
          <button className="menu-item" onClick={signOut}>
            <LogOut />
            <span>Đăng xuất</span>
          </button>
        </div>
      )}

      {creating && (
        <CreateOrganizationDialog
          onClose={() => setCreating(false)}
          onCreated={(id) => {
            setCreating(false)
            onSelect(id)
          }}
        />
      )}
    </div>
  )
}
