/**
 * Tốc độ chạy AI đo được trên chính máy này, tính bằng giây cho mỗi triệu điểm
 * ảnh. Con số viết sẵn đo trên máy khác nên không dùng để hứa với người dùng.
 */
export type ModelKind = 'denoise' | 'upscale-webgpu' | 'upscale-wasm'

const KEY = (kind: ModelKind) => `chinh-anh.speed.${kind}`

export function rememberSpeed(kind: ModelKind, seconds: number, megapixels: number): void {
  const rate = seconds / megapixels
  if (!Number.isFinite(rate) || rate <= 0) return
  try {
    localStorage.setItem(KEY(kind), rate.toPrecision(4))
  } catch {
    // Không nhớ được thì lần sau đo lại.
  }
}

/** Số giây dự kiến, hoặc null khi máy này chưa chạy lần nào. */
export function expectedSeconds(kind: ModelKind, megapixels: number): number | null {
  try {
    const rate = Number(localStorage.getItem(KEY(kind)))
    return rate > 0 && Number.isFinite(rate) ? Math.max(1, rate * megapixels) : null
  } catch {
    return null
  }
}

/**
 * Còn bao lâu, tính từ hai lần báo tiến độ. Null khi chưa đủ để đoán: ô đầu
 * tiên luôn chậm hơn vì máy còn dựng model.
 */
export function remainingSeconds(from: { at: number; fraction: number }, now: { at: number; fraction: number }): number | null {
  const gained = now.fraction - from.fraction
  if (gained <= 0 || now.fraction >= 1) return null
  return ((now.at - from.at) / 1000 / gained) * (1 - now.fraction)
}
