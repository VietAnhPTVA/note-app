import { FooterBamboo } from './FooterBamboo'

const YEAR = new Date().getFullYear()

/** Chân trang của mọi trang trong app. Trang công khai dùng `partials/footer.html`, sửa thì sửa cả hai. */
export function AppFooter() {
  return (
    <footer className="app-footer">
      <FooterBamboo />
      <p>© {YEAR} BusyBamboo</p>
      <nav aria-label="Thông tin về app">
        <a href="/about">Giới thiệu</a>
        <a href="/privacy">Quyền riêng tư</a>
        <a href="/terms">Điều khoản</a>
      </nav>
    </footer>
  )
}
