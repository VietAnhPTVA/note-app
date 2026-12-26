/**
 * Mở hộp thoại. showModal tự focus nút đầu tiên nên autoFocus của React bị mất: hộp thoại có thanh
 * chọn ở đầu thì vòng focus nằm lại ở lựa chọn đầu, đè lên lựa chọn đang bật. Trả focus về ô nhập.
 */
export function openModal(element: HTMLDialogElement | null) {
  if (!element || element.open) return
  element.showModal()
  if (document.activeElement?.closest('.segmented')) {
    element.querySelector<HTMLElement>('input, textarea')?.focus()
  }
}
