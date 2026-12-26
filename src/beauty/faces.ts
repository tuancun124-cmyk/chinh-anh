/**
 * Đọc kết quả của YuNet (OpenCV Zoo, MIT) thành danh sách mặt.
 *
 * Model nhận ảnh 640×640 (BGR, 0..255) và trả về ba lưới, bước 8/16/32. Mỗi ô
 * có điểm tin cậy, khung và 5 mốc: hai mắt, mũi, hai khóe miệng.
 */

export const FACE_INPUT = 640
const STRIDES = [8, 16, 32] as const
/** Thấp hơn mức này là nhận nhầm tay, hoa văn… nhiều hơn là thêm được mặt. */
const MIN_SCORE = 0.75
const NMS_IOU = 0.3
export const MAX_FACES = 12

export type Point = [number, number]

export interface Face {
  score: number
  /** Khung mặt: x, y, rộng, cao. */
  box: [number, number, number, number]
  /** Theo chiều người xem: mắt trái ảnh, mắt phải ảnh, mũi, khóe miệng trái ảnh, phải ảnh. */
  points: [Point, Point, Point, Point, Point]
}

export type YunetOutput = Record<string, { data: Float32Array | ArrayLike<number> }>

const unit = (v: number) => Math.min(1, Math.max(0, v))

export function decodeFaces(out: YunetOutput, minScore = MIN_SCORE): Face[] {
  const found: Face[] = []
  for (const s of STRIDES) {
    const cls = out[`cls_${s}`].data
    const obj = out[`obj_${s}`].data
    const bbox = out[`bbox_${s}`].data
    const kps = out[`kps_${s}`].data
    const cols = FACE_INPUT / s
    for (let i = 0; i < cols * cols; i++) {
      const score = Math.sqrt(unit(cls[i]) * unit(obj[i]))
      if (score < minScore) continue
      const c = i % cols
      const r = Math.floor(i / cols)
      const w = Math.exp(bbox[i * 4 + 2]) * s
      const h = Math.exp(bbox[i * 4 + 3]) * s
      const points = Array.from({ length: 5 }, (_, n): Point => [
        (kps[i * 10 + n * 2] + c) * s,
        (kps[i * 10 + n * 2 + 1] + r) * s,
      ]) as Face['points']
      found.push({ score, box: [(c + bbox[i * 4]) * s - w / 2, (r + bbox[i * 4 + 1]) * s - h / 2, w, h], points })
    }
  }
  found.sort((a, b) => b.score - a.score)
  const kept: Face[] = []
  for (const face of found) {
    if (kept.length >= MAX_FACES) break
    if (kept.every((k) => iou(k.box, face.box) <= NMS_IOU)) kept.push(face)
  }
  return kept
}

function iou(a: Face['box'], b: Face['box']): number {
  const w = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])
  const h = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1])
  if (w <= 0 || h <= 0) return 0
  return (w * h) / (a[2] * a[3] + b[2] * b[3] - w * h)
}

/** Dời các mốc qua một phép đổi tọa độ; khung không cần sau bước tìm. */
export function mapPoints(face: Face, to: (x: number, y: number) => Point): Point[] {
  return face.points.map(([x, y]) => to(x, y))
}
