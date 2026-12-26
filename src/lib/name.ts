// Có cả cách viết không dấu. Bỏ qua họ hay dùng làm tên như Mai, Hà, An để không cắt nhầm "Mai Anh".
const SURNAMES = new Set(
  (
    'nguyễn nguyen trần tran lê le phạm pham hoàng hoang huỳnh huynh phan vũ vu võ vo đặng dang ' +
    'bùi bui đỗ do hồ ho ngô ngo dương duong lý ly đinh dinh trịnh trinh đoàn doan lương luong trương truong'
  ).split(' '),
)
const MIDDLE_NAMES = new Set(['văn', 'van', 'thị', 'thi'])

/** Tên để gọi: "Phạm Trần Việt Anh" là "Việt Anh", "Nguyễn Văn An" là "An". Không rõ họ thì giữ nguyên. */
export function getCallName(fullName: string) {
  const words = fullName.normalize('NFC').trim().split(/\s+/)
  if (words.length < 2 || !SURNAMES.has(words[0].toLowerCase())) return words.join(' ')
  const given = words.slice(1).slice(-2)
  return (given.length > 1 && MIDDLE_NAMES.has(given[0].toLowerCase()) ? given.slice(1) : given).join(' ')
}
