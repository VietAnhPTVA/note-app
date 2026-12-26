import type { ReactNode } from 'react'

/** Khung chung cho màn tạo kho và mở kho: form ở cột trái, cách kho hoạt động ở cột phải. */
export function VaultGate({ children }: { children: ReactNode }) {
  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <h1>Kho riêng</h1>
          <p>Nơi cất tài khoản, mật khẩu và tài liệu quan trọng, chỉ mình bạn đọc được.</p>
        </div>
      </header>
      <div className="columns columns-even">
        {children}
        <section className="card vault-guide">
          <h2>Kho giữ dữ liệu của bạn thế nào</h2>
          <ul>
            <li>Dữ liệu được mã hóa ngay trên máy bạn, máy chủ không đọc được.</li>
            <li>Chỉ mật khẩu chính mở được kho. Mật khẩu này khác mật khẩu đăng nhập BusyBamboo.</li>
            <li>Quên mật khẩu chính thì dùng mã khôi phục để đặt lại, dữ liệu vẫn còn nguyên.</li>
            <li>Mất cả mật khẩu chính và mã khôi phục thì không ai mở lại kho được.</li>
          </ul>
        </section>
      </div>
    </div>
  )
}
