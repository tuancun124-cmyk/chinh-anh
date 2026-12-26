import { useEffect } from 'react'
import { useEditor } from '../editor/edit-stack/store'
import { getTool, type ToolId } from '../editor/tools/registry'
import { canOpenDirectories, pickDirectory, pickFiles } from '../io/file-system'
import { launch, ONE_TAP, useMenu } from './phone/menu'
import { useStudio } from './studio-state'
import { Glyph, type GlyphName } from './ui/glyphs'
import { IconSparkle } from './ui/icons'

const QUICK: { id: string; label: string; glyph?: GlyphName; tool?: ToolId }[] = [
  { id: ONE_TAP, label: 'Đẹp 1 chạm' },
  { id: 'upscale', label: 'Phóng nét', tool: 'upscale' },
  { id: 'heal', label: 'Xóa vật', glyph: 'erase' },
  { id: 'reshape', label: 'Nắn dáng', tool: 'reshape' },
  { id: 'makeup', label: 'Trang điểm', glyph: 'lips' },
  { id: 'looks', label: 'Bộ lọc', tool: 'looks' },
  { id: 'denoise', label: 'Khử nhiễu', glyph: 'noise' },
  { id: 'text', label: 'Chữ', tool: 'decor' },
]

function QuickIcon({ glyph, tool }: { glyph?: GlyphName; tool?: ToolId }) {
  if (glyph) return <Glyph name={glyph} size={26} />
  const Icon = tool && getTool(tool)?.Icon
  return Icon ? <Icon size={26} /> : <IconSparkle size={26} />
}

/** Trang chủ kiểu EPIK: chọn việc trước, chọn ảnh sau. */
export function Home({ phone }: { phone: boolean }) {
  const openFiles = useEditor((s) => s.openFiles)
  const show = useStudio((s) => s.show)

  const open = async (pending: string | null) => {
    useMenu.setState({ pending: null })
    const files = await pickFiles()
    if (!files.length) return
    useMenu.setState({ pending })
    await openFiles(files)
  }

  return (
    <div className="home">
      <h1 className="home__title">{phone ? 'Bạn muốn làm gì?' : 'Thả ảnh vào đây, hoặc chọn việc muốn làm'}</h1>
      <div className="home__quick">
        {QUICK.map(({ id, label, ...icon }) => (
          <button key={id} className="home__tool" onClick={() => void open(id)}>
            <span className="home__tile"><QuickIcon {...icon} /></span>
            <span>{label}</span>
          </button>
        ))}
      </div>
      <div className="home__main">
        <button className="button button--accent home__button home__button--photo" onClick={() => void open(null)}>
          <Glyph name="photo" size={20} />Chỉnh ảnh
        </button>
        <button className="button home__button" onClick={() => show('video')}><Glyph name="video" size={20} />Chỉnh video</button>
        <button className="button home__button" onClick={() => show('collage')}><Glyph name="collage" size={20} />Ghép ảnh</button>
        {!phone && (
          <button
            className="button home__button" title={canOpenDirectories() ? undefined : 'Your browser will ask for the files instead'}
            onClick={() => void pickDirectory().then((files) => openFiles(files, { replace: true }))}
          >
            Open a folder
          </button>
        )}
      </div>
      <p className="home__note">Ảnh được xử lý ngay trên máy của bạn, không gửi đi đâu.</p>
    </div>
  )
}

/** Mở công cụ đã chọn ở trang chủ khi ảnh vừa hiện. */
export function usePendingTool() {
  const frameId = useEditor((s) => s.photo?.frameId)
  useEffect(() => {
    const { pending } = useMenu.getState()
    if (!frameId || !pending) return
    useMenu.setState({ pending: null })
    launch(pending)
  }, [frameId])
}
