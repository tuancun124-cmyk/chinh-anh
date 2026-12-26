/// <reference lib="webworker" />

import * as ort from 'onnxruntime-web/wasm'
import { analyse, apply, type Analysis, type BeautyAmounts } from './core'
import { decodeFaces, FACE_INPUT, type Point, type YunetOutput } from './faces'
import { faceFrame } from './frame'

/** Tìm mặt và làm đẹp, ngoài luồng chính để giao diện không khựng. */

type Request =
  | { kind: 'detect'; id: number; modelUrl: string; rgba: Uint8ClampedArray }
  | {
      kind: 'apply'
      id: number
      key: string
      amounts: BeautyAmounts
      /** Vắng khi bên gọi đoán rằng mặt này đã được phân tích rồi. */
      pixels?: { rgba: Uint8ClampedArray; width: number; height: number; points: Point[] }
    }

let session: Promise<ort.InferenceSession> | null = null

function load(url: string) {
  if (!session) {
    ort.env.wasm.numThreads = 1
    ort.env.logLevel = 'error'
    const attempt = ort.InferenceSession.create(url, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' })
    attempt.catch(() => { if (session === attempt) session = null })
    session = attempt
  }
  return session
}

interface Kept {
  rgba: Uint8ClampedArray
  width: number
  height: number
  analysis: Analysis | null
}
/** Mặt đã phân tích, để kéo thanh chỉ phải trộn lại. Giới hạn theo dung lượng ảnh, vì iPhone ít RAM. */
const kept = new Map<string, Kept>()
const KEEP_BYTES = 64 * 1024 * 1024

function keep(key: string, face: Kept) {
  kept.set(key, face)
  let bytes = 0
  for (const f of kept.values()) bytes += f.rgba.length
  for (const [k, f] of kept) {
    if (bytes <= KEEP_BYTES || k === key) break
    bytes -= f.rgba.length
    kept.delete(k)
  }
}

self.addEventListener('message', async (event: MessageEvent<Request>) => {
  const request = event.data
  const { id } = request
  try {
    if (request.kind === 'detect') {
      const model = await load(request.modelUrl)
      const n = FACE_INPUT * FACE_INPUT
      const input = new Float32Array(3 * n)
      for (let i = 0; i < n; i++) {
        input[i] = request.rgba[i * 4 + 2]
        input[n + i] = request.rgba[i * 4 + 1]
        input[2 * n + i] = request.rgba[i * 4]
      }
      const out = await model.run({ [model.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, FACE_INPUT, FACE_INPUT]) })
      self.postMessage({ id, ok: true, faces: decodeFaces(out as unknown as YunetOutput) })
      return
    }

    let face = kept.get(request.key)
    if (!face) {
      if (!request.pixels) {
        self.postMessage({ id, ok: true, missing: true })
        return
      }
      const { rgba, width, height, points } = request.pixels
      const frame = faceFrame(points)
      face = { rgba, width, height, analysis: frame && analyse(rgba, width, height, frame) }
      keep(request.key, face)
    }
    const data = face.analysis ? apply(face.rgba, face.width, face.height, face.analysis, request.amounts) : null
    self.postMessage({ id, ok: true, data }, data ? [data.buffer] : [])
  } catch (err) {
    self.postMessage({ id, ok: false, error: err instanceof Error ? err.message : 'không làm đẹp được' })
  }
})
