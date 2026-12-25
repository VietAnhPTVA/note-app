interface Member {
  userId: string
  role: string
}

/**
 * Người nhận quyền chủ sở hữu khi `userId` xóa tài khoản: quản trị viên vào sớm nhất, không có thì
 * thành viên vào sớm nhất. Đã có chủ sở hữu khác thì trả về người đó. `members` xếp theo ngày vào.
 */
export function findSuccessor<T extends Member>(members: T[], userId: string) {
  const others = members.filter((member) => member.userId !== userId)
  return (
    others.find((member) => member.role === 'owner') ??
    others.find((member) => member.role === 'admin') ??
    others[0]
  )
}
