import { CircleQuestionMark } from 'lucide-react'
import { useId, useState } from 'react'
import { createPortal } from 'react-dom'
import { Bamboo } from './Bamboo'
import { MINUTES_PER_PART } from './FocusTree'

interface Tree {
  total: number
  done: number
  /** Cây to và đậm, như cây hôm nay hoặc cây đang mọc. */
  today?: boolean
}

interface Item {
  trees: Tree[]
  title: string
  text: string
}

interface Guide {
  title: string
  items: Item[]
  /** Khác gì với vườn tre còn lại. */
  other: string
}

const GUIDES = {
  day: {
    title: 'Cách xem vườn tre',
    items: [
      {
        trees: [
          { total: 2, done: 1 },
          { total: 3, done: 0 },
        ],
        title: 'Mỗi cây là một ngày',
        text: 'Bảy cây là bảy ngày trong tuần, từ thứ hai đến chủ nhật. Bấm vào cây để xem ngày đó.',
      },
      {
        trees: [{ total: 3, done: 2, today: true }],
        title: 'Mỗi đốt là một việc',
        text: 'Đốt rõ màu là việc đã xong, đốt mờ là việc chưa xong. Cây này đã xong 2/3 việc.',
      },
      {
        trees: [{ total: 0, done: 0, today: true }],
        title: 'Chỉ có mầm lá',
        text: 'Ngày đó chưa có việc nào.',
      },
    ],
    other:
      'Vườn tập trung trong menu là vườn khác: tre ở đó mọc theo số phút bạn ngồi làm, không theo số việc.',
  },
  focus: {
    title: 'Cách xem Vườn tập trung',
    items: [
      {
        trees: [{ total: 4, done: 2, today: true }],
        title: 'Cây ở giữa là phiên đang làm',
        text: `Cứ ${MINUTES_PER_PART} phút mọc thêm một đốt. Đốt mờ là thời gian còn lại.`,
      },
      {
        trees: [{ total: 3, done: 3 }],
        title: 'Cây nhỏ hai bên là phiên đã xong hôm nay',
        text: 'Chạy hết giờ mới có cây. Dừng giữa chừng thì chỉ cộng số phút đã làm.',
      },
    ],
    other: 'Vườn tre ở trang Ngày là vườn khác: ở đó mỗi việc xong là một đốt.',
  },
} satisfies Record<string, Guide>

interface Props {
  garden: keyof typeof GUIDES
  /** Không gian nhóm không có Vườn tập trung nên không cần so sánh. */
  hideOther?: boolean
}

/** Nút dấu hỏi cạnh vườn tre, bấm vào hiện bảng giải thích có hình. */
export function GardenGuide({ garden, hideOther }: Props) {
  const titleId = useId()
  const [open, setOpen] = useState(false)
  const { title, items, other }: Guide = GUIDES[garden]
  const close = () => setOpen(false)

  return (
    <>
      <button
        className="garden-help"
        aria-label={title}
        title={title}
        onClick={() => setOpen(true)}
      >
        <CircleQuestionMark />
      </button>
      {/* Ra ngoài khung vườn tre, để không dính kiểu nút và căn chữ của khung. */}
      {open && createPortal(
        <dialog
          className="dialog reminder-dialog garden-guide"
          aria-labelledby={titleId}
          ref={(element) => {
            if (!element || element.open) return
            element.showModal()
            // showModal tự focus nút ở cuối, màn thấp thì bị cuộn qua mất phần đầu.
            element.scrollTop = 0
          }}
          onClose={close}
        >
          <div className="stack">
            <h2 id={titleId}>{title}</h2>
            <ul>
              {items.map((item) => (
                <li key={item.title}>
                  <div className="garden-guide-trees">
                    {item.trees.map(({ total, done, today = false }, index) => (
                      <Bamboo key={index} total={total} done={done} today={today} maxHeight={56} />
                    ))}
                  </div>
                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.text}</p>
                  </div>
                </li>
              ))}
            </ul>
            {!hideOther && <p className="hint">{other}</p>}
            <button className="button button-primary" onClick={close}>
              Đã hiểu
            </button>
          </div>
        </dialog>,
        document.body,
      )}
    </>
  )
}
