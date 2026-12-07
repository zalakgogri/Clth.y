import { useEffect, useRef, useState } from 'react'
import { MessageCircle, X, Send, Sparkles } from 'lucide-react'

const STARTERS = ['What is a colour season?', 'Which photos do I need?', 'Which stores do you use?']
const GREETING = 'Hi! Do you have any question?'

const safe = { get: (k) => { try { return sessionStorage.getItem(k) } catch { return null } }, set: (k, v) => { try { sessionStorage.setItem(k, v) } catch { /* private mode */ } } }

// Floating help chat. Shows only when the server has the Pinecone assistant configured.
export default function ChatWidget() {
  const [enabled, setEnabled] = useState(false)
  const [open, setOpen] = useState(false)
  const [hello, setHello] = useState(false) // the little "Hi!" popup next to the button
  const [msgs, setMsgs] = useState([]) // {role, content, sources?}
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const endRef = useRef(null)

  useEffect(() => {
    fetch('/api/health').then((r) => r.json()).then((h) => setEnabled(!!h.chatConfigured)).catch(() => setEnabled(false))
  }, [])
  // Say hi once per visit, a moment after the page loads.
  useEffect(() => {
    if (!enabled || safe.get('clthy-chat-hello')) return
    const t = setTimeout(() => setHello(true), 1800)
    return () => clearTimeout(t)
  }, [enabled])
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [msgs, busy, open])

  if (!enabled) return null

  const dismissHello = () => { setHello(false); safe.set('clthy-chat-hello', '1') }
  const toggle = () => { dismissHello(); setOpen((o) => !o) }

  const ask = async (q) => {
    const content = q.trim()
    if (!content || busy) return
    const next = [...msgs, { role: 'user', content }]
    setMsgs(next); setText(''); setError(''); setBusy(true)
    try {
      const res = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: next.map(({ role, content }) => ({ role, content })) }) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || 'The assistant could not answer right now.')
      setMsgs([...next, { role: 'assistant', content: data.reply, sources: data.sources }])
    } catch (e) {
      setError(e.message)
    } finally { setBusy(false) }
  }

  return (
    <div className="no-print fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {open && (
        <div role="dialog" aria-label="CLTH.Y assistant" className="chat-rise w-[min(92vw,380px)] h-[min(72vh,560px)] bg-white rounded-3xl shadow-2xl ring-1 ring-black/5 flex flex-col overflow-hidden">
          <div className="relative px-5 py-4 text-cream flex items-center gap-3" style={{ background: 'linear-gradient(135deg, #3E1F47 0%, #6B2D6E 55%, #D2493A 130%)' }}>
            <span className="relative w-10 h-10 rounded-full bg-white/15 flex items-center justify-center shrink-0">
              <Sparkles size={18} />
              <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-400 ring-2 ring-wine" aria-hidden="true" />
            </span>
            <div className="flex-1 min-w-0">
              <p className="font-semibold leading-tight">Ask CLTH.Y</p>
              <p className="text-xs text-cream/75">Online · happy to help</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close chat" className="p-1.5 rounded-full hover:bg-white/15 transition-colors"><X size={18} /></button>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-gradient-to-b from-cream/70 to-white" aria-live="polite">
            <div className="chat-msg flex justify-start">
              <div className="max-w-[85%] rounded-2xl rounded-tl-md px-4 py-2.5 text-sm bg-white border border-subtle-border text-charcoal shadow-sm">
                <span className="chat-wave" aria-hidden="true">👋</span> {GREETING}
              </div>
            </div>
            {msgs.length === 0 && (
              <div className="chat-msg flex flex-wrap gap-2 pl-1" style={{ animationDelay: '0.25s' }}>
                {STARTERS.map((s) => <button key={s} type="button" onClick={() => ask(s)} className="text-xs border border-subtle-border bg-white rounded-full px-3.5 py-1.5 text-wine shadow-sm hover:border-wine hover:-translate-y-0.5 transition">{s}</button>)}
              </div>
            )}
            {msgs.map((m, i) => (
              <div key={i} className={`chat-msg flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] px-4 py-2.5 text-sm whitespace-pre-wrap shadow-sm ${m.role === 'user' ? 'bg-wine text-cream rounded-2xl rounded-br-md' : 'bg-white border border-subtle-border text-charcoal rounded-2xl rounded-tl-md'}`}>
                  {m.content}
                  {m.sources?.length > 0 && <p className="mt-2 text-[11px] text-bronze">Source: {m.sources.join(', ')}</p>}
                </div>
              </div>
            ))}
            {busy && (
              <div className="chat-msg flex justify-start" aria-label="Assistant is typing">
                <div className="bg-white border border-subtle-border rounded-2xl rounded-tl-md px-4 py-3 shadow-sm flex gap-1.5">
                  {[0, 1, 2].map((d) => <span key={d} className="chat-dot w-2 h-2 rounded-full bg-wine" style={{ animationDelay: `${d * 0.15}s` }} />)}
                </div>
              </div>
            )}
            {error && <p className="text-xs text-red-800">{error}</p>}
            <div ref={endRef} />
          </div>

          <form onSubmit={(e) => { e.preventDefault(); ask(text) }} className="p-3 border-t border-subtle-border flex gap-2 bg-white">
            <label className="flex-1"><span className="sr-only">Your question</span>
              <input value={text} onChange={(e) => setText(e.target.value)} maxLength={800} placeholder="Type your question…" className="w-full bg-cream border border-subtle-border rounded-full px-4 py-2.5 text-sm focus:outline-none focus:border-wine" />
            </label>
            <button type="submit" disabled={busy || !text.trim()} aria-label="Send" className="w-10 h-10 shrink-0 rounded-full bg-wine text-cream flex items-center justify-center disabled:opacity-40 hover:scale-105 transition-transform"><Send size={16} /></button>
          </form>
        </div>
      )}

      {!open && hello && (
        <div className="chat-pop relative max-w-[240px] bg-white rounded-2xl rounded-br-md shadow-xl ring-1 ring-black/5 pl-4 pr-9 py-3 text-sm text-charcoal">
          <button type="button" onClick={dismissHello} aria-label="Dismiss greeting" className="absolute top-2 right-2 p-1 rounded-full text-bronze hover:bg-cream"><X size={13} /></button>
          <button type="button" onClick={toggle} className="text-left font-medium">
            <span className="chat-wave" aria-hidden="true">👋</span> {GREETING}
          </button>
        </div>
      )}

      <div className="relative">
        {!open && <span className="chat-ring absolute inset-0 rounded-full bg-wine/40" aria-hidden="true" />}
        <button type="button" onClick={toggle} aria-label={open ? 'Close chat' : 'Open chat'} className="relative w-14 h-14 rounded-full text-cream shadow-xl flex items-center justify-center hover:scale-110 transition-transform" style={{ background: 'linear-gradient(135deg, #3E1F47, #6B2D6E)' }}>
          {open ? <X size={22} /> : <MessageCircle size={22} />}
        </button>
      </div>
    </div>
  )
}
