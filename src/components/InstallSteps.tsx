import { Ellipsis, EllipsisVertical, Share, SquarePlus } from 'lucide-react'
import type { ReactNode } from 'react'
import { getInAppBrowser, getMainBrowser, isIos } from '../lib/install'
import { PageLink } from './PageLink'

interface Step {
  text: ReactNode
  /** Hình vẽ lại chỗ cần bấm. */
  picture?: ReactNode
}

/** Dòng trong menu của trình duyệt. */
const MenuRow = ({ icon, label }: { icon: ReactNode; label: string }) => (
  <span className="install-row">
    {label}
    {icon}
  </span>
)

const ConfirmBar = ({ label }: { label: string }) => (
  <span className="install-row">
    <img src="/icon-192.png" alt="" />
    BusyBamboo
    <b>{label}</b>
  </span>
)

const AddressBar = ({ button }: { button: ReactNode }) => (
  <span className="install-bar">
    <span>{window.location.host}</span>
    <i>{button}</i>
  </span>
)

function getIosSteps(): Step[] {
  // Chỉ Safari trên iPhone đặt nút ở mép dưới. iPad và trình duyệt khác có nút Chia sẻ ở trên.
  const { userAgent } = navigator
  const isIphoneSafari = /iPhone/.test(userAgent) && !/CriOS|FxiOS|EdgiOS/.test(userAgent)
  return [
    isIphoneSafari
      ? {
          text: (
            <>
              Bấm nút <strong>ba chấm</strong> ở góc dưới bên phải, rồi chọn{' '}
              <strong>Chia sẻ</strong>. Nếu thấy sẵn nút <Share aria-label="Chia sẻ" /> thì bấm luôn
              nút đó.
            </>
          ),
          picture: <AddressBar button={<Ellipsis />} />,
        }
      : {
          text: (
            <>
              Bấm nút <strong>Chia sẻ</strong> ở cạnh thanh địa chỉ.
            </>
          ),
          picture: <AddressBar button={<Share />} />,
        },
    {
      text: (
        <>
          Kéo xuống, chọn <strong>Thêm vào Màn hình chính</strong>. Không thấy thì bấm nút ba chấm
          trong bảng đó trước.
        </>
      ),
      picture: <MenuRow icon={<SquarePlus />} label="Thêm vào Màn hình chính" />,
    },
    {
      text: (
        <>
          Bấm <strong>Thêm</strong> ở góc trên bên phải.
        </>
      ),
      picture: <ConfirmBar label="Thêm" />,
    },
  ]
}

const getAndroidSteps = (): Step[] => [
  {
    text: (
      <>
        Bấm nút <strong>ba chấm</strong> ở góc trên bên phải của Chrome.
      </>
    ),
    picture: <AddressBar button={<EllipsisVertical />} />,
  },
  {
    text: (
      <>
        Chọn <strong>Thêm vào màn hình chính</strong>. Trình duyệt khác thì tìm mục có chữ “Màn hình
        chính” trong menu.
      </>
    ),
    picture: <MenuRow icon={<SquarePlus />} label="Thêm vào màn hình chính" />,
  },
  {
    text: (
      <>
        Bấm <strong>Cài đặt</strong>. Có máy ghi là <strong>Thêm</strong>.
      </>
    ),
    picture: <ConfirmBar label="Cài đặt" />,
  },
]

function getInAppSteps(): Step[] {
  const browser = getMainBrowser()
  return [
    { text: 'Sao chép link này.', picture: <PageLink /> },
    { text: `Mở ${browser}, dán link vào thanh địa chỉ rồi đăng nhập.` },
    {
      text: (
        <>
          Bấm <strong>Menu</strong> ở góc dưới bên phải của BusyBamboo, chọn{' '}
          <strong>Thêm app vào màn hình chính</strong>.
        </>
      ),
    },
  ]
}

/** Các bước đúng với máy đang dùng. `lastStep` là việc cần làm sau khi đã thêm xong. */
export function InstallSteps({ lastStep }: { lastStep: ReactNode }) {
  const inApp = getInAppBrowser()
  const steps = inApp
    ? getInAppSteps()
    : [...(isIos() ? getIosSteps() : getAndroidSteps()), { text: lastStep }]

  return (
    <>
      {inApp && (
        <p>
          Bạn đang mở trong {inApp}, nơi này không thêm được app vào màn hình chính. Hãy chuyển sang{' '}
          {getMainBrowser()}:
        </p>
      )}
      <ol className="invite-steps">
        {steps.map(({ text, picture }, index) => (
          <li key={index}>
            <div>
              <span>{text}</span>
              {picture && (
                <div className="install-picture" aria-hidden={!inApp}>
                  {picture}
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
    </>
  )
}
