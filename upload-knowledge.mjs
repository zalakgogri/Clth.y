// One-time: uploads knowledge/clthy-about.txt to your Pinecone Assistant so the chatbot can answer from it.
// Run: node upload-knowledge.mjs   (reads PINECONE_API_KEY and PINECONE_ASSISTANT_NAME from .env)
import fs from 'node:fs'
try { process.loadEnvFile(new URL('./.env', import.meta.url)) } catch {}
const key = process.env.PINECONE_API_KEY
if (!key) { console.error('PINECONE_API_KEY is not set in .env. Run ./setup-secrets.sh first.'); process.exit(1) }
const name = process.env.PINECONE_ASSISTANT_NAME || 'truereligion'
const host = (process.env.PINECONE_ASSISTANT_HOST || 'prod-1-data.ke.pinecone.io').replace(/^https?:\/\//, '').replace(/\/+$/, '')
const file = new URL('./knowledge/clthy-about.txt', import.meta.url)
const form = new FormData()
form.append('file', new Blob([fs.readFileSync(file)], { type: 'text/plain' }), 'clthy-about.txt')
const res = await fetch(`https://${host}/assistant/files/${encodeURIComponent(name)}`, {
  method: 'POST', headers: { 'Api-Key': key, 'X-Pinecone-Api-Version': process.env.PINECONE_API_VERSION || '2025-04' }, body: form,
})
console.log('Upload status:', res.status)
console.log((await res.text()).slice(0, 400))
if (!res.ok) process.exit(1)
console.log('Done. Processing can take a minute before the assistant can use the file.')
