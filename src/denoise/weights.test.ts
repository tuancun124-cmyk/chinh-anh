import { statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DAMAGED, MODEL_BYTES, readWeights } from './weights'
import { translate } from '../vi/translate'

const reply = (bytes: number, contentLength: number) =>
  new Response(new Uint8Array(bytes).fill(7), {
    headers: { 'content-encoding': 'gzip', 'content-length': String(contentLength) },
  })

describe('tải AI khử nhiễu', () => {
  it('cỡ ghi trong mã đúng bằng file phát hành', () => {
    expect(statSync('public/models/nafnet-w32-hiso-fp16.onnx').size).toBe(MODEL_BYTES)
  })

  it('nhận file khi máy chủ nén và báo cỡ nhỏ hơn', async () => {
    const seen: (number | null)[] = []
    const bytes = await readWeights(reply(1000, 900), (f) => seen.push(f), 1000)
    expect(bytes.length).toBe(1000)
    expect(bytes[999]).toBe(7)
    expect(seen[seen.length - 1]).toBe(1)
  })

  it('từ chối file thiếu hoặc thừa', async () => {
    await expect(readWeights(reply(999, 999), () => {}, 1000)).rejects.toThrow(DAMAGED)
    await expect(readWeights(reply(1001, 1001), () => {}, 1000)).rejects.toThrow(DAMAGED)
  })

  it('báo lỗi bằng tiếng Việt', () => {
    expect(translate(`Could not denoise — ${DAMAGED}`)).toBe(
      'Không khử nhiễu được — AI khử nhiễu tải về bị thiếu. Hãy thử lại.',
    )
  })
})
