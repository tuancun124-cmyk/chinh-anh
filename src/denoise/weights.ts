/** Cỡ file AI khử nhiễu sau khi bung nén; bài thử so số này với file thật. */
export const MODEL_BYTES = 59_371_902

export const DAMAGED = 'The denoising model did not download cleanly. Try again.'

/**
 * Đọc file AI và đếm phần đã nhận. Không dùng `content-length`: máy chủ như
 * GitHub Pages nén file khi gửi, nên số đó là cỡ đã nén, còn phần đọc được ở
 * đây là cỡ đã bung, luôn lớn hơn.
 */
export async function readWeights(
  response: Response,
  onProgress: (fraction: number | null) => void,
  size = MODEL_BYTES,
): Promise<Uint8Array> {
  if (!response.body) {
    onProgress(null)
    const whole = new Uint8Array(await response.arrayBuffer())
    if (whole.length !== size) throw new Error(DAMAGED)
    return whole
  }
  const bytes = new Uint8Array(size)
  const reader = response.body.getReader()
  let at = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    if (at + value.length > size) {
      void reader.cancel().catch(() => {})
      throw new Error(DAMAGED)
    }
    bytes.set(value, at)
    at += value.length
    onProgress(at / size)
  }
  if (at !== size) throw new Error(DAMAGED)
  return bytes
}
