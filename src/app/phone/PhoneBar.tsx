import { useEffect, useRef, useState } from 'react'
import { useEditor } from '../../editor/edit-stack/store'
import { pickFiles } from '../../io/file-system'
import { Glyph } from '../ui/glyphs'
import { IconDownload, IconMore } from '../ui/icons'
import { useStudio } from '../studio-state'
import { PhoneLibrary } from './PhoneLibrary'

/**
 * Thanh trên cùng: quay lại, tên ảnh (chạm để đổi ảnh), các việc ít dùng và Lưu.
 * Hoàn tác và làm lại nằm ở StageBar, ngay trên khay công cụ.
 */
export function PhoneBar() {
  const photo = useEditor((s) => s.photo)
  const dirty = useEditor((s) => s.dirty())
  const closePhoto = useEditor((s) => s.closePhoto)
  const setExportOpen = useEditor((s) => s.setExportOpen)
  const setExifOpen = useEditor((s) => s.setExifOpen)
  const setAboutOpen = useEditor((s) => s.setAboutOpen)
  const setResetOpen = useEditor((s) => s.setResetOpen)
  const copyLook = useEditor((s) => s.copyLook)
  const pasteLook = useEditor((s) => s.pasteLook)
  const hasClipboard = useEditor((s) => s.clipboard !== null)
  const openFiles = useEditor((s) => s.openFiles)
  const saveWork = useEditor((s) => s.saveWork)
  const showStudio = useStudio((s) => s.show)

  const [menuOpen, setMenuOpen] = useState(false)
  const [libraryOpen, setLibraryOpen] = useState(false)
  const frames = useEditor((s) => s.frames)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) return
    const onDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false)
    }
    window.addEventListener('pointerdown', onDown)
    return () => window.removeEventListener('pointerdown', onDown)
  }, [menuOpen])

  const meta = photo?.meta

  const run = (fn: () => void) => () => {
    setMenuOpen(false)
    fn()
  }

  const onSaveProject = () => {
    setMenuOpen(false)
    void saveWork('project')
  }

  const onSaveEdits = () => {
    setMenuOpen(false)
    void saveWork('json')
  }

  return (
    <header className="phone-bar">
      {photo && (
        <button className="icon-button icon-button--quiet" onClick={closePhoto} aria-label="Close this photo">
          <Glyph name="back" size={22} />
        </button>
      )}

      {/* The filename doubles as the way into the rest of the roll — there is
          no room for a filmstrip, and the name is already saying which of them
          you are looking at. */}
      <button
        className="phone-bar__name"
        onClick={() => setLibraryOpen(true)}
        disabled={frames.length < 2}
        aria-label={frames.length > 1 ? `${meta?.name ?? 'Photo'} — choose another photo` : undefined}
      >
        <span className="phone-bar__name-text">{meta?.name ?? 'Chỉnh ảnh'}</span>
        {frames.length > 1 && <span className="mono phone-bar__count">{frames.length}</span>}
      </button>

      <div className="phone-bar__menu" ref={menuRef}>
        <button
          className="icon-button icon-button--quiet"
          onClick={() => setMenuOpen((open) => !open)}
          aria-label="More"
          aria-expanded={menuOpen}
        >
          <IconMore />
        </button>

        {menuOpen && (
          <div className="menu" role="menu">
            <button className="menu__item" onClick={run(() => void pickFiles().then(openFiles))}>
              Add photos…
            </button>
            <button className="menu__item" onClick={run(() => showStudio('collage'))}>
              Ghép ảnh
            </button>
            <button className="menu__item" onClick={run(() => showStudio('video'))}>
              Chỉnh video
            </button>
            {photo && (
              <>
                <button className="menu__item menu__item--described" onClick={() => void onSaveProject()}>
                  <span className="menu__title">Save as 35mm project <span className="mono">.35mm</span></span>
                  <span className="menu__hint">Editable project in 35mm’s own format. Reopen it any time to keep editing.</span>
                </button>
                <button className="menu__item menu__item--described" onClick={() => void onSaveEdits()}>
                  <span className="menu__title">Save as edit preset <span className="mono">.json</span></span>
                  <span className="menu__hint">Your edits as a reusable preset, to apply to any photo in 35mm.</span>
                </button>
                <button className="menu__item" onClick={run(() => setExifOpen(true))}>
                  Photo info
                </button>
                <button className="menu__item" onClick={run(copyLook)} disabled={!dirty}>
                  Copy look
                </button>
                <button className="menu__item" onClick={run(pasteLook)} disabled={!hasClipboard}>
                  Paste look
                </button>
                <button className="menu__item" onClick={run(() => setResetOpen(true))} disabled={!dirty}>
                  Reset everything
                </button>
              </>
            )}
            <button className="menu__item" onClick={run(() => setAboutOpen(true))}>
              About 35mm
            </button>
          </div>
        )}
      </div>

      {photo && (
        <button className="button button--accent phone-bar__export" onClick={() => setExportOpen(true)} aria-label="Export this photo">
          <IconDownload />Lưu
        </button>
      )}
      {libraryOpen && <PhoneLibrary onClose={() => setLibraryOpen(false)} />}
    </header>
  )
}
