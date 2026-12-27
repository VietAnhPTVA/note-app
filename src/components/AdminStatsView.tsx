import {
  Activity,
  Bell,
  CalendarCheck,
  CalendarDays,
  Globe,
  Smartphone,
  UsersRound,
  type LucideIcon,
} from 'lucide-react'
import type { AdminStats, DayCount, Retention } from '../../shared/admin'
import { useAdminStats } from '../hooks/useAdmin'
import { formatShort, fromKey, weekdayShort } from '../lib/date'
import { percent } from '../lib/stats'
import { BarChart } from './BarChart'
import { LoadStatus } from './LoadStatus'

interface Stat {
  icon: LucideIcon
  title: string
  value: string
  /** Chữ nhỏ ngay sau con số. */
  unit?: string
  detail: string
  /** Có thì vẽ thanh tỷ lệ dưới con số. */
  share?: number
  /** Con số cần xem đầu tiên, nền xanh nhạt. */
  featured?: boolean
}

const shareOf = (done: number, total: number) => percent({ done, total }) ?? 0

function describeRetention({ after, total, returned }: Retention): Stat {
  const card = { icon: CalendarCheck, title: `Sau ${after} ngày` }
  if (total === 0) return { ...card, value: 'Chưa có', detail: `Chưa ai đăng ký đủ ${after} ngày` }
  const share = shareOf(returned, total)
  return {
    ...card,
    value: `${share}%`,
    detail: `${returned}/${total} người`,
    share,
  }
}

function StatCards({ id, title, stats }: { id: string; title: string; stats: Stat[] }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <ul className="stat-cards">
        {stats.map(({ icon: Icon, title, value, unit, detail, share, featured }) => (
          <li className="card stat-card" data-featured={featured} key={title}>
            <h3>
              <Icon />
              {title}
            </h3>
            <p>
              <strong>{value}</strong> {unit}
            </p>
            {share !== undefined && (
              <progress className="progress" value={share} max={100} aria-hidden="true" />
            )}
            <small>{detail}</small>
          </li>
        ))}
      </ul>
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
    <div className="admin-stats">
      <StatCards
        id="admin-usage"
        title="Lượt dùng app"
        stats={[
          {
            icon: Activity,
            title: 'Mở app hôm nay',
            value: String(stats.openedToday),
            unit: 'người',
            detail: `${shareOf(stats.openedToday, accounts)}% số tài khoản`,
            share: shareOf(stats.openedToday, accounts),
            featured: true,
          },
          {
            icon: CalendarDays,
            title: 'Mở app trong 7 ngày qua',
            value: String(stats.openedThisWeek),
            unit: 'người',
            detail: `${shareOf(stats.openedThisWeek, accounts)}% số tài khoản`,
            share: shareOf(stats.openedThisWeek, accounts),
          },
          {
            icon: UsersRound,
            title: 'Tổng số tài khoản',
            value: String(accounts),
            unit: 'tài khoản',
            detail: `Thêm ${stats.registeredThisWeek} trong 7 ngày qua`,
          },
        ]}
      />
      <div className="stat-groups">
        <StatCards
          id="admin-retention"
          title="Còn mở app sau khi đăng ký"
          stats={stats.retention.map(describeRetention)}
        />
        <StatCards
          id="admin-devices"
          title="Cài app và thông báo"
          stats={[
            {
              icon: Bell,
              title: 'Đang bật thông báo',
              value: String(notified),
              unit: 'người',
              detail: `${shareOf(notified, accounts)}% số tài khoản`,
              share: shareOf(notified, accounts),
            },
            {
              icon: Smartphone,
              title: 'Mở từ màn hình chính',
              value: String(installed),
              unit: 'người',
              detail: 'Đã thêm app vào máy',
              share: shareOf(installed, opened),
            },
            {
              icon: Globe,
              title: 'Chỉ mở bằng trình duyệt',
              value: String(opened - installed),
              unit: 'người',
              detail: 'Có thể chưa thêm app',
              share: shareOf(opened - installed, opened),
            },
          ]}
        />
      </div>
      <div className="stack">
        <DayChart id="admin-opened" title="Số người mở app mỗi ngày" days={days} field="opened" />
        <DayChart id="admin-registered" title="Tài khoản mới mỗi ngày" days={days} field="registered" />
      </div>
    </div>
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
