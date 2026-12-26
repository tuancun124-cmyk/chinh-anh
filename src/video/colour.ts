import { Renderer } from '../editor/gpu/renderer'
import { createProgram, Uniforms } from '../editor/gpu/gl'
import { defaultEdits } from '../editor/edit-stack/defaults'
import type { EditState } from '../editor/edit-stack/types'
import { getLook } from '../editor/presets/catalogue'
import { getLut } from '../editor/presets/lutCache'

/**
 * Màu cho video. Bộ vẽ ảnh quá nặng để chạy từng khung hình, nên một bảng màu
 * mẫu đi qua nó đúng một lần, và video tra bảng kết quả. Nhờ vậy bộ màu trên
 * video ra đúng như trên ảnh.
 */
const N = 33

export interface ColourTable { data: Uint8Array; size: number }

let baker: { renderer: Renderer; flipped: boolean } | null = null

async function getBaker() {
  if (baker && !baker.renderer.lost) return baker
  const px = new Uint8ClampedArray(N * N * N * 4)
  for (let g = 0; g < N; g++)
    for (let b = 0; b < N; b++)
      for (let r = 0; r < N; r++) px.set([r, g, b].map((v) => Math.round((v * 255) / (N - 1))).concat(255), (g * N * N + b * N + r) * 4)
  const bitmap = await createImageBitmap(new ImageData(px, N * N, N), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  const renderer = new Renderer(typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(1, 1) : document.createElement('canvas'))
  renderer.setImage(bitmap)
  // Không chỉnh gì thì hàng đầu phải là xanh lá bằng 0; ngược lại nghĩa là đọc về bị lật.
  const flat = renderer.renderToPixels(N * N, N, defaultEdits(), null)
  baker = { renderer, flipped: flat[1] > 128 }
  return baker
}

export function releaseColour() {
  baker?.renderer.dispose({ loseContext: true })
  baker = null
}

/** Chỉ giữ phần chỉnh màu theo từng điểm; hạt, tối góc và làm nét không nằm vào bảng màu được. */
export function colourOnly(e: EditState): EditState {
  const base = defaultEdits()
  return {
    ...base, exposure: e.exposure, contrast: e.contrast, highlights: e.highlights, shadows: e.shadows, whites: e.whites, blacks: e.blacks,
    temperature: e.temperature, tint: e.tint, vibrance: e.vibrance, saturation: e.saturation, curves: e.curves, hsl: e.hsl, colorGrade: e.colorGrade, look: e.look,
  }
}

export async function bakeColour(edits: EditState): Promise<ColourTable> {
  const { renderer, flipped } = await getBaker()
  const e = colourOnly(edits)
  renderer.setLut(await getLut(e.look.id))
  const out = renderer.renderToPixels(N * N, N, e, getLook(e.look.id))
  const data = new Uint8Array(N * N * N * 4)
  for (let b = 0; b < N; b++)
    for (let g = 0; g < N; g++)
      for (let r = 0; r < N; r++) {
        const from = ((flipped ? N - 1 - g : g) * N * N + b * N + r) * 4
        data.set(out.subarray(from, from + 4), (b * N * N + g * N + r) * 4)
      }
  return { data, size: N }
}

const VERT = `#version 300 es
in vec2 aPos;
out vec2 vUv;
uniform mat3 uUv;
void main() { vUv = (uUv * vec3(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5, 1.0)).xy; gl_Position = vec4(aPos, 0.0, 1.0); }`

const FRAG = `#version 300 es
precision highp float;
precision highp sampler3D;
in vec2 vUv;
out vec4 frag;
uniform sampler2D uFrame;
uniform sampler3D uLut;
uniform vec2 uTexel;
uniform float uSmooth;
uniform float uSharp;

float skin(vec3 c) {
  float y = dot(c, vec3(0.299, 0.587, 0.114));
  vec2 k = vec2(0.713 * (c.r - y), 0.564 * (c.b - y));
  return (1.0 - smoothstep(0.045, 0.095, distance(k, vec2(0.085, -0.055)))) * smoothstep(0.12, 0.3, y);
}

void main() {
  vec3 c = texture(uFrame, vUv).rgb;
  if (uSmooth > 0.0) {
    float s = skin(c) * uSmooth;
    if (s > 0.01) {
      vec3 sum = c; float total = 1.0;
      for (int ring = 1; ring <= 3; ring++)
        for (int i = 0; i < 8; i++) {
          float a = (float(i) + 0.5 * float(ring)) * 0.7853982;
          vec3 p = texture(uFrame, vUv + vec2(cos(a), sin(a)) * uTexel * float(ring)).rgb;
          vec3 d = p - c;
          float w = exp(-dot(d, d) * 260.0) / float(ring);
          sum += p * w; total += w;
        }
      c = mix(c, sum / total, s);
    }
  }
  if (uSharp > 0.0) {
    vec2 t = uTexel * 0.6;
    vec3 n = (texture(uFrame, vUv + vec2(t.x, 0.0)).rgb + texture(uFrame, vUv - vec2(t.x, 0.0)).rgb + texture(uFrame, vUv + vec2(0.0, t.y)).rgb + texture(uFrame, vUv - vec2(0.0, t.y)).rgb) * 0.25;
    c = clamp(c + (c - n) * uSharp * 1.6, 0.0, 1.0);
  }
  frag = vec4(texture(uLut, c * ${(N - 1).toFixed(1)} / ${N.toFixed(1)} + ${(0.5 / N).toFixed(8)}).rgb, 1.0);
}`

/** Vẽ một khung hình video đã chỉnh màu ra canvas riêng. */
export class FramePainter {
  readonly canvas: HTMLCanvasElement
  private gl: WebGL2RenderingContext
  private program: WebGLProgram
  private u: Uniforms
  private frame: WebGLTexture
  private lut: WebGLTexture

  constructor() {
    this.canvas = document.createElement('canvas')
    const gl = this.canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true })
    if (!gl) throw new Error('trình duyệt không có WebGL2')
    this.gl = gl
    this.program = createProgram(gl, VERT, FRAG)
    this.u = new Uniforms(gl, this.program)
    const quad = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, quad)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    const at = gl.getAttribLocation(this.program, 'aPos')
    gl.enableVertexAttribArray(at)
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0)
    this.frame = gl.createTexture()!
    this.lut = gl.createTexture()!
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.frame)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
  }

  setColour(t: ColourTable) {
    const gl = this.gl
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_3D, this.lut)
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, t.size, t.size, t.size, 0, gl.RGBA, gl.UNSIGNED_BYTE, t.data)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_3D, k, v)
  }

  draw(video: HTMLVideoElement, turn: number, flip: boolean, longEdge: number, smooth: number, sharp: number): HTMLCanvasElement {
    const gl = this.gl
    const vw = video.videoWidth
    const vh = video.videoHeight
    const [w, h] = turn % 2 ? [vh, vw] : [vw, vh]
    const k = Math.min(1, longEdge / Math.max(w, h))
    const W = Math.max(2, Math.round(w * k))
    const H = Math.max(2, Math.round(h * k))
    if (this.canvas.width !== W) this.canvas.width = W
    if (this.canvas.height !== H) this.canvas.height = H
    gl.viewport(0, 0, W, H)
    gl.useProgram(this.program)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.frame)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video)
    // Từ khung ra về khung gốc: xoay ngược quanh tâm, theo cột.
    const [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][((turn % 4) + 4) % 4]
    const f = flip ? -1 : 1
    this.u.mat3('uUv', new Float32Array([c * f, -s * f, 0, s, c, 0, 0.5 - 0.5 * (c * f + s), 0.5 - 0.5 * (-s * f + c), 1]) as never)
    this.u.i('uFrame', 0)
    this.u.i('uLut', 1)
    // Bán kính mịn theo cỡ khung, để 720p và 4K mịn như nhau.
    const reach = Math.max(vw, vh) / 700
    this.u.v2('uTexel', reach / vw, reach / vh)
    this.u.f('uSmooth', smooth / 100)
    this.u.f('uSharp', sharp / 100)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    return this.canvas
  }

  get lost() { return this.gl.isContextLost() }

  dispose() { this.gl.getExtension('WEBGL_lose_context')?.loseContext() }
}
