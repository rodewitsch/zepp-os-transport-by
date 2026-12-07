// ===========================================================
// transport-by.app NDJSON → JSON relay
// DigitalOcean Functions, Node.js web action
//
// Вход (POST, JSON):  { "path": "GetScoreboard", "payload": { ... } }
// Выход (JSON):       { "status": 200, "items": [ {...}, {...} ] }
//
// Нужен потому, что API отдаёт NDJSON, а side-service Zepp сам
// парсит JSON-ответы и падает на NDJSON.
// ===========================================================

const https = require('https')

const API_HOST = 'transport-by.app'
const API_PATH = '/api/'
const UA =
  'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36'

const RESPONSE_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': '*',
}

/** Split an NDJSON (or plain JSON) body into an array of values. */
function toItems(text) {
  const items = []
  for (const line of String(text || '').split('\n')) {
    const s = line.trim()
    if (!s) continue
    try {
      items.push(JSON.parse(s))
    } catch (_e) {
      // ignore malformed lines
    }
  }
  return items
}

/** POST to the transport API and collect the NDJSON lines. */
function callUpstream(path, payload) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(payload || {})
    const req = https.request(
      {
        host: API_HOST,
        path: API_PATH + path,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/plain, */*',
          Origin: 'https://' + API_HOST,
          Referer: 'https://' + API_HOST + '/maps',
          'User-Agent': UA,
          'Content-Length': Buffer.byteLength(body),
        },
      },
      (res) => {
        let text = ''
        res.setEncoding('utf8')
        res.on('data', (chunk) => (text += chunk))
        res.on('end', () => resolve({ status: res.statusCode, items: toItems(text) }))
      }
    )
    req.on('error', reject)
    req.end(body)
  })
}

/**
 * OpenWhisk merges a JSON body into the event arguments on some paths and
 * exposes it raw as `event.body` on others — accept both.
 */
function extractRequest(event) {
  const ev = event || {}
  let body = ev.body
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body)
    } catch (_e) {
      body = null
    }
  }
  if (!body || typeof body !== 'object') {
    if (typeof ev.path === 'string') {
      body = { path: ev.path, payload: ev.payload }
    }
  }
  return body || {}
}

async function main(event) {
  if (event && event.http && event.http.method === 'OPTIONS') {
    return { statusCode: 204, headers: RESPONSE_HEADERS, body: '' }
  }

  const { path, payload } = extractRequest(event)
  const endpoint = String(path || '')
  if (!/^[A-Za-z]+$/.test(endpoint)) {
    return {
      statusCode: 400,
      headers: RESPONSE_HEADERS,
      body: JSON.stringify({ error: 'bad path' }),
    }
  }

  try {
    const result = await callUpstream(endpoint, payload)
    return {
      statusCode: 200,
      headers: RESPONSE_HEADERS,
      body: JSON.stringify(result),
    }
  } catch (e) {
    return {
      statusCode: 502,
      headers: RESPONSE_HEADERS,
      body: JSON.stringify({
        error: 'upstream failed',
        message: e && e.message ? e.message : String(e),
      }),
    }
  }
}

exports.main = main
