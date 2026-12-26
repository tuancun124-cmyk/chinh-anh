import { afterEach, describe, expect, it, vi } from 'vitest'
import { onPickerCancel } from './file-system'

afterEach(() => { vi.useRealTimers(); delete (globalThis as { window?: unknown }).window })

describe('onPickerCancel', () => {
  it('không bỏ ảnh đến chậm khi trình duyệt có sự kiện cancel (iPhone)', () => {
    vi.useFakeTimers()
    const win = new EventTarget()
    Object.assign(globalThis, { window: win })
    const input = Object.assign(new EventTarget(), { oncancel: null }) as unknown as HTMLInputElement
    const cancelled = vi.fn()
    onPickerCancel(input, cancelled)
    win.dispatchEvent(new Event('focus'))
    vi.advanceTimersByTime(60_000)
    expect(cancelled).toHaveBeenCalledTimes(0)
    input.dispatchEvent(new Event('cancel'))
    expect(cancelled).toHaveBeenCalledTimes(1)
  })
  it('vẫn dùng cách hẹn giờ ở trình duyệt cũ', () => {
    vi.useFakeTimers()
    const win = new EventTarget()
    Object.assign(globalThis, { window: win })
    const cancelled = vi.fn()
    onPickerCancel(new EventTarget() as unknown as HTMLInputElement, cancelled)
    win.dispatchEvent(new Event('focus'))
    vi.advanceTimersByTime(500)
    expect(cancelled).toHaveBeenCalledTimes(1)
  })
})
