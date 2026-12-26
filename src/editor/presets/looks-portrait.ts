import type { LookConfig } from './types'

/**
 * Bộ màu cho ảnh người và selfie. Theo cùng ba quy tắc của `looks.ts`: tăng
 * màu thì phải nhả ở vùng sáng, giữ màu da quanh 20–45°, các dải màu chồng nhau.
 */
export const PORTRAIT_LOOKS: LookConfig[] = [
  {
    id: 'clear-skin',
    name: 'Trong trẻo',
    blurb: 'Sáng, sạch, da hồng nhẹ. Hợp ảnh trong nhà và ngày râm.',
    group: 'selfie',
    color: {
      saturation: 1.02,
      satRolloff: 0.5,
      hueBands: [
        { hue: 26, width: 60, shift: -3, sat: 0.92, lum: 1.05 },
        { hue: 55, width: 50, sat: 0.85, lum: 1.03 },
        { hue: 205, width: 80, sat: 1.05, lum: 1.03 },
      ],
      highlightTint: [0.004, 0.004, 0.012],
      shadowTint: [0.006, 0.004, 0.01],
    },
    toneCurve: [{ x: 0, y: 0.02 }, { x: 0.25, y: 0.29 }, { x: 0.6, y: 0.67 }, { x: 0.85, y: 0.91 }, { x: 1, y: 1 }],
    grain: { amount: 0, size: 40, shadowBias: 0.5 },
    defaultStrength: 85,
  },
  {
    id: 'rose-milk',
    name: 'Hồng sữa',
    blurb: 'Tông hồng kem mềm, tương phản nhẹ, da mịn màng.',
    group: 'selfie',
    color: {
      saturation: 0.96,
      satRolloff: 0.5,
      hueBands: [
        { hue: 26, width: 60, shift: -5, sat: 0.95, lum: 1.04 },
        { hue: 345, width: 60, sat: 1.1, lum: 1.03 },
        { hue: 110, width: 90, sat: 0.75, lum: 1.04 },
      ],
      highlightTint: [0.02, 0.004, 0.01],
      shadowTint: [0.018, 0.006, 0.014],
    },
    toneCurve: [{ x: 0, y: 0.045 }, { x: 0.25, y: 0.29 }, { x: 0.6, y: 0.65 }, { x: 0.88, y: 0.91 }, { x: 1, y: 0.985 }],
    grain: { amount: 0, size: 40, shadowBias: 0.5 },
    defaultStrength: 85,
  },
  {
    id: 'morning-sun',
    name: 'Nắng sớm',
    blurb: 'Vàng ấm như nắng đầu ngày, da khỏe, vùng tối vẫn sạch.',
    group: 'selfie',
    color: {
      saturation: 1.08,
      satRolloff: 0.5,
      hueBands: [
        { hue: 30, width: 60, shift: 2, sat: 1.0, lum: 1.03 },
        { hue: 52, width: 50, sat: 1.1, lum: 1.03 },
        { hue: 120, width: 90, shift: -8, sat: 0.9 },
        { hue: 220, width: 80, sat: 0.88 },
      ],
      highlightTint: [0.026, 0.012, -0.014],
      shadowTint: [0.006, 0.0, 0.002],
    },
    toneCurve: [{ x: 0, y: 0.01 }, { x: 0.25, y: 0.25 }, { x: 0.6, y: 0.64 }, { x: 0.86, y: 0.9 }, { x: 1, y: 0.99 }],
    grain: { amount: 0, size: 40, shadowBias: 0.5 },
    defaultStrength: 85,
  },
  {
    id: 'cafe',
    name: 'Quán cà phê',
    blurb: 'Nâu trầm, xanh lá dịu, ấm cúng. Hợp ảnh trong quán.',
    group: 'selfie',
    color: {
      saturation: 0.88,
      satRolloff: 0.4,
      hueBands: [
        { hue: 28, width: 64, shift: 2, sat: 1.02 },
        { hue: 115, width: 90, shift: -12, sat: 0.6, lum: 0.96 },
        { hue: 215, width: 90, sat: 0.7 },
      ],
      highlightTint: [0.016, 0.008, -0.01],
      shadowTint: [0.014, 0.006, -0.004],
    },
    toneCurve: [{ x: 0, y: 0.03 }, { x: 0.25, y: 0.23 }, { x: 0.6, y: 0.62 }, { x: 0.86, y: 0.87 }, { x: 1, y: 0.965 }],
    grain: { amount: 8, size: 45, shadowBias: 0.6 },
    defaultStrength: 85,
  },
  {
    id: 'blue-hour',
    name: 'Chiều xanh',
    blurb: 'Nền xanh mát, da vẫn ấm. Hợp ảnh ngoài trời, biển.',
    group: 'selfie',
    color: {
      saturation: 1.0,
      satRolloff: 0.5,
      hueBands: [
        { hue: 28, width: 60, sat: 1.02, lum: 1.03 },
        { hue: 120, width: 90, shift: 14, sat: 0.82 },
        { hue: 210, width: 80, shift: -6, sat: 1.12, lum: 1.02 },
      ],
      highlightTint: [0.002, 0.006, 0.01],
      shadowTint: [-0.01, 0.006, 0.02],
    },
    toneCurve: [{ x: 0, y: 0.025 }, { x: 0.25, y: 0.25 }, { x: 0.6, y: 0.63 }, { x: 0.86, y: 0.89 }, { x: 1, y: 0.985 }],
    grain: { amount: 0, size: 40, shadowBias: 0.5 },
    defaultStrength: 85,
  },
  {
    id: 'city-night',
    name: 'Phố đêm',
    blurb: 'Bóng xanh, đèn ấm, tương phản vừa. Hợp ảnh chụp tối.',
    group: 'selfie',
    color: {
      saturation: 1.05,
      satRolloff: 0.5,
      hueBands: [
        { hue: 28, width: 60, sat: 0.98, lum: 1.03 },
        { hue: 60, width: 60, sat: 0.85 },
        { hue: 200, width: 90, sat: 1.1 },
      ],
      highlightTint: [0.014, 0.004, -0.006],
      shadowTint: [-0.008, 0.004, 0.024],
    },
    toneCurve: [{ x: 0, y: 0.01 }, { x: 0.22, y: 0.22 }, { x: 0.55, y: 0.6 }, { x: 0.85, y: 0.9 }, { x: 1, y: 0.99 }],
    grain: { amount: 6, size: 45, shadowBias: 0.7 },
    defaultStrength: 85,
  },
]
