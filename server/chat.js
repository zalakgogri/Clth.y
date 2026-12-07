// Chatbot backed by a Pinecone Assistant. The API key stays on the server; the browser only talks to /api/chat.
const HOST = () => (process.env.PINECONE_ASSISTANT_HOST || 'prod-1-data.ke.pinecone.io').replace(/^https?:\/\//, '').replace(/\/+$/, '')
const NAME = () => process.env.PINECONE_ASSISTANT_NAME || 'clthy'

export const chatConfigured = () => !!process.env.PINECONE_API_KEY

const MAX_TURNS = 10, MAX_CHARS = 800

export function cleanMessages(input) {
  if (!Array.isArray(input)) return null
  const msgs = input
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .map((m) => ({ role: m.role, content: m.content.trim().slice(0, MAX_CHARS) }))
    .slice(-MAX_TURNS)
  while (msgs.length && msgs[0].role !== 'user') msgs.shift() // a conversation must start with the visitor
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return null
  return msgs
}

// Greetings get a fixed greeting back and never reach Pinecone. Checked on the whole message only,
// so "hi, which photos do I need?" still goes to the assistant.
const GREETINGS = [
  [/^h+i+( there)?$|^hiya$|^hii+$/, 'Hi!'],
  [/^h+e+l+o+w?( there)?$|^helo+$|^hallo$/, 'Hello!'],
  [/^h+e+y+( there)?$|^heya$|^hay$/, 'Hey!'],
  [/^yo+$/, 'Hey!'],
  [/^hola$/, 'Hola!'],
  [/^namaste$|^namaskar$|^namaskaram$/, 'Namaste!'],
  [/^howdy$/, 'Howdy!'],
  [/^greetings$/, 'Greetings!'],
  [/^good (morning|afternoon|evening)( to you)?$/, (m) => `Good ${m[1]}!`],
  [/^gm$/, 'Good morning!'],
  [/^good night$|^gn$/, 'Good night!'],
  [/^(wa+s+u+p+|whaz+up|whats ?up|wazz?up|sup)$|^how (are|r) (you|u)( doing| today)?$|^hows it going$|^how do you do$/, 'Good, and you?'],
  // Answers to "wassup" / "how are you": nudge the visitor to ask something.
  [/^((i am|im|i m|am|doing|im doing|i am doing|all|pretty|very|really|so|just) )*(good|great|fine|well|awesome|amazing|excellent|fantastic|nice|wonderful|super)( thanks| thank you| too| and you| and u)?$|^not bad$/, 'Ask questions'],
  [/^(bye|bye bye|goodbye|good bye|see you|see ya|cya)( later| soon)?$/, 'Goodbye!'],
]
export function smallTalk(text) {
  const t = String(text || '').toLowerCase().replace(/['\u2019]/g, '').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim()
  if (!t) return null
  for (const [re, reply] of GREETINGS) {
    const m = t.match(re)
    if (m) return typeof reply === 'function' ? reply(m) : reply
  }
  return null
}

export async function chatReply(messages) {
  if (!chatConfigured()) throw Object.assign(new Error('The chat assistant is not set up yet.'), { status: 503, code: 'chat_not_configured' })
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), 30000)
  let res
  try {
    res = await fetch(`https://${HOST()}/assistant/chat/${encodeURIComponent(NAME())}`, {
      method: 'POST',
      signal: ctl.signal,
      headers: { 'Api-Key': process.env.PINECONE_API_KEY, 'Content-Type': 'application/json', 'X-Pinecone-Api-Version': process.env.PINECONE_API_VERSION || '2025-04' },
      body: JSON.stringify({ messages, stream: false }),
    })
  } catch (e) {
    throw Object.assign(new Error(e?.name === 'AbortError' ? 'The assistant took too long to answer. Please try again.' : 'Could not reach the assistant. Please try again.'), { status: 504, code: 'chat_unreachable' })
  } finally { clearTimeout(timer) }
  if (!res.ok) {
    const detail = (await res.text().catch(() => '')).slice(0, 300)
    console.error('[chat] pinecone', res.status, detail)
    const msg = res.status === 401 || res.status === 403 ? 'The chat assistant is not authorised. The site owner needs to check the Pinecone key.'
      : res.status === 404 ? 'The chat assistant was not found. The site owner needs to check its name.'
      : res.status === 429 ? 'The assistant is busy. Please try again in a moment.' : 'The assistant could not answer right now.'
    throw Object.assign(new Error(msg), { status: res.status === 429 ? 429 : 502, code: 'chat_upstream' })
  }
  const data = await res.json()
  const reply = String(data?.message?.content || '').trim()
  if (!reply) throw Object.assign(new Error('The assistant sent an empty answer. Please rephrase and try again.'), { status: 502, code: 'chat_empty' })
  const sources = [...new Set((data.citations || []).flatMap((c) => (c.references || []).map((r) => r?.file?.name)).filter(Boolean))].slice(0, 3)
  // Help-file-only mode: an answer with no citation did not come from the uploaded FAQ, so it is never shown.
  if (!sources.length) return { reply: 'I am unaware of it.', sources: [] }
  return { reply, sources }
}
