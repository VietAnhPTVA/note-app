import { useEffect, useState, type RefObject } from 'react'

/** `area` là khung cuộn chứa phần tử, `margin` để báo sớm trước khi cuộn tới. */
export function useInView(
  target: RefObject<Element | null>,
  area?: RefObject<Element | null>,
  margin = '0px',
) {
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => setInView(entries[entries.length - 1].isIntersecting),
      { root: area?.current, rootMargin: margin },
    )
    observer.observe(target.current!)
    return () => observer.disconnect()
  }, [target, area, margin])
  return inView
}
