import { globSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

const readAll = (pattern: string) =>
  globSync(pattern).map((file) => ({ file, text: readFileSync(file, 'utf8') }))

/** Tên class viết thẳng trong `className`, kể cả khi chọn giữa hai chuỗi bằng `? :`. */
const readClassNames = (code: string) =>
  Array.from(code.matchAll(/className=(?:"([^"]*)"|\{([^{}`]*)\})/g))
    .flatMap(([, plain, choice]) =>
      plain === undefined ? Array.from(choice.matchAll(/[?:] '([^']*)'/g), ([, names]) => names) : [plain],
    )
    .flatMap((names) => names.split(/\s+/).filter(Boolean))

// Xóa nhầm CSS còn dùng thì trang mất layout mà các test khác vẫn qua. Test này đọc file nên nằm ở
// nhóm chạy bằng Node, cùng với backend.
it('class nào dùng trong giao diện cũng có trong CSS', () => {
  const css = readAll('src/*.css')
    .map(({ text }) => text)
    .join('\n')
  const defined = new Set(Array.from(css.matchAll(/\.([a-z][\w-]*)/gi), ([, name]) => name))
  const missing = readAll('src/**/*.tsx')
    .filter(({ file }) => !file.endsWith('.test.tsx'))
    .flatMap(({ file, text }) =>
      readClassNames(text)
        .filter((name) => !defined.has(name))
        .map((name) => `${file}: ${name}`),
    )
  expect(missing).toEqual([])
})
