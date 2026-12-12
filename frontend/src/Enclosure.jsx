import { useState } from 'react'
import { Box, ExternalLink, Move3d, RotateCcw, Wifi } from 'lucide-react'

const formwright = 'https://formwright.axo.kz/'
const initialView = { tilt: 52, spin: -29 }

// Each side is hinged around the face of the case. All axes share the same scale.
function Model({ dimensions, mcu }) {
  const [view, setView] = useState(initialView)
  const [drag, setDrag] = useState(null)
  const [width, height, depth] = dimensions.match(/\d+(?:\.\d+)?/g)?.map(Number) ?? []
  const valid = width > 0 && height > 0 && depth > 0
  const size = valid ? [width, height, depth] : [85, 55, 35]
  const scale = 265 / Math.max(...size)
  const [x, y, z] = size.map(n => n * scale)

  function rotate(tilt, spin) {
    setView({ tilt: Math.max(-80, Math.min(80, tilt)), spin })
  }

  function start(event) {
    event.currentTarget.setPointerCapture(event.pointerId)
    setDrag({ x: event.clientX, y: event.clientY, ...view })
  }

  function move(event) {
    if (!drag) return
    rotate(drag.tilt + (drag.y - event.clientY) * 0.6, drag.spin + (event.clientX - drag.x) * 0.6)
  }

  function onKey(event) {
    const direction = { ArrowUp: [10, 0], ArrowDown: [-10, 0], ArrowLeft: [0, -10], ArrowRight: [0, 10] }[event.key]
    if (!direction) return
    event.preventDefault()
    rotate(view.tilt + direction[0], view.spin + direction[1])
  }

  return <div className="preview">
    <div className="model-stage" tabIndex={0} aria-label="კორპუსის ბრუნვა მაუსით ან ისრებით"
      onPointerDown={start} onPointerMove={move} onLostPointerCapture={() => setDrag(null)} onKeyDown={onKey}>
      <div className="housing" aria-hidden="true" style={{
        width: x, height: y,
        transform: 'rotateX(' + view.tilt + 'deg) rotateZ(' + view.spin + 'deg)',
      }}>
        <div className="lid" style={{ transform: 'translateZ(' + z / 2 + 'px)' }}>
          <div className="plate"><b>TaktiQ</b><span>{mcu}</span><Wifi size={19}/><i/></div>
          {[0, 1, 2, 3].map(index => <i key={index} className="screw"/>)}
        </div>
        {[0, 1, 2, 3].map(index => <div className="wall" key={index} style={{
          width: index % 2 ? y : x, height: z,
          transform: 'translate(-50%, -50%) rotateZ(' + index * 90 + 'deg) translateY(' +
            (index % 2 ? x : y) / 2 + 'px) rotateX(-90deg)',
        }}>
          {index === 0 && <div className="ports"><i/><i/><i/></div>}
          {index % 2 === 1 && <div className="ribs"/>}
        </div>)}
      </div>
    </div>
    <span className="model-hint"><Move3d size={15}/>მოსაბრუნებლად გადაათრიეთ</span>
    <button className="icon-button" aria-label="საწყისი კუთხის აღდგენა" title="საწყისი კუთხის აღდგენა" onClick={() => setView(initialView)}>
      <RotateCcw size={16}/>
    </button>
  </div>
}

export default function Enclosure({ enclosure, mcu }) {
  const [editor, setEditor] = useState(false)
  return <section className="surface enclosure">
    <h2><Box size={17}/>კორპუსის 3D მოდელი</h2>
    <p>{enclosure.material} · {enclosure.dimensions_mm.replace(/[xX]/g, ' × ')} მმ</p>
    <div className="modes">
      <button aria-pressed={!editor} onClick={() => setEditor(false)}>კორპუსი</button>
      <button aria-pressed={editor} onClick={() => setEditor(true)}>Formwright-ის რედაქტორი</button>
    </div>
    {!editor && <Model dimensions={enclosure.dimensions_mm} mcu={mcu}/>}
    <iframe hidden={!editor} loading="lazy" src={formwright} title="კორპუსის ინტერაქტიული 3D სტუდია" allowFullScreen/>
    <a className="secondary mt-4 w-full" href={formwright} target="_blank" rel="noopener noreferrer">
      გახსენი Formwright 3D სტუდიაში <ExternalLink size={15}/>
    </a>
  </section>
}
