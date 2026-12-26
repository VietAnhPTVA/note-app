import { FooterBamboo } from './FooterBamboo'

const YEAR = new Date().getFullYear()

/** Dòng bản quyền và ba link, dùng ở chân trang và cuối bảng Thêm của điện thoại. */
export function AppInfo() {
  return (
    <>
      <p>© {YEAR} BusyBamboo</p>
      <nav aria-label="Thông tin về app">
        <a href="/about">Giới thiệu</a>
        <a href="/privacy">Quyền riêng tư</a>
        <a href="/terms">Điều khoản</a>
      </nav>
    </>
  )
}

/** Chân trang của web và màn đăng nhập. Trang công khai dùng `partials/footer.html`, sửa thì sửa cả hai. */
export function AppFooter() {
  return (
    <footer className="app-footer">
      <FooterBamboo />
      <AppInfo />
    </footer>
  )
}
