import type { LabelColor, Priority, Repeat } from './tasks.ts'

/** Ngày của việc mẫu, tính từ hôm tạo nhóm. */
export type TemplateDate =
  | { inDays: number }
  /** 0 là Chủ nhật. */
  | { nextWeekday: number }
  /** Ngày trong tháng, từ 1 đến 28 để tháng nào cũng có. */
  | { nextMonthDay: number }

export interface TemplateTask {
  title: string
  date: TemplateDate
  /** Tên một nhãn trong `labels` của mẫu. */
  label?: string
  priority?: Priority
  repeat?: Repeat
  note?: string
  steps?: string[]
}

interface GroupTemplate {
  name: string
  labels: { name: string; color: LabelColor }[]
  tasks: TemplateTask[]
}

export const GROUP_TEMPLATE_IDS = ['project', 'roommates', 'couple', 'family'] as const
export type GroupTemplateId = (typeof GROUP_TEMPLATE_IDS)[number]

/** Có ở mọi mẫu, giao luôn cho người tạo vào đúng hôm nay để nhóm vừa mở ra đã có việc. */
export const INVITE_TASK: TemplateTask = {
  title: 'Mời mọi người vào nhóm',
  date: { inDays: 0 },
  note: 'Mở trang Thành viên, bấm "Tạo link nhóm" rồi gửi link hoặc mã QR cho mọi người.',
}

export const GROUP_TEMPLATES: Record<GroupTemplateId, GroupTemplate> = {
  project: {
    name: 'Bài tập lớn',
    labels: [
      { name: 'Họp nhóm', color: 'teal' },
      { name: 'Nội dung', color: 'indigo' },
      { name: 'Slide', color: 'orange' },
      { name: 'Thuyết trình', color: 'red' },
    ],
    tasks: [
      {
        title: 'Họp chốt đề tài, chia việc',
        date: { inDays: 1 },
        label: 'Họp nhóm',
        priority: 'high',
        steps: ['Chốt đề tài', 'Chia phần cho từng người', 'Chọn buổi họp hằng tuần'],
      },
      { title: 'Viết dàn ý', date: { inDays: 3 }, label: 'Nội dung' },
      { title: 'Họp nhóm hằng tuần', date: { inDays: 8 }, label: 'Họp nhóm', repeat: 'weekly' },
      { title: 'Viết xong nội dung từng phần', date: { inDays: 10 }, label: 'Nội dung' },
      {
        title: 'Làm slide',
        date: { inDays: 14 },
        label: 'Slide',
        steps: ['Chọn mẫu slide', 'Gom nội dung các phần', 'Soát lỗi chính tả'],
      },
      { title: 'Tập thuyết trình cả nhóm', date: { inDays: 18 }, label: 'Thuyết trình' },
      {
        title: 'Nộp bài',
        date: { inDays: 20 },
        label: 'Nội dung',
        priority: 'high',
        note: 'Đổi ngày này theo hạn nộp thật của lớp.',
      },
    ],
  },
  roommates: {
    name: 'Ở ghép',
    labels: [
      { name: 'Dọn dẹp', color: 'lime' },
      { name: 'Tiền phòng', color: 'yellow' },
      { name: 'Mua chung', color: 'orange' },
    ],
    tasks: [
      {
        title: 'Thống nhất nội quy phòng',
        date: { inDays: 1 },
        steps: ['Giờ yên tĩnh', 'Khách tới chơi', 'Lịch trực nhật'],
      },
      {
        title: 'Mua đồ dùng chung',
        date: { inDays: 2 },
        label: 'Mua chung',
        steps: ['Giấy vệ sinh', 'Nước rửa chén', 'Túi rác'],
      },
      { title: 'Đổ rác', date: { nextWeekday: 3 }, label: 'Dọn dẹp', repeat: 'weekly' },
      {
        title: 'Dọn phòng chung',
        date: { nextWeekday: 0 },
        label: 'Dọn dẹp',
        repeat: 'weekly',
        steps: ['Quét và lau nhà', 'Cọ nhà vệ sinh', 'Dọn bếp, tủ lạnh'],
      },
      {
        title: 'Đóng tiền phòng',
        date: { nextMonthDay: 5 },
        label: 'Tiền phòng',
        priority: 'high',
        repeat: 'monthly',
        note: 'Đổi ngày này theo hẹn với chủ nhà.',
      },
      {
        title: 'Chia tiền điện, nước, mạng',
        date: { nextMonthDay: 5 },
        label: 'Tiền phòng',
        repeat: 'monthly',
        steps: ['Chụp số công tơ', 'Tính tiền mỗi người', 'Thu đủ tiền'],
      },
    ],
  },
  couple: {
    name: 'Cặp đôi',
    labels: [
      { name: 'Hẹn hò', color: 'pink' },
      { name: 'Kỷ niệm', color: 'red' },
      { name: 'Chi tiêu chung', color: 'yellow' },
    ],
    tasks: [
      {
        title: 'Thêm các ngày đáng nhớ',
        date: { inDays: 1 },
        label: 'Kỷ niệm',
        steps: ['Sinh nhật hai người', 'Ngày quen nhau'],
      },
      { title: 'Hẹn hò cuối tuần', date: { nextWeekday: 6 }, label: 'Hẹn hò', repeat: 'weekly' },
      {
        title: 'Lên kế hoạch chuyến đi chung',
        date: { inDays: 7 },
        label: 'Hẹn hò',
        steps: ['Chọn nơi đến', 'Chọn ngày đi', 'Đặt vé', 'Đặt phòng'],
      },
      {
        title: 'Xem lại chi tiêu chung',
        date: { nextMonthDay: 1 },
        label: 'Chi tiêu chung',
        repeat: 'monthly',
      },
    ],
  },
  family: {
    name: 'Gia đình',
    labels: [
      { name: 'Việc nhà', color: 'lime' },
      { name: 'Hóa đơn', color: 'yellow' },
      { name: 'Sức khỏe', color: 'red' },
      { name: 'Con cái', color: 'orange' },
    ],
    tasks: [
      {
        title: 'Thống nhất lịch đưa đón con',
        date: { inDays: 1 },
        label: 'Con cái',
        steps: ['Ai đưa buổi sáng', 'Ai đón buổi chiều'],
      },
      { title: 'Dọn nhà', date: { nextWeekday: 6 }, label: 'Việc nhà', repeat: 'weekly' },
      { title: 'Đi chợ cho cả tuần', date: { nextWeekday: 0 }, label: 'Việc nhà', repeat: 'weekly' },
      {
        title: 'Đóng tiền điện, nước, mạng',
        date: { nextMonthDay: 5 },
        label: 'Hóa đơn',
        priority: 'high',
        repeat: 'monthly',
      },
      { title: 'Đặt lịch khám sức khỏe cả nhà', date: { inDays: 14 }, label: 'Sức khỏe' },
    ],
  },
}

/** Mọi việc app sẽ tạo khi chọn mẫu, theo thứ tự hiện cho người dùng xem trước. */
export const getTemplateTasks = (id: GroupTemplateId) => [INVITE_TASK, ...GROUP_TEMPLATES[id].tasks]
