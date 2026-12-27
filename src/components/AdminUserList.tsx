import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { useState } from 'react'
import { USERS_PER_PAGE } from '../../shared/admin'
import { useAdminUsers } from '../hooks/useAdmin'
import { useDebounced } from '../hooks/useDebounced'
import { formatShort } from '../lib/date'
import type { DateKey } from '../types'
import { LoadStatus } from './LoadStatus'

/** Danh sách người dùng cho admin, chỉ để xem. */
export function AdminUserList({ today }: { today: DateKey }) {
  const [text, setText] = useState('')
  const [page, setPage] = useState(0)
  const search = useDebounced(text.trim())
  const query = useAdminUsers(search, page)
  const { users, total } = query.data ?? { users: [], total: 0 }
  const lastPage = Math.max(0, Math.ceil(total / USERS_PER_PAGE) - 1)
  const first = page * USERS_PER_PAGE

  return (
    <section className="card" aria-labelledby="admin-users">
      <div className="card-head user-list-head">
        <h2 id="admin-users">Danh sách người dùng</h2>
        <div className="search-input" role="search">
          <Search />
          <input
            className="input"
            value={text}
            onChange={(event) => {
              setText(event.target.value)
              setPage(0)
            }}
            aria-label="Tìm người dùng"
            placeholder="Tìm theo tên hoặc email"
          />
        </div>
      </div>

      {!query.data ? (
        <LoadStatus query={query} onlineOnly="Danh sách người dùng" />
      ) : users.length === 0 ? (
        <p className="empty">{search ? 'Không có ai khớp' : 'Chưa có người dùng nào'}</p>
      ) : (
        <table className="user-list">
          <thead>
            <tr>
              <th scope="col">Tên</th>
              <th scope="col">Email</th>
              <th scope="col">Ngày đăng ký</th>
              <th scope="col">Mở app gần nhất</th>
            </tr>
          </thead>
          <tbody>
            {users.map(({ id, name, email, registeredOn, lastOpenedOn }) => (
              <tr key={id}>
                <td>{name}</td>
                <td>{email}</td>
                <td data-label="Đăng ký">{formatShort(registeredOn)}</td>
                <td data-label="Mở gần nhất">
                  {lastOpenedOn === null
                    ? 'Chưa ghi nhận'
                    : lastOpenedOn === today
                      ? 'Hôm nay'
                      : formatShort(lastOpenedOn)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {total > 0 && (
        <div className="user-list-foot">
          <p aria-live="polite">
            {first + 1}–{Math.min(first + USERS_PER_PAGE, total)} trong {total} người
          </p>
          <div className="page-nav">
            <button
              className="icon-button"
              aria-label="Trang trước"
              disabled={page === 0}
              onClick={() => setPage(page - 1)}
            >
              <ChevronLeft />
            </button>
            <button
              className="icon-button"
              aria-label="Trang sau"
              disabled={page >= lastPage}
              onClick={() => setPage(page + 1)}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
