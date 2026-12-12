import { useEffect, useRef, useState } from 'react'
import {
  ArrowUp, ArrowUpRight, ChartNoAxesCombined, ChevronRight, Cpu, Lightbulb,
  Sparkles, SquarePen, WandSparkles,
} from 'lucide-react'
import { gel, localized, scenarios } from './content'
import Orb from './Orb'

const modes = [
  ['auto', 'ავტო', WandSparkles],
  ['builder', 'სენსორის შექმნა', Cpu],
  ['analytics', 'ანალიტიკა', ChartNoAxesCombined],
]

function Welcome({ launch }) {
  return <div className="welcome m-auto w-full shrink-0 text-center">
    <Orb/>
    <h1>გამარჯობა, მე ვარ <span>TaktiQ AI</span></h1>
    <p>— რა შევქმნათ ან გავაანალიზოთ დღეს?</p>
    <div className="starters mx-auto grid max-w-xl grid-cols-2 gap-3">
      {scenarios.map(({ icon: Icon, card, color }, index) => <button
        className="starter group" key={card} onClick={() => launch(index)}>
        <span className="mb-2 flex items-center justify-between">
          <span className={'tile ' + color}><Icon size={18} /></span>
          <ArrowUpRight size={16} className="starter-arrow transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"/>
        </span>
        {card}
      </button>)}
    </div>
  </div>
}

function Response({ message, displayBlueprint, openDashboard }) {
  const { mode, result, offline } = message
  return <article className="answer">
    <div className="speaker flex items-center gap-2"><Sparkles size={17}/> TaktiQ AI
      {offline && <small>დემო რეჟიმი</small>}
    </div>
    {mode === 'builder' ? <div className="chat-blueprint">
      <h3 className="flex items-center gap-2"><Cpu size={18}/>{result.device_name_ka}</h3>
      <p>{localized(result.summary_ka)}</p>
      <div className="flex flex-wrap gap-2">
        <span className="chip">{result.sensors.length} სენსორი</span>
        <span className="chip">{gel(result.estimated_total_gel)}</span>
        <span className="chip">{result.delivery_hours} საათში მიწოდება</span>
      </div>
      <button className="text-link" onClick={() => displayBlueprint(result)}>
        გახსენი სტუდიაში <ChevronRight size={15}/>
      </button>
    </div> : <>
      <p>{localized(result.answer_ka)}</p>
      <div className="my-3 flex flex-wrap gap-2">
        {result.highlights.map((item, index) => <span key={index} className="chip">{localized(item)}</span>)}
      </div>
      <div className="recommendation">
        <h3 className="flex items-center gap-2"><Lightbulb size={16}/>რეკომენდაცია</h3>
        <p>{localized(result.recommendation_ka)}</p>
      </div>
      <button className="text-link" onClick={openDashboard}>
        ნახე ლაივ დეშბორდი <ChevronRight size={15}/>
      </button>
    </>}
  </article>
}

export default function Chat({ messages, loading, send, launch, displayBlueprint, resetChat, openDashboard, visible }) {
  const [text, setText] = useState('')
  const [mode, setMode] = useState('auto')
  const input = useRef(null)
  const feed = useRef(null)

  useEffect(() => {
    if (visible && messages.length) {
      feed.current.scrollTo({ top: feed.current.scrollHeight, behavior: 'smooth' })
    }
  }, [messages, loading, visible])

  if (!visible) return null

  function submit(event) {
    event.preventDefault()
    if (!text.trim() || loading) return
    send(text, mode)
    setText('')
    input.current.focus()
  }

  function newChat() {
    resetChat()
    setText('')
    setMode('auto')
    input.current.focus()
  }

  return <section className="chat flex flex-col h-full justify-between min-h-0 min-w-0">
    <header className="pane-header">
      <h2 className="flex items-center gap-2.5"><Sparkles size={18}/>AI სამუშაო სივრცე</h2>
      <button className="new-chat icon-button ml-auto" onClick={newChat} disabled={loading}
        title="ახალი ჩატი" aria-label="ახალი ჩატი"><SquarePen size={17}/></button>
    </header>
    <div className="chat-scroll flex min-h-0 flex-1 flex-col overflow-y-auto" ref={feed}>
      {!messages.length ? <Welcome launch={launch}/> :
        <div className="chat-feed mx-auto flex w-full flex-col gap-6" aria-live="polite">
          {messages.map((message, index) => message.prompt
            ? <div className="prompt" key={index}>{message.prompt}</div>
            : <Response key={index} {...{ message, displayBlueprint, openDashboard }}/>)}
          {loading && <div role="status" className="loading">
            <span className="speaker flex items-center gap-2"><Sparkles size={17}/>პასუხს ვამზადებ…</span>
            <i/><i/><i/>
          </div>}
        </div>}
    </div>
    <form onSubmit={submit} className="composer mt-auto w-full shrink-0">
      <div className="modes flex w-full" role="group" aria-label="პასუხის რეჟიმი">
        {modes.map(([id, label, Icon]) => <button type="button" key={id}
          aria-pressed={mode === id} onClick={() => setMode(id)}>
          <Icon size={14}/>{label}
        </button>)}
      </div>
      <div className="input-box flex items-end gap-2">
        <textarea ref={input} value={text} rows={1} aria-label="შეტყობინება"
          placeholder="აღწერეთ დანადგარი ან დასვით კითხვა…"
          onChange={event => setText(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) submit(event)
          }}/>
        <button type="submit" className="send" aria-label="გაგზავნა" title="გაგზავნა" disabled={!text.trim() || loading}>
          <ArrowUp size={21} strokeWidth={2.5}/>
        </button>
      </div>
    </form>
  </section>
}
