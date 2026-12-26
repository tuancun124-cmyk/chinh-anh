import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => vi.unstubAllGlobals())

it('chạy lần lượt: lượt làm nét thứ hai chỉ gửi đi khi lượt đầu xong', async () => {
  const sent: string[] = []
  let reply: ((data: unknown) => void) | null = null
  class FakeWorker {
    addEventListener(_: string, fn: (e: { data: unknown }) => void) { reply = (data) => fn({ data }) }
    removeEventListener() {}
    terminate() {}
    postMessage(m: { id: string }) { sent.push(m.id) }
  }
  vi.stubGlobal('Worker', FakeWorker)
  vi.stubGlobal('self', { location: { href: 'http://localhost/' } })
  const { upscaleBitmap } = await import('./upscale')
  const bitmap = {} as ImageBitmap
  const first = upscaleBitmap(bitmap, 2)
  const second = upscaleBitmap(bitmap, 4)
  await vi.waitFor(() => expect(sent.length).toBe(1))
  await new Promise((r) => setTimeout(r, 20))
  expect(sent.length).toBe(1)
  // Lượt đầu lỗi cũng không được làm kẹt hàng đợi.
  reply!({ id: sent[0], ok: false, error: 'hỏng' })
  await expect(first).rejects.toThrow('hỏng')
  await vi.waitFor(() => expect(sent.length).toBe(2))
  reply!({ id: sent[1], ok: true, bitmap, backend: 'wasm' })
  expect((await second).bitmap).toBe(bitmap)
})
