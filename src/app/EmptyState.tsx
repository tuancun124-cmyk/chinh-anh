import { useEffect, useState } from 'react'
import { useEditor } from '../editor/edit-stack/store'
import { Home } from './Home'
import { useIsPhone } from './phone/useLayoutMode'
import { pickFiles } from '../io/file-system'
import * as db from '../storage/indexeddb'
import { keptPhotos, restorePhoto } from '../storage/photos'
import { IconCross } from './ui/icons'

export function EmptyState({ dragging }: { dragging: boolean }) {
  const recents = useEditor((s) => s.recents)
  const refreshRecents = useEditor((s) => s.refreshRecents)
  const clearRecents = useEditor((s) => s.clearRecents)
  const removeRecent = useEditor((s) => s.removeRecent)
  const openFiles = useEditor((s) => s.openFiles)
  const phone = useIsPhone()
  const toast = useEditor((s) => s.toast)

  const [thumbs, setThumbs] = useState<Record<string, string>>({})

  /*
   * Trên điện thoại chỉ hiện ảnh mở lại được thật: trình duyệt ở đó không giữ
   * được lối vào file, nên phải có bản sao cất trong máy.
   */
  const [kept, setKept] = useState<Set<string>>(new Set())
  useEffect(() => { void refreshRecents() }, [refreshRecents])
  useEffect(() => { void keptPhotos().then(setKept) }, [recents])
  const shown = phone ? recents.filter((r) => kept.has(db.photoIdentity(r.key)) && r.editCount > 0) : recents

  useEffect(() => {
    let cancelled = false
    const urls: string[] = []

    void (async () => {
      const next: Record<string, string> = {}
      for (const recent of recents) {
        const stored = await db.loadThumb(recent.key)
        if (!stored) continue
        const url = URL.createObjectURL(stored.blob)
        urls.push(url)
        next[recent.key] = url
      }
      if (cancelled) {
        urls.forEach((u) => URL.revokeObjectURL(u))
        return
      }
      setThumbs(next)
    })()

    return () => {
      cancelled = true
      urls.forEach((u) => URL.revokeObjectURL(u))
    }
  }, [recents])

  /** Reopen from a stored handle, so a recent photo costs one permission click. */
  const reopen = async (key: string, name: string) => {
    const copy = await restorePhoto(key)
    if (copy) {
      await openFiles([{ file: copy }])
      return
    }
    const handle = await db.loadHandle(key)
    if (!handle) {
      toast(`Choose ${name} again — this browser cannot reopen it on its own`, 'error')
      void pickFiles().then(openFiles)
      return
    }

    try {
      const permission = await handle.requestPermission?.({ mode: 'read' })
      if (permission && permission !== 'granted') {
        toast('Permission declined', 'error')
        return
      }
      await openFiles([{ handle, file: await handle.getFile() }])
    } catch {
      toast(`${name} has moved or been renamed`, 'error')
    }
  }

  const remove = (key: string, name: string) => {
    if (window.confirm(`Bỏ ${name} và phần đã chỉnh khỏi app? Ảnh gốc trong máy vẫn còn.`)) void removeRecent(key)
  }

  return (
    <div className="empty" data-dragging={dragging || undefined}>
      <Home phone={phone} />

      {shown.length > 0 && (
        <section className="recents">
          <header className="recents__header">
            <span>{phone ? 'Đang làm dở' : 'Pick up where you left off'}</span>
            {!phone && <button className="link-button" onClick={() => void clearRecents()}>
              Clear
            </button>}
          </header>
          <ul className="recents__grid">
            {shown.map((recent) => (
              <li key={recent.key} className="recents__item">
                <button className="recent" onClick={() => void reopen(recent.key, recent.meta.name)}>
                  <span className="recent__thumb">
                    {thumbs[recent.key] ? <img src={thumbs[recent.key]} alt="" /> : null}
                  </span>
                  <span className="mono recent__name">{recent.meta.name}</span>
                  <span className="recent__meta">
                    {recent.editCount} edit{recent.editCount === 1 ? '' : 's'} · {relative(recent.updatedAt)}
                  </span>
                </button>
                {phone && (
                  <button className="recent__remove" onClick={() => remove(recent.key, recent.meta.name)} aria-label={`Bỏ ${recent.meta.name} khỏi danh sách`}>
                    <IconCross size={14} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

/** Recents read better as "yesterday" than as a timestamp. */
function relative(timestamp: number): string {
  const seconds = (Date.now() - timestamp) / 1000
  if (seconds < 90) return 'just now'
  if (seconds < 3600) return `${Math.round(seconds / 60)} min ago`
  if (seconds < 86_400) return `${Math.round(seconds / 3600)} h ago`
  if (seconds < 172_800) return 'yesterday'
  if (seconds < 604_800) return `${Math.round(seconds / 86_400)} days ago`
  if (seconds < 1_209_600) return 'last week'
  return new Date(timestamp).toLocaleDateString()
}
