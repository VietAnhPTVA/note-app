const YEAR = new Date().getFullYear()

/** Chân trang của mọi trang trong app. Trang công khai dùng `partials/footer.html`, sửa thì sửa cả hai. */
export function AppFooter() {
  return (
    <footer className="app-footer">
      <p>
        © {YEAR} BusyBamboo. Người tạo: <strong>ptva</strong>
      </p>
      <nav aria-label="Thông tin về app">
        <a href="/about">Giới thiệu</a>
        <a href="/privacy">Quyền riêng tư</a>
        <a href="/terms">Điều khoản</a>
      </nav>
    </footer>
  )
}
