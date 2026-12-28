import type { DateKey } from '../types'

export interface LunarDate {
  day: number
  month: number
  /** Tháng nhuận, lặp lại số của tháng trước. */
  leap: boolean
}

const RAD = Math.PI / 180
const sin = (degrees: number) => Math.sin(degrees * RAD)

const DAY_MS = 86_400_000
/** Ngày Julius lúc 0 giờ UTC ngày 1/1/1970. */
const UNIX_EPOCH = 2440587.5
const VIETNAM_OFFSET = 7 / 24
/** Giờ thiên văn nhanh hơn giờ đồng hồ khoảng 70 giây ở thời nay. */
const DELTA_T = 70 / 86_400

/** Số thứ tự của ngày trên lịch, tính từ 1/1/1970. */
const toDayNumber = (year: number, month: number, day: number) =>
  Date.UTC(year, month - 1, day) / DAY_MS

/** Ngày ở Việt Nam có lần trăng non thứ k, đếm từ tháng 1/2000. Theo Meeus, Astronomical Algorithms, chương 49. */
function newMoonDay(k: number) {
  const t = k / 1236.85
  const e = 1 - 0.002516 * t
  const sun = 2.5534 + 29.1053567 * k
  const moon = 201.5643 + 385.81693528 * k + 0.0107582 * t * t
  const node = 160.7108 + 390.67050284 * k - 0.0016118 * t * t
  const julian =
    2451550.09766 +
    29.530588861 * k +
    0.00015437 * t * t -
    0.4072 * sin(moon) +
    0.17241 * e * sin(sun) +
    0.01608 * sin(2 * moon) +
    0.01039 * sin(2 * node) +
    0.00739 * e * sin(moon - sun) -
    0.00514 * e * sin(moon + sun) +
    0.00208 * e * e * sin(2 * sun) -
    0.00111 * sin(moon - 2 * node) -
    0.00057 * sin(moon + 2 * node) +
    0.00056 * e * sin(2 * moon + sun) -
    0.00042 * sin(3 * moon) +
    0.00042 * e * sin(sun + 2 * node) +
    0.00038 * e * sin(sun - 2 * node) -
    0.00024 * e * sin(2 * moon - sun) -
    0.00017 * sin(124.7746 - 1.56375588 * k) +
    0.00033 * sin(299.77 + 0.107408 * k - 0.009173 * t * t)
  return Math.floor(julian - DELTA_T - UNIX_EPOCH + VIETNAM_OFFSET)
}

/** Mặt trời ở cung thứ mấy trong 12 cung lúc bắt đầu ngày ở Việt Nam. Đông chí là lúc vào cung 9. */
function sunSector(dayNumber: number) {
  const t = (dayNumber - VIETNAM_OFFSET + UNIX_EPOCH + DELTA_T - 2451545) / 36525
  const anomaly = 357.52911 + 35999.05029 * t
  const longitude =
    280.46646 +
    36000.76983 * t +
    0.0003032 * t * t +
    (1.914602 - 0.004817 * t) * sin(anomaly) +
    0.019993 * sin(2 * anomaly) +
    0.000289 * sin(3 * anomaly) -
    0.00569 -
    0.00478 * sin(125.04 - 1934.136 * t)
  return Math.floor((((longitude % 360) + 360) % 360) / 30)
}

/** Lần trăng non mở đầu tháng âm có ngày này. */
function findMonth(dayNumber: number) {
  let k = Math.floor((dayNumber + UNIX_EPOCH - 2451550) / 29.530588861) + 1
  while (newMoonDay(k) > dayNumber) k -= 1
  return k
}

/** Tháng 11 âm là tháng có Đông chí. */
function findWinterMonth(year: number) {
  const k = findMonth(toDayNumber(year, 12, 31))
  return sunSector(newMoonDay(k)) >= 9 ? k - 1 : k
}

/**
 * Ngày âm theo giờ Việt Nam. Không dùng lịch `chinese` của Intl vì lịch đó tính theo giờ Trung Quốc,
 * có năm lệch cả ngày Tết. Sai số dưới một phút, nên chỉ có thể lệch khi trăng non rơi sát nửa đêm: từ
 * 1950 tới 2100 là tháng 7/1967 và tháng 12/2072.
 */
export function toLunar(key: DateKey): LunarDate {
  const [year, month, day] = key.split('-').map(Number)
  const dayNumber = toDayNumber(year, month, day)
  const k = findMonth(dayNumber)
  const isAfterWinter = k >= findWinterMonth(year)
  const first = findWinterMonth(isAfterWinter ? year : year - 1)
  const next = findWinterMonth(isAfterWinter ? year + 1 : year)

  // Từ tháng 11 này tới tháng 11 sau có 13 tháng thì tháng đầu tiên không có trung khí là nhuận.
  let leapMonth = Infinity
  if (next - first === 13) {
    leapMonth = first + 1
    while (sunSector(newMoonDay(leapMonth)) !== sunSector(newMoonDay(leapMonth + 1))) leapMonth += 1
  }
  const index = k - first - (k >= leapMonth ? 1 : 0)
  return {
    day: dayNumber - newMoonDay(k) + 1,
    month: ((index + 10) % 12) + 1,
    leap: k === leapMonth,
  }
}

/** Mùng 1 và rằm. */
export const isLunarMain = ({ day }: LunarDate) => day === 1 || day === 15

/** "19 tháng 11", "mùng 1 tháng 6 nhuận", "rằm tháng 7" */
export function formatLunar({ day, month, leap }: LunarDate) {
  const name = day === 15 ? 'rằm' : day <= 10 ? `mùng ${day}` : day
  return `${name} tháng ${month}${leap ? ' nhuận' : ''}`
}

/** "21/11", tháng nhuận thì "21/6 nhuận" */
export const formatLunarDate = ({ day, month, leap }: LunarDate) =>
  `${day}/${month}${leap ? ' nhuận' : ''}`

/** Chữ trong ô lịch: chỉ có ngày, riêng mùng 1 thì "1/12" để biết sang tháng nào. */
export const formatLunarShort = ({ day, month }: LunarDate) => (day === 1 ? `1/${month}` : String(day))
