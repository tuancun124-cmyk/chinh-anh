import { clearStore, developEvictionPlan, photoIdentity, samePhoto, tx } from './indexeddb'

/**
 * Bản sao của ảnh đang làm dở.
 *
 * iPhone không cho trang web mở lại một file đã chọn, nên nếu chỉ nhớ các
 * thông số chỉnh thì app bị đóng giữa chừng là phải tìm lại đúng ảnh cũ. Chỉ
 * cất khi ảnh đã có chỉnh sửa và trình duyệt không đưa được lối quay lại file.
 * Cùng một ảnh chọn lại với ngày giờ khác thì dùng chung một bản sao.
 */
const STORE_PHOTOS = 'photos'

export interface StoredPhoto {
  key: string
  name: string
  type: string
  lastModified: number
  blob: Blob
  bytes: number
  usedAt: number
}

export const MAX_PHOTOS = 12
export const MAX_PHOTO_BYTES = 400_000_000

/** Đã cất trong phiên này, để không chép lại ảnh ở mỗi lần kéo thanh. */
const kept = new Set<string>()
const idOf = photoIdentity

/** False nghĩa là máy không cho cất (hết chỗ, chế độ riêng tư). */
export async function keepPhoto(key: string, file: File): Promise<boolean> {
  const id = idOf(key)
  if (kept.has(id)) return true
  if (file.size > MAX_PHOTO_BYTES) return false
  kept.add(id)
  try {
    if (((await tx(STORE_PHOTOS, 'readonly', (s) => s.count(samePhoto(key)))) ?? 0) > 0) return true
    // Chép hẳn nội dung: file iPhone đưa cho trang web chỉ là file tạm.
    const blob = new Blob([await file.arrayBuffer()], { type: file.type })
    const record: StoredPhoto = { key, name: file.name, type: file.type, lastModified: file.lastModified, blob, bytes: file.size, usedAt: Date.now() }
    if ((await tx(STORE_PHOTOS, 'readwrite', (s) => s.put(record))) === null) throw new Error('not stored')
  } catch {
    kept.delete(id)
    return false
  }
  const all = (await tx<StoredPhoto[]>(STORE_PHOTOS, 'readonly', (s) => s.getAll())) ?? []
  for (const old of developEvictionPlan(all, key, { maxEntries: MAX_PHOTOS, maxBytes: MAX_PHOTO_BYTES })) await forgetPhoto(old)
  return true
}

/** Ảnh như lúc mới chọn. Ngày giờ lấy theo `key`, để khớp đúng bản chỉnh sửa được hỏi. */
export async function restorePhoto(key: string): Promise<File | null> {
  const r = (await tx<StoredPhoto[]>(STORE_PHOTOS, 'readonly', (s) => s.getAll(samePhoto(key), 1)))?.[0]
  if (!r) return null
  void tx(STORE_PHOTOS, 'readwrite', (s) => s.put({ ...r, usedAt: Date.now() }))
  return new File([r.blob], r.name, { type: r.type, lastModified: Number(key.slice(idOf(key).length)) || r.lastModified })
}

/** Những ảnh có bản sao, theo tên và cỡ (`photoIdentity`). */
export async function keptPhotos(): Promise<Set<string>> {
  const keys = (await tx<IDBValidKey[]>(STORE_PHOTOS, 'readonly', (s) => s.getAllKeys())) ?? []
  return new Set(keys.map((k) => idOf(String(k))))
}

export async function forgetPhoto(key: string): Promise<void> {
  kept.delete(idOf(key))
  await tx(STORE_PHOTOS, 'readwrite', (s) => s.delete(samePhoto(key)))
}

export async function clearPhotos(): Promise<void> {
  kept.clear()
  await clearStore(STORE_PHOTOS)
}
