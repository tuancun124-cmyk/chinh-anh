import type { BatchItem } from '../io/batch-export'
import { decodeFile } from '../io/decode'
import { developSource } from '../io/develop'
import { uprightSize } from '../editor/gpu/transform'
import { exportLayoutFor, renderToBlob } from '../io/export'
import { applyOrientationTransform } from '../io/orient'

/** Đủ nét cho một ô, mà chín ảnh vẫn vừa bộ nhớ điện thoại. */
const EDGE = 2000

/** Ảnh từ máy, xoay đúng chiều và thu nhỏ. */
export async function photoFromFile(file: File): Promise<ImageBitmap> {
  const { bitmap, meta } = await decodeFile(file)
  const up = uprightSize(bitmap.width, bitmap.height, meta.orientation)
  const k = Math.min(1, EDGE / Math.max(up.width, up.height))
  const canvas = new OffscreenCanvas(Math.max(1, Math.round(up.width * k)), Math.max(1, Math.round(up.height * k)))
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.scale(canvas.width / up.width, canvas.height / up.height)
  applyOrientationTransform(ctx, meta.orientation, up.width, up.height)
  ctx.drawImage(bitmap, 0, 0)
  bitmap.close()
  return canvas.transferToImageBitmap()
}

/** Ảnh đang mở trong app, đã áp mọi chỉnh sửa. */
export async function photoFromFrame(item: BatchItem): Promise<ImageBitmap> {
  const edits = { ...item.edits, upscale: 1 as const, aiDenoise: 0 }
  const decoded = await developSource(item.file.file, edits.raw)
  try {
    const layout = exportLayoutFor(decoded.meta, edits, EDGE)
    const { blob } = await renderToBlob({
      source: decoded.bitmap, native: decoded.bitmap, meta: decoded.meta, edits, frame: layout,
      width: layout.width, height: layout.height, settings: { format: 'jpeg', quality: 95, maxEdge: EDGE }, frameId: item.frameId,
    })
    if (!blob) throw new Error('không dựng được ảnh đã chỉnh')
    return await createImageBitmap(blob)
  } finally {
    decoded.bitmap.close()
  }
}
