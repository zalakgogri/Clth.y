import { useEffect, useRef, useState } from 'react'
import { MessageCircle, X, Send, Loader2 } from 'lucide-react'

const STARTERS = ['Who founded Estée Lauder?', 'Which brands does the company own?', 'How did the company grow?']

// Floating help chat. Shows only when the server has the Pinecone assistant configured.
export default function ChatWidget() {
  const [enabled, setEnabled] = useState(false)
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState([]) // {role, content, sources?}
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const endRef = useRef(null)

  useEffect(() => {
    fetch('/api/health').then((r) => r.json()).then((h) => setEnabled(!!h.chatConfigured)).catch(() => setEnabled(false))
  }, [])
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [msgs, busy, open])

  if (!enabled) return null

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
        <div role="dialog" aria-label="CLTH.Y assistant" className="w-[min(92vw,380px)] h-[min(70vh,540px)] bg-white hairline rounded-3xl shadow-2xl flex flex-col overflow-hidden">
          <div className="bg-wine text-cream px-5 py-4 flex items-center justify-between">
            <div><p className="font-semibold leading-tight">Ask CLTH.Y</p><p className="text-xs text-cream/70">Answers come only from the Estée Lauder document</p></div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close chat" className="p-1 rounded-full hover:bg-white/10"><X size={18} /></button>
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-cream/40" aria-live="polite">
            {msgs.length === 0 && (
              <div>
                <p className="text-sm text-bronze">Hi! I answer questions using the Estée Lauder document only. Try one:</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {STARTERS.map((s) => <button key={s} type="button" onClick={() => ask(s)} className="text-xs border border-subtle-border bg-white rounded-full px-3 py-1.5 text-wine hover:border-wine">{s}</button>)}
                </div>
              </div>
            )}
            {msgs.map((m, i) => (
              <div key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap ${m.role === 'user' ? 'bg-wine text-cream' : 'bg-white border border-subtle-border text-charcoal'}`}>
                  {m.content}
                  {m.sources?.length > 0 && <p className="mt-2 text-[11px] text-bronze">Source: {m.sources.join(', ')}</p>}
                </div>
              </div>
            ))}
            {busy && <div className="flex items-center gap-2 text-xs text-bronze"><Loader2 size={14} className="animate-spin" /> Thinking…</div>}
            {error && <p className="text-xs text-red-800">{error}</p>}
            <div ref={endRef} />
          </div>
          <form onSubmit={(e) => { e.preventDefault(); ask(text) }} className="p-3 border-t border-subtle-border flex gap-2 bg-white">
            <label className="flex-1"><span className="sr-only">Your question</span>
              <input value={text} onChange={(e) => setText(e.target.value)} maxLength={800} placeholder="Type your question…" className="w-full bg-cream border border-subtle-border rounded-full px-4 py-2.5 text-sm focus:outline-none focus:border-wine" />
            </label>
            <button type="submit" disabled={busy || !text.trim()} aria-label="Send" className="w-10 h-10 shrink-0 rounded-full bg-wine text-cream flex items-center justify-center disabled:opacity-50"><Send size={16} /></button>
          </form>
        </div>
      )}
      <button type="button" onClick={() => setOpen((o) => !o)} aria-label={open ? 'Close chat' : 'Open chat'} className="w-14 h-14 rounded-full bg-wine text-cream shadow-xl flex items-center justify-center hover:scale-105 transition-transform">
        {open ? <X size={22} /> : <MessageCircle size={22} />}
      </button>
    </div>
  )
}
