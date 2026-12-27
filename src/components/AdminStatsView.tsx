import type { AdminStats, DayCount, Retention } from '../../shared/admin'
import { useAdminStats } from '../hooks/useAdmin'
import { formatShort, fromKey, weekdayShort } from '../lib/date'
import { percent } from '../lib/stats'
import { BarChart } from './BarChart'
import { LoadStatus } from './LoadStatus'

interface Summary {
  title: string
  value: string
  detail: string
}

const share = (done: number, total: number) => `${percent({ done, total }) ?? 0}% số tài khoản`

function describeRetention({ after, total, returned }: Retention): Summary {
  const title = `Còn mở app sau ${after} ngày`
  return total === 0
    ? { title, value: 'Chưa có', detail: `Chưa ai đăng ký đủ ${after} ngày` }
    : {
        title,
        value: `${returned}/${total} người`,
        detail: `${percent({ done: returned, total })}% người đăng ký đủ ${after} ngày`,
      }
}

function Overview({ label, items }: { label: string; items: Summary[] }) {
  return (
    <section className="card stats-overview" aria-label={label}>
      {items.map(({ title, value, detail }) => (
        <div key={title}>
          <span>{title}</span>
          <strong>{value}</strong>
          <small>{detail}</small>
        </div>
      ))}
    </section>
  )
}

function DayChart({ id, title, days, field }: {
  id: string
  title: string
  days: DayCount[]
  field: 'opened' | 'registered'
}) {
  const highest = Math.max(...days.map((day) => day[field]))
  return (
    <section className="card" aria-labelledby={id}>
      <div className="card-head">
        <h2 id={id}>{title}</h2>
      </div>
      {highest === 0 ? (
        <p className="empty">Chưa có ai trong {days.length} ngày qua</p>
      ) : (
        <BarChart
          bars={days.map((day) => ({
            key: day.date,
            label: formatShort(day.date).slice(0, 5),
            detail: weekdayShort(fromKey(day.date).getDay()),
            value: String(day[field]),
            rate: (day[field] / highest) * 100,
          }))}
        />
      )}
    </section>
  )
}

function Stats({ stats }: { stats: AdminStats }) {
  const { accounts, opened, installed, notified, days } = stats
  return (
    <>
      <Overview
        label="Tài khoản và lượt mở app"
        items={[
          {
            title: 'Tổng số tài khoản',
            value: String(accounts),
            detail: `${stats.registeredThisWeek} tài khoản mới trong 7 ngày qua`,
          },
          {
            title: 'Mở app hôm nay',
            value: `${stats.openedToday} người`,
            detail: share(stats.openedToday, accounts),
          },
          {
            title: 'Mở app trong 7 ngày qua',
            value: `${stats.openedThisWeek} người`,
            detail: share(stats.openedThisWeek, accounts),
          },
          {
            title: 'Đang bật thông báo',
            value: `${notified} người`,
            detail: share(notified, accounts),
          },
        ]}
      />
      <Overview
        label="Quay lại và cài app"
        items={[
          ...stats.retention.map(describeRetention),
          {
            title: 'Đã mở từ màn hình chính',
            value: `${installed} người`,
            detail: 'Đã thêm app vào máy',
          },
          {
            title: 'Chỉ mở bằng trình duyệt',
            value: `${opened - installed} người`,
            detail: 'Có thể chưa thêm app vào máy',
          },
        ]}
      />
      <div className="stack">
        <DayChart id="admin-opened" title="Số người mở app mỗi ngày" days={days} field="opened" />
        <DayChart id="admin-registered" title="Tài khoản mới mỗi ngày" days={days} field="registered" />
      </div>
    </>
  )
}

/** Chỉ admin mở được. Chỉ có con số tổng, không có thông tin của từng người. */
export function AdminStatsView() {
  const query = useAdminStats()
  const { data: stats } = query
  return (
    <>
      <header className="page-header">
        <div>
          <h1>Thống kê người dùng</h1>
          <p>
            Không tính tài khoản của bạn.
            {stats?.since && ` Lượt mở app được đếm từ ngày ${formatShort(stats.since)}.`}
          </p>
        </div>
      </header>
      {stats ? <Stats stats={stats} /> : <LoadStatus query={query} onlineOnly="Thống kê người dùng" />}
    </>
  )
}
