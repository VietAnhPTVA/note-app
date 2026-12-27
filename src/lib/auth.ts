import { organizationClient } from 'better-auth/client/plugins'
import { createAuthClient } from 'better-auth/react'
import { MAX_OWNED_ORGANIZATIONS } from '../../shared/limits'

export const authClient = createAuthClient({ plugins: [organizationClient()] })

/** Mở sau khi xóa tài khoản, để màn đăng nhập báo đã xóa xong. */
export const DELETED_PATH = '/?deleted=1'

export const readDeleted = () => new URLSearchParams(window.location.search).has('deleted')

/** Mã trong link đặt lại mật khẩu ở email, null khi trang không mở từ link đó. */
export const readResetToken = () => new URLSearchParams(window.location.search).get('reset')

export class InvalidTokenError extends Error {}

interface AuthError {
  code?: string
  status?: number
}

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'Email hoặc mật khẩu chưa đúng.',
  INVALID_EMAIL: 'Email chưa đúng.',
  PASSWORD_TOO_SHORT: 'Mật khẩu cần ít nhất 8 ký tự.',
  PASSWORD_TOO_LONG: 'Mật khẩu dài tối đa 128 ký tự.',
  USER_ALREADY_EXISTS: 'Email này đã có tài khoản. Bạn hãy đăng nhập.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'Email này đã có tài khoản. Bạn hãy đăng nhập.',
  USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION: 'Người này đã là thành viên.',
  YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION: 'Lời mời này dành cho một email khác.',
  YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS: `Mỗi người làm chủ tối đa ${MAX_OWNED_ORGANIZATIONS} nhóm. Bạn xóa nhóm không dùng nữa rồi tạo lại.`,
  INVITATION_NOT_FOUND: 'Lời mời không còn hiệu lực.',
}

export function authErrorMessage({ code, status }: AuthError) {
  if (status === 429) return 'Bạn thử quá nhiều lần. Đợi một lát rồi thử lại.'
  return (code && MESSAGES[code]) || 'Chưa thực hiện được. Bạn thử lại sau.'
}

/** Đổi kiểu trả về { data, error } của Better Auth thành ném lỗi có câu tiếng Việt. */
export async function unwrap<T>(request: Promise<{ data: T; error: AuthError | null }>) {
  const { data, error } = await request.catch(() => {
    throw new Error('Chưa kết nối được máy chủ')
  })
  if (error) {
    const message = authErrorMessage(error)
    throw error.code === 'INVALID_TOKEN' ? new InvalidTokenError(message) : new Error(message)
  }
  return data as NonNullable<T>
}
