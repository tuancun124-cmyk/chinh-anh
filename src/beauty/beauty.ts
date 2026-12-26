import { storedToUpright, uprightToStored } from '../editor/gpu/transform'
import { swapsAxes, type Orientation } from '../io/exif'
import type { Patch, Rect } from '../retouch/heal'
import type { BeautyAmounts } from './amounts'
import { FACE_INPUT, mapPoints, type Face, type Point } from './faces'
import { faceFrame, faceRect } from './frame'

export { hasBeauty, NO_BEAUTY, type BeautyAmounts } from './amounts'

/**
 * Làm đẹp trong chuỗi chỉnh ảnh: chạy sau xóa vết, trước mọi chỉnh màu.
 *
 * Chỉnh sửa chỉ lưu năm con số. Mặt được tìm lại từ chính ảnh, nên chép sang
 * ảnh khác thì ảnh đó tự tìm mặt của nó, và ảnh xuất ra được xử lý ở đủ cỡ.
 */

/** 5 mốc của một mặt, theo tỉ lệ 0..1 của ảnh như đang lưu (chưa xoay theo EXIF). */
export type FacePoints = Point[]

/** Nhỏ hơn mức này thì mặt chỉ vài chục pixel, làm đẹp chỉ tổ nhòe. */
const MIN_EYES_PX = 14

/** Bị thay bởi yêu cầu mới hơn trước khi tới lượt. Không phải lỗi. */
export class Superseded extends Error {}

let worker: Worker | null = null
let next = 1
const pending = new Map<number, { resolve: (v: never) => void; reject: (e: Error) => void }>()

function call<T>(message: Record<string, unknown>, transfer: Transferable[] = []): Promise<T> {
  if (!worker) {
    worker = new Worker(new URL('./beauty-worker.ts', import.meta.url), { type: 'module' })
    worker.addEventListener('message', ({ data }) => {
      const job = pending.get(data.id)
      if (!job) return
      pending.delete(data.id)
      if (data.ok) job.resolve(data as never)
      else job.reject(new Error(data.error))
    })
    worker.addEventListener('error', () => {
      for (const job of pending.values()) job.reject(new Error('bộ làm đẹp đã dừng'))
      pending.clear()
      worker?.terminate()
      worker = null
    })
  }
  const id = next++
  return new Promise<T>((resolve, reject) => {
    pending.set(id, { resolve, reject })
    worker!.postMessage({ ...message, id }, transfer)
  })
}

/* ── tìm mặt ── */

const faceCache = new Map<string, Promise<FacePoints[]>>()

export function facesFor(source: ImageBitmap, orientation: Orientation, frameKey: string): Promise<FacePoints[]> {
  const hit = faceCache.get(frameKey)
  if (hit) return hit
  const work = detect(source, orientation)
  faceCache.set(frameKey, work)
  work.catch(() => faceCache.delete(frameKey))
  while (faceCache.size > 24) faceCache.delete(faceCache.keys().next().value!)
  return work
}

async function detect(source: ImageBitmap, orientation: Orientation): Promise<FacePoints[]> {
  const scale = FACE_INPUT / Math.max(source.width, source.height)
  const w = Math.max(1, Math.round(source.width * scale))
  const h = Math.max(1, Math.round(source.height * scale))
  const canvas = new OffscreenCanvas(w, h)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('trình duyệt không có canvas 2D')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, 0, 0, w, h)
  const stored = ctx.getImageData(0, 0, w, h).data

  // Model chỉ nhận mặt đứng thẳng, nên xoay về đúng chiều nhìn rồi mới đưa vào.
  const uw = swapsAxes(orientation) ? h : w
  const uh = swapsAxes(orientation) ? w : h
  const rgba = new Uint8ClampedArray(FACE_INPUT * FACE_INPUT * 4)
  for (let y = 0; y < uh; y++)
    for (let x = 0; x < uw; x++) {
      const [su, sv] = uprightToStored((x + 0.5) / uw, (y + 0.5) / uh, orientation)
      const from = (Math.min(h - 1, Math.floor(sv * h)) * w + Math.min(w - 1, Math.floor(su * w))) * 4
      const to = (y * FACE_INPUT + x) * 4
      rgba[to] = stored[from]; rgba[to + 1] = stored[from + 1]; rgba[to + 2] = stored[from + 2]; rgba[to + 3] = 255
    }
  const modelUrl = new URL('models/yunet.onnx', new URL(import.meta.env.BASE_URL, self.location.href)).href
  const { faces } = await call<{ faces: Face[] }>({ kind: 'detect', modelUrl, rgba }, [rgba.buffer])
  return faces.map((face) => mapPoints(face, (x, y) => uprightToStored(x / uw, y / uh, orientation)))
}

/** Các mốc theo chiều nhìn, để vẽ hay để báo cho người dùng. */
export const facesUpright = (faces: FacePoints[], orientation: Orientation): FacePoints[] =>
  faces.map((f) => f.map(([u, v]) => storedToUpright(u, v, orientation)))

/* ── làm đẹp ── */

let queue: Promise<unknown> = Promise.resolve()

/**
 * Mảng ảnh đã làm đẹp cho từng mặt, theo pixel của `source`. Chạy lần lượt;
 * yêu cầu đã cũ khi tới lượt thì bỏ, nên kéo nhanh không dồn đống.
 */
export function beautyPatches(options: {
  source: ImageBitmap
  orientation: Orientation
  amounts: BeautyAmounts
  frameKey: string
  /** Dấu của những gì nằm dưới lớp làm đẹp: ảnh, cỡ và các vết đã xóa. */
  under: string
  read: (rect: Rect, over: Patch[]) => Uint8ClampedArray
  isCurrent?: () => boolean
}): Promise<Patch[]> {
  const run = queue.then(() => make(options))
  queue = run.catch(() => {})
  return run
}

async function make({ source, orientation, amounts, frameKey, under, read, isCurrent }: Parameters<typeof beautyPatches>[0]) {
  const check = () => { if (isCurrent && !isCurrent()) throw new Superseded() }
  check()
  const faces = await facesFor(source, orientation, frameKey)
  const patches: Patch[] = []
  for (let i = 0; i < faces.length; i++) {
    check()
    const points = faces[i].map(([u, v]): Point => [u * source.width, v * source.height])
    const frame = faceFrame(points)
    if (!frame || frame.d < MIN_EYES_PX) continue
    const box = faceRect(frame)
    const rect = {
      x0: Math.max(0, Math.floor(box.x0)),
      y0: Math.max(0, Math.floor(box.y0)),
      x1: Math.min(source.width, Math.ceil(box.x1)),
      y1: Math.min(source.height, Math.ceil(box.y1)),
    }
    const width = rect.x1 - rect.x0
    const height = rect.y1 - rect.y0
    if (width < 8 || height < 8) continue
    // Hai mặt chồng lên nhau: mặt sau đọc kết quả của mặt trước, nên phụ thuộc mức chỉnh.
    const overlaps = patches.some((p) => p.x < rect.x1 && p.x + p.width > rect.x0 && p.y < rect.y1 && p.y + p.height > rect.y0)
    const key = `${under}|${i}${overlaps ? JSON.stringify(amounts) : ''}`
    let result = await call<{ data?: Uint8ClampedArray | null; missing?: boolean }>({ kind: 'apply', key, amounts })
    if (result.missing) {
      const rgba = read(rect, patches)
      const local = points.map(([x, y]): Point => [x - rect.x0, y - rect.y0])
      result = await call({ kind: 'apply', key, amounts, pixels: { rgba, width, height, points: local } }, [rgba.buffer])
    }
    if (result.data) patches.push({ x: rect.x0, y: rect.y0, width, height, data: result.data as Patch['data'] })
  }
  return patches
}
