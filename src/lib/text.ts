/** Bỏ dấu tiếng Việt, giữ nguyên chữ hoa. */
export const removeAccents = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd').replaceAll('Đ', 'D')

/** Bỏ dấu để gõ "nop bao cao" vẫn ra "Nộp báo cáo". */
const simplify = (text: string) => removeAccents(text).toLowerCase()

/** Mọi từ khóa đều có trong nội dung, không cần đúng thứ tự. */
export function createTextFilter(keywords: string) {
  const words = simplify(keywords).split(/\s+/).filter(Boolean)
  return (parts: string[]) => {
    const text = simplify(parts.join(' '))
    return words.every((word) => text.includes(word))
  }
}

/** Viết hoa chữ cái đầu câu. */
export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
