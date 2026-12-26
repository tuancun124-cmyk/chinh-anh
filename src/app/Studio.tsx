import { lazy, Suspense } from 'react'
import { useStudio } from './studio-state'

const CollageStudio = lazy(() => import('../collage/CollageStudio').then((m) => ({ default: m.CollageStudio })))
const VideoStudio = lazy(() => import('../video/VideoStudio').then((m) => ({ default: m.VideoStudio })))

/** Chỉ tải mã của màn hình nào khi mở màn hình đó. */
export function Studio() {
  const open = useStudio((s) => s.open)
  if (!open) return null
  return <Suspense fallback={<div className="studio studio--loading" role="status">Đang mở…</div>}>{open === 'collage' ? <CollageStudio /> : <VideoStudio />}</Suspense>
}

export function StudioButtons({ className = 'button button--lg' }: { className?: string }) {
  const show = useStudio((s) => s.show)
  return (
    <>
      <button className={className} onClick={() => show('collage')}>Ghép ảnh</button>
      <button className={className} onClick={() => show('video')}>Chỉnh video</button>
    </>
  )
}
