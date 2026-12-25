import { format } from 'date-fns'
import { useState } from 'react'
import type { ConnectResult } from '../../shared/google-calendar'
import type { GoogleCalendar } from '../hooks/useGoogleCalendar'
import { GOOGLE_ERRORS } from '../lib/google-calendar'
import { Dialog } from './Dialog'

const CONNECT_ERRORS: Partial<Record<ConnectResult, string>> = {
  denied: 'Chưa kết nối được vì app chưa có quyền dùng lịch. Bấm kết nối lại và đồng ý ở trang của Google.',
  failed: 'Chưa kết nối được với Google. Bạn thử lại nhé.',
}

interface Props {
  google: GoogleCalendar
  /** Có khi vừa từ trang của Google quay về. */
  connectResult: ConnectResult | null
}

export function GoogleCalendarView({ google, connectResult }: Props) {
  const { status, connect, sync, disconnect } = google
  const [confirming, setConfirming] = useState(false)

  if (!status) {
    return google.isError ? (
      <div className="screen-message" role="alert">
        <p>Chưa tải được dữ liệu.</p>
        <button className="button" onClick={() => google.refetch()}>
          Thử lại
        </button>
      </div>
    ) : (
      <p className="screen-message">Đang tải…</p>
    )
  }

  const error =
    connect.error?.message ??
    sync.error?.message ??
    (status.error && GOOGLE_ERRORS[status.error]) ??
    (!status.connected && connectResult && CONNECT_ERRORS[connectResult])

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <h1>Google Calendar</h1>
          <p>Xem và sửa việc cá nhân ngay trên Google Calendar.</p>
        </div>
      </header>

      <div className="columns columns-even">
        {!status.configured && (
          <section className="card notice">
            <h2>Máy chủ chưa cài Google Calendar</h2>
            <p>
              Cần tạo OAuth client của Google rồi điền <code>GOOGLE_CLIENT_ID</code> và{' '}
              <code>GOOGLE_CLIENT_SECRET</code> vào file <code>.env</code>. Các bước nằm trong README,
              mục “Đồng bộ Google Calendar”.
            </p>
          </section>
        )}

        {status.configured && !status.connected && (
          <section className="card notice">
            <h2>Chưa kết nối</h2>
            <p>
              App tạo một lịch riêng tên BusyBamboo trong tài khoản Google của bạn và chỉ đọc, sửa trong lịch
              đó. Các lịch khác của bạn app không xem được.
            </p>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button
              className="button button-primary"
              disabled={connect.isPending || connect.isSuccess}
              onClick={() => connect.mutate()}
            >
              {status.email ? 'Kết nối lại' : 'Kết nối Google Calendar'}
            </button>
          </section>
        )}

        {status.connected && (
          <section className="card notice">
            <h2>Đã kết nối</h2>
            <div>
              <p>{status.email}</p>
              <p className="hint" role="status">
                {google.isFirstSync || sync.isPending
                  ? 'Đang đồng bộ…'
                  : status.syncedAt &&
                    `Đồng bộ xong lúc ${format(new Date(status.syncedAt), 'HH:mm, dd/MM/yyyy')}`}
              </p>
            </div>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            {status.unsupported.length > 0 && (
              <div>
                <p>Kiểu lặp lại của các sự kiện này chưa có trong app nên chưa đồng bộ đủ:</p>
                <ul className="plain-list">
                  {status.unsupported.map((title, index) => (
                    <li key={index}>{title}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className="notice-actions">
              <button
                className="button"
                disabled={sync.isPending || google.isFirstSync}
                onClick={() => sync.mutate()}
              >
                Đồng bộ ngay
              </button>
              <button className="button button-danger-text" onClick={() => setConfirming(true)}>
                Ngắt kết nối
              </button>
            </div>
          </section>
        )}

        <section className="card notice">
          <h2>Đồng bộ thế nào</h2>
          <ul className="plain-list">
            <li>Việc của 30 ngày qua và mọi việc sắp tới được đưa lên lịch BusyBamboo.</li>
            <li>Thêm, sửa, dời hay xóa trong lịch BusyBamboo thì app đổi theo sau khoảng một phút.</li>
            <li>Việc đã xong có dấu ✓ trước tên. Thêm hoặc bỏ dấu này trên Google cũng là tick.</li>
            <li>Nhãn, ưu tiên, checklist, buổi học và việc của tổ chức chỉ có trong app.</li>
          </ul>
        </section>
      </div>

      {confirming && (
        <Dialog
          title="Ngắt kết nối Google Calendar?"
          submitLabel="Ngắt kết nối"
          danger
          pending={disconnect.isPending}
          error={disconnect.error?.message}
          onSubmit={() => disconnect.mutate(undefined, { onSuccess: () => setConfirming(false) })}
          onClose={() => setConfirming(false)}
        >
          <p>
            Việc trong app và lịch BusyBamboo trên Google đều giữ nguyên, chỉ không còn đồng bộ với nhau.
            Kết nối lại cùng tài khoản thì dùng tiếp lịch cũ.
          </p>
        </Dialog>
      )}
    </div>
  )
}
