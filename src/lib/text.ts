/** Bỏ dấu để gõ "nop bao cao" vẫn ra "Nộp báo cáo". */
const simplify = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase()

/** Mọi từ khóa đều có trong nội dung, không cần đúng thứ tự. */
export function createTextFilter(keywords: string) {
  const words = simplify(keywords).split(/\s+/).filter(Boolean)
  return (parts: string[]) => {
    const text = simplify(parts.join(' '))
    return words.every((word) => text.includes(word))
  }
}
