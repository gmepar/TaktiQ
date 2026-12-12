import { useEffect, useRef } from 'react'

// Nested, gently twisting rings form a luminous mesh around the assistant.
export default function Orb() {
  const canvas = useRef(null)
  useEffect(() => {
    const node = canvas.current
    const brush = node.getContext('2d')
    if (!brush) return
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let frame
    let lastFrame = -100
    function render(time) {
      if (!reduced.matches) frame = requestAnimationFrame(render)
      if (time - lastFrame < 42) return
      lastFrame = time
      const phase = time * 0.00034
      brush.clearRect(0, 0, 540, 420)
      brush.globalCompositeOperation = 'lighter'
      for (let layer = 0; layer < 70; layer++) {
        const t = layer / 69
        const angle = t * 3.4 + 0.1 * Math.sin(phase)
        const tilt = 0.72 + 0.24 * Math.sin(5.5 * t + phase)
        const ca = Math.cos(angle)
        const sa = Math.sin(angle)
        const intensity = 0.4 + 0.6 * Math.pow(Math.cos(t * 7.4 + phase * 0.4), 2)
        brush.beginPath()
        const points = []
        for (let i = 0; i <= 180; i++) {
          const a = i * Math.PI / 90
          const r = 151 + 21 * Math.sin(3 * a + t * 6.4 + phase) + 9 * Math.cos(2 * a - phase)
          const x = Math.cos(a) * r
          const y = Math.sin(a) * r * tilt + 32 * Math.cos(2 * a + t * 5.3 + phase)
          const px = 270 + (x * ca - y * sa) * 1.07
          const py = 210 + (x * sa + y * ca) * 0.96
          brush.lineTo(px, py)
          if (i % 2 === layer % 2) points.push([px, py])
        }
        brush.strokeStyle = 'rgba(255, 87, 19, ' + (0.25 * intensity) + ')'
        brush.lineWidth = 1.15
        brush.stroke()
        brush.fillStyle = 'rgba(255, 123, 47, ' + intensity + ')'
        for (const [x, y] of points) brush.fillRect(x, y, 1.85, 1.85)
      }
    }
    render(0)
    return () => cancelAnimationFrame(frame)
  }, [])
  return <div className="orb" aria-hidden="true"><canvas ref={canvas} width="540" height="420"/></div>
}
