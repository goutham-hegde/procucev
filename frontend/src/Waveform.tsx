import { useEffect, useRef } from 'react'

const BAR = 3
const GAP = 3
const STEP_MS = 45

/**
 * The voice drawing itself: one bar per ~45 ms, newest on the right, older bars fading out.
 * Calls onLevel (0 to 1) every frame so the microphone button can breathe with the voice.
 */
export default function Waveform({
  analyser,
  onLevel,
}: {
  analyser: AnalyserNode | null
  onLevel?: (level: number) => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const levels = useRef<number[]>([])

  useEffect(() => {
    const el = canvas.current
    if (!el) return
    const ctx = el.getContext('2d')
    if (!ctx) return
    const style = getComputedStyle(el)
    const live = style.getPropertyValue('--wave-live').trim() || '#0a7050'
    const quiet = style.getPropertyValue('--wave-quiet').trim() || '#c9d6cf'

    let width = 0
    let height = 0
    const resize = () => {
      const ratio = window.devicePixelRatio || 1
      width = el.clientWidth
      height = el.clientHeight
      el.width = Math.round(width * ratio)
      el.height = Math.round(height * ratio)
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    }
    resize()
    const observer = new ResizeObserver(() => {
      resize()
      draw()
    })
    observer.observe(el)

    const samples = analyser ? new Uint8Array(analyser.fftSize) : null
    let frame = 0
    let last = 0

    function draw() {
      ctx!.clearRect(0, 0, width, height)
      const count = Math.floor((width + GAP) / (BAR + GAP))
      const mid = height / 2
      for (let i = 0; i < count; i++) {
        const age = count - 1 - i
        const level = analyser ? (levels.current[levels.current.length - 1 - age] ?? 0) : 0
        const h = Math.max(BAR, level * (height - 6))
        ctx!.globalAlpha = analyser ? 0.25 + 0.75 * (i / count) : 1
        ctx!.fillStyle = analyser && level > 0.02 ? live : quiet
        const x = i * (BAR + GAP)
        ctx!.beginPath()
        ctx!.roundRect(x, mid - h / 2, BAR, h, BAR / 2)
        ctx!.fill()
      }
      ctx!.globalAlpha = 1
    }

    function tick(now: number) {
      if (analyser && samples) {
        analyser.getByteTimeDomainData(samples)
        let sum = 0
        for (const v of samples) sum += ((v - 128) / 128) ** 2
        const level = Math.min(1, Math.sqrt(sum / samples.length) * 4.5)
        onLevel?.(level)
        if (now - last >= STEP_MS) {
          last = now
          levels.current.push(level)
          if (levels.current.length > 400) levels.current.splice(0, 200)
          draw()
        }
        frame = requestAnimationFrame(tick)
      }
    }

    levels.current = []
    draw()
    if (analyser) frame = requestAnimationFrame(tick)
    else onLevel?.(0)

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [analyser, onLevel])

  return <canvas ref={canvas} className="waveform" aria-hidden="true" />
}
