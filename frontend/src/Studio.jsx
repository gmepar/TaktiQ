import { useEffect, useRef, useState } from 'react'
import {
  BellRing, Box, CheckCircle2, ChevronRight, CircuitBoard, Clock3, Cpu,
  Factory, LoaderCircle, MessageSquare, PackageCheck, X,
} from 'lucide-react'
import { gel, localized } from './content'
import Enclosure from './Enclosure'

function OrderDialog({ blueprint, close }) {
  const dialog = useRef(null)
  const [confirmed, setConfirmed] = useState(false)
  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])
  return <dialog ref={dialog} className="order-dialog" onCancel={close} aria-labelledby="dialog-title"
    onClick={event => { if (event.target === event.currentTarget) close() }}>
    <div className="dialog-body">
      <button onClick={close} className="icon-button absolute right-4 top-4" aria-label="დახურვა"><X size={18}/></button>
      {confirmed ? <CheckCircle2 size={35} className="green"/> : <Factory size={35} className="orange"/>}
      <h2 id="dialog-title">{confirmed ? 'დემო შეკვეთა დადასტურებულია' : 'შეკვეთის დადასტურება'}</h2>
      <p>{blueprint.device_name_ka} · {blueprint.sensors.length} სენსორი</p>
      <div className="my-4 flex flex-wrap items-center justify-between gap-2">
        <strong>{gel(blueprint.estimated_total_gel)}</strong>
        <span className="chip">{blueprint.delivery_hours} საათში მიწოდება</span>
      </div>
      <p className="muted">დემო რეჟიმში შეკვეთა საცდელია და საწარმოს არ ეგზავნება.</p>
      <div className="mt-6 flex justify-end gap-2">
        {!confirmed && <button className="secondary" onClick={close}>გაუქმება</button>}
        <button className="primary" onClick={confirmed ? close : () => setConfirmed(true)}>
          {confirmed ? 'დახურვა' : 'დადასტურება'}
        </button>
      </div>
    </div>
  </dialog>
}

export default function Studio({ blueprint, loading, sample, openChat }) {
  const [order, setOrder] = useState(false)
  if (!blueprint) return <div className="studio-empty flex h-full flex-col items-center justify-center text-center">
    <div className="empty-box"><Box size={40} strokeWidth={1.4}/></div>
    <h2>ჰარდვეარის სტუდია</h2>
    <p>ჩატში აღწერეთ დანადგარი და მიუთითეთ, რისი გაზომვა გსურთ. აქ ნახავთ სენსორებს, კორპუსსა და სავარაუდო ფასს.</p>
    <button className="primary" onClick={sample} disabled={loading}>
      {loading ? <LoaderCircle size={17} className="animate-spin"/> : <CircuitBoard size={17}/>}საცდელი ციკლონის მოდელი
    </button>
    <button className="text-link" onClick={openChat}><MessageSquare size={15}/>ჩატის გახსნა</button>
  </div>

  const { enclosure, sensors, estimated_total_gel, delivery_hours, trigger_rules_ka } = blueprint
  return <div className="studio mx-auto">
    <section className="surface blueprint">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1>{blueprint.device_name_ka}</h1>
        <span className="chip"><Cpu size={15}/>{blueprint.mcu}</span>
      </div>
      <p>{localized(blueprint.summary_ka)}</p>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><small>სავარაუდო ღირებულება</small><strong>{gel(estimated_total_gel)}</strong></div>
        <span className="delivery chip"><Clock3 size={14}/>{delivery_hours} საათში მიწოდება</span>
      </div>
    </section>
    <div className="specs">
      <section className="surface">
        <h2><CircuitBoard size={17}/>სენსორები</h2>
        <table>
          <thead><tr><th>მოდელი</th><th>დანიშნულება</th><th>ფასი</th></tr></thead>
          <tbody>{sensors.map((sensor, index) => <tr key={index}>
            <td>{sensor.name}</td><td>{localized(sensor.purpose_ka)}</td><td>{gel(sensor.price_gel)}</td>
          </tr>)}</tbody>
        </table>
      </section>
      <section className="surface">
        <h2><BellRing size={17}/>განგაშის წესები</h2>
        <ul>{trigger_rules_ka.map((rule, index) => <li key={index}>
          <span className="dot orange"/>{localized(rule)}
        </li>)}</ul>
      </section>
    </div>
    <Enclosure enclosure={enclosure} mcu={blueprint.mcu}/>
    <button className="primary order w-full" onClick={() => setOrder(true)}>
      <PackageCheck size={18}/>შეკვეთის დადასტურება / წარმოებაში გაშვება<ChevronRight size={17}/>
    </button>
    {order && <OrderDialog blueprint={blueprint} close={() => setOrder(false)}/>}
  </div>
}
