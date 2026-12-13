import { useEffect, useRef, useState } from 'react'
import {
  ArrowUp, ArrowUpRight, ChevronRight, Lightbulb, SquarePen,
} from 'lucide-react'
import { localized, scenarios } from './content'
import Logo from './Logo'

function Welcome({ launch, level }) {
  return <div className="welcome m-auto w-full shrink-0 text-center">
    <Logo level={level} size="large"/>
    <h1>დასვით კითხვა დანადგარებსა და ზარალზე</h1>
    <p>AI აანალიზებს ცოცხალ ტელემეტრიას, გაჩერების მიზეზებსა და ფინანსურ დანაკარგებს ლარებში</p>
    <div className="starters mx-auto grid max-w-xl grid-cols-2 gap-3">
      {scenarios.map(({ icon: Icon, card }, index) => <button
        className="starter group" key={card} onClick={() => launch(index)}>
        <span className="mb-2 flex items-center justify-between">
          <span className="tile"><Icon size={16} /></span>
          <ArrowUpRight size={16} className="starter-arrow transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"/>
        </span>
        {card}
      </button>)}
    </div>
  </div>
}

function Response({ message, openDashboard }) {
  const { result, offline } = message
  return <article className="answer">
    <div className="speaker flex items-center gap-2">{message.speaker ?? 'TaktiQ AI'}
      {offline && <small>დემო რეჟიმი</small>}
    </div>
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
  </article>
}

export default function Chat({ messages, loading, send, launch, resetChat, openDashboard, level, tools }) {
  const [text, setText] = useState('')
  const input = useRef(null)
  const feed = useRef(null)

  useEffect(() => {
    if (messages.length) {
      feed.current.scrollTo({ top: feed.current.scrollHeight, behavior: 'smooth' })
    }
  }, [messages, loading])

  function submit(event) {
    event.preventDefault()
    if (!text.trim() || loading) return
    send(text)
    setText('')
    input.current.focus()
  }

  function newChat() {
    resetChat()
    setText('')
    input.current.focus()
  }

  return <section className="chat flex flex-col h-full justify-between min-h-0 min-w-0">
    <header className="pane-header">
      <h2 className="flex items-center gap-2.5"><Logo level={level}/>AI ასისტენტი</h2>
      {tools}
      <button className="new-chat icon-button" onClick={newChat} disabled={loading}
        title="ახალი ჩატი" aria-label="ახალი ჩატი"><SquarePen size={17}/></button>
    </header>
    <div className="chat-scroll flex min-h-0 flex-1 flex-col overflow-y-auto" ref={feed}>
      {!messages.length ? <Welcome launch={launch} level={level}/> :
        <div className="chat-feed mx-auto flex w-full flex-col gap-6" aria-live="polite">
          {messages.map((message, index) => message.prompt
            ? <div className="prompt" key={index}>{message.prompt}</div>
            : <Response key={index} {...{ message, openDashboard }}/>)}
          {loading && <div role="status" className="loading">
            <span className="speaker flex items-center gap-2">პასუხს ვამზადებ…</span>
            <i/><i/><i/>
          </div>}
        </div>}
    </div>
    <form onSubmit={submit} className="composer mt-auto w-full shrink-0">
      <div className="input-box flex items-end gap-2">
        <textarea ref={input} value={text} rows={1} aria-label="შეტყობინება"
          placeholder="დასვით კითხვა დანადგარებზე, რისკებსა ან დანაკარგებზე…"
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
