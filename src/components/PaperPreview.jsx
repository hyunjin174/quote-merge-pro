import { useEffect, useRef, useState } from 'react'

// A4(210mm) 미리보기를 컨테이너 폭에 맞춰 축소 — 인쇄 시에는 원래 크기(1:1)로 출력
const PAPER_WIDTH = 794 // 210mm @96dpi
const PADDING = 36

export default function PaperPreview({ children }) {
  const wrapRef = useRef(null)
  const [zoom, setZoom] = useState(1)

  useEffect(() => {
    const wrap = wrapRef.current
    if (!wrap) return
    const calc = () => {
      const avail = wrap.clientWidth - PADDING
      if (avail > 0) setZoom(Math.min(1, Math.max(0.3, Math.round((avail / PAPER_WIDTH) * 1000) / 1000)))
    }
    calc()
    const ro = new ResizeObserver(calc)
    ro.observe(wrap)
    return () => ro.disconnect()
  }, [])

  return (
    <div className="paper-wrap" ref={wrapRef}>
      <div style={{ zoom }} className="paper-zoom">
        {children}
      </div>
    </div>
  )
}
