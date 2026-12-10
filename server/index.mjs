import { createHash, timingSafeEqual } from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const ROOT_DIR = path.resolve(__dirname, '..')
const DIST_DIR = path.join(ROOT_DIR, 'dist')
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT_DIR, 'data')
const STATE_FILE = process.env.STATE_FILE || path.join(DATA_DIR, 'live-state.json')
const LEGACY_STATE_FILE = path.join(__dirname, '.live-state.json')

const PORT = Number(process.env.PORT) || 3001
const HOST =
  process.env.HOST ||
  (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1')
const DRIVER_PIN = process.env.DRIVER_PIN || 'netgo2026'

if (!process.env.DRIVER_PIN) {
  console.warn(
    '[carreata-api] Aviso: usando DRIVER_PIN padrão ("netgo2026"). Defina DRIVER_PIN em produção.',
  )
}

const VALID_CITIES = new Set(['natal', 'macaiba', 'sao-goncalo'])
const VALID_STATUSES = new Set(['em_andamento', 'parada_fotos', 'encerrada'])
const MAX_BODY_BYTES = 16 * 1024

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
}

function defaultState() {
  return {
    active: false,
    cityId: 'natal',
    status: 'encerrada',
    note: '',
    lat: null,
    lng: null,
    speed: null,
    heading: null,
    accuracy: null,
    updatedAt: null,
    totalViews: 0,
  }
}

let liveState = loadPersistedState()

function loadPersistedState() {
  try {
    const fileToRead = fs.existsSync(STATE_FILE)
      ? STATE_FILE
      : fs.existsSync(LEGACY_STATE_FILE)
        ? LEGACY_STATE_FILE
        : null
    if (!fileToRead) {
      return defaultState()
    }
    const raw = fs.readFileSync(fileToRead, 'utf8')
    const parsed = JSON.parse(raw)
    return {
      active: Boolean(parsed.active),
      cityId: VALID_CITIES.has(parsed.cityId) ? parsed.cityId : 'natal',
      status: VALID_STATUSES.has(parsed.status) ? parsed.status : 'encerrada',
      note: typeof parsed.note === 'string' ? parsed.note.slice(0, 140) : '',
      lat: typeof parsed.lat === 'number' ? parsed.lat : null,
      lng: typeof parsed.lng === 'number' ? parsed.lng : null,
      speed: typeof parsed.speed === 'number' ? parsed.speed : null,
      heading: typeof parsed.heading === 'number' ? parsed.heading : null,
      accuracy: typeof parsed.accuracy === 'number' ? parsed.accuracy : null,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : null,
      totalViews:
        typeof parsed.totalViews === 'number' && parsed.totalViews >= 0
          ? Math.floor(parsed.totalViews)
          : 0,
    }
  } catch {
    return defaultState()
  }
}

function persistState() {
  try {
    fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true })
    const tmpFile = `${STATE_FILE}.tmp`
    fs.writeFileSync(tmpFile, JSON.stringify(liveState, null, 2), 'utf8')
    fs.renameSync(tmpFile, STATE_FILE)
  } catch {
    // Best-effort persistence
  }
}

// Mural do site: posts do Instagram escolhidos pela equipe no app do GPS
const MURAL_FILE = path.join(DATA_DIR, 'mural.json')
const MAX_MURAL_POSTS = 60
const INSTAGRAM_POST_RE = /^https?:\/\/(?:www\.)?instagram\.com\/(?:[\w.]+\/)?(p|reel|tv)\/([\w-]{5,40})/i

function loadMural() {
  try {
    const parsed = JSON.parse(fs.readFileSync(MURAL_FILE, 'utf8'))
    return Array.isArray(parsed.posts)
      ? parsed.posts.filter((p) => typeof p?.url === 'string' && INSTAGRAM_POST_RE.test(p.url))
      : []
  } catch {
    return []
  }
}

let muralPosts = loadMural()

function persistMural() {
  fs.mkdirSync(DATA_DIR, { recursive: true })
  const tmpFile = `${MURAL_FILE}.tmp`
  fs.writeFileSync(tmpFile, JSON.stringify({ posts: muralPosts }, null, 2), 'utf8')
  fs.renameSync(tmpFile, MURAL_FILE)
}

// Link colado do Instagram (com @ no caminho, ?igsh=..., reel) → forma canônica, ou null
function normalizeInstagramUrl(value) {
  const match = typeof value === 'string' ? value.trim().match(INSTAGRAM_POST_RE) : null
  return match ? `https://www.instagram.com/${match[1].toLowerCase()}/${match[2]}/` : null
}

const WAITING_TTL_MS = 30 * 60 * 1000
const MAX_WAITING_VIEWERS = 5000

const RN_LANDMARKS = [
  { label: 'Quintas · Travessa Rio Norte', cityId: 'natal', lat: -5.805896, lng: -35.237285 },
  { label: 'Bom Pastor · Av. Lima e Silva', cityId: 'natal', lat: -5.814283, lng: -35.239329 },
  { label: 'Zona Oeste · Av. Solange Nunes', cityId: 'natal', lat: -5.836852, lng: -35.244566 },
  { label: 'Zona Oeste · Rua Campina Grande', cityId: 'natal', lat: -5.823086, lng: -35.234849 },
  { label: 'Macaíba · Região Arvoredo', cityId: 'macaiba', lat: -5.837896, lng: -35.380493 },
  { label: 'Macaíba · Campo da Mangueira', cityId: 'macaiba', lat: -5.849534, lng: -35.362002 },
  { label: 'Macaíba · Campo da Santa Cruz', cityId: 'macaiba', lat: -5.844313, lng: -35.35368 },
  { label: 'Macaíba · São José', cityId: 'macaiba', lat: -5.844075, lng: -35.343922 },
  { label: 'Macaíba · Alfredo Mesquita', cityId: 'macaiba', lat: -5.85761, lng: -35.357601 },
  { label: 'Macaíba · Tavares de Lira', cityId: 'macaiba', lat: -5.861382, lng: -35.349927 },
  { label: 'Macaíba · Ferreiro Torto', cityId: 'macaiba', lat: -5.859337, lng: -35.332913 },
  { label: 'Macaíba · Manoel Dias', cityId: 'macaiba', lat: -5.858461, lng: -35.321385 },
  { label: 'Macaíba · Auta de Souza', cityId: 'macaiba', lat: -5.860079, lng: -35.343136 },
  { label: 'São Gonçalo · Capela São José', cityId: 'sao-goncalo', lat: -5.835129, lng: -35.338272 },
  { label: 'São Gonçalo · Pajuçara', cityId: 'sao-goncalo', lat: -5.834157, lng: -35.327541 },
  { label: 'São Gonçalo · Uruaçu', cityId: 'sao-goncalo', lat: -5.818482, lng: -35.328013 },
  { label: 'São Gonçalo · Centro', cityId: 'sao-goncalo', lat: -5.788184, lng: -35.3274 },
  { label: 'São Gonçalo · Santo Antônio do Potengi', cityId: 'sao-goncalo', lat: -5.782053, lng: -35.298674 },
  { label: 'São Gonçalo · Regomoleiro', cityId: 'sao-goncalo', lat: -5.785765, lng: -35.286682 },
  { label: 'São Gonçalo · Parque dos Ipês', cityId: 'sao-goncalo', lat: -5.784413, lng: -35.28609 },
]

/** @type {Map<string, { lat: number, lng: number, updatedAt: number }>} */
const waitingViewers = new Map()

function pruneWaitingViewers() {
  const cutoff = Date.now() - WAITING_TTL_MS
  for (const [id, entry] of waitingViewers.entries()) {
    if (entry.updatedAt < cutoff) {
      waitingViewers.delete(id)
    }
  }
}

function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000
  const toRad = (deg) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(a))
}

function buildAudienceSummary() {
  pruneWaitingViewers()
  /** @type {Map<string, { label: string, cityId: string, count: number, sumLat: number, sumLng: number }>} */
  const buckets = new Map()

  for (const entry of waitingViewers.values()) {
    let bestLandmark = null
    let bestDist = Infinity
    for (const lm of RN_LANDMARKS) {
      const dist = haversineMeters(entry.lat, entry.lng, lm.lat, lm.lng)
      if (dist < bestDist) {
        bestDist = dist
        bestLandmark = lm
      }
    }

    let key
    let label
    let cityId = 'outro'
    if (bestLandmark && bestDist <= 1500) {
      key = `lm:${bestLandmark.label}`
      label = bestLandmark.label
      cityId = bestLandmark.cityId
    } else {
      const gridLat = (Math.round(entry.lat * 250) / 250).toFixed(3)
      const gridLng = (Math.round(entry.lng * 250) / 250).toFixed(3)
      key = `grid:${gridLat},${gridLng}`
      label = `Região ${gridLat}, ${gridLng}`
    }

    const bucket = buckets.get(key) || {
      label,
      cityId,
      count: 0,
      sumLat: 0,
      sumLng: 0,
    }
    bucket.count += 1
    bucket.sumLat += entry.lat
    bucket.sumLng += entry.lng
    buckets.set(key, bucket)
  }

  const hotspots = Array.from(buckets.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 8)
    .map((b) => ({
      label: b.label,
      cityId: b.cityId,
      count: b.count,
      lat: Number((b.sumLat / b.count).toFixed(5)),
      lng: Number((b.sumLng / b.count).toFixed(5)),
    }))

  return {
    totalViews: liveState.totalViews,
    viewers: sseClients.size,
    waitingCount: waitingViewers.size,
    hotspots,
  }
}

/** @type {Set<http.ServerResponse>} */
const sseClients = new Set()

function buildPayload() {
  pruneWaitingViewers()
  return {
    ...liveState,
    viewers: sseClients.size,
    waitingCount: waitingViewers.size,
  }
}

function broadcastState() {
  const data = `event: location\ndata: ${JSON.stringify(buildPayload())}\n\n`
  for (const client of sseClients) {
    try {
      client.write(data)
    } catch {
      sseClients.delete(client)
    }
  }
}

setInterval(() => {
  for (const client of sseClients) {
    try {
      client.write(': ping\n\n')
    } catch {
      sseClients.delete(client)
    }
  }
}, 25_000).unref()

function sha256(value) {
  return createHash('sha256').update(String(value)).digest()
}

const EXPECTED_PIN_HASH = sha256(DRIVER_PIN)

function isValidPin(provided) {
  if (typeof provided !== 'string' || provided.length === 0) {
    return false
  }
  return timingSafeEqual(sha256(provided), EXPECTED_PIN_HASH)
}

function extractPin(req, url) {
  const headerPin = req.headers['x-driver-pin']
  if (typeof headerPin === 'string' && headerPin.trim()) {
    return headerPin.trim()
  }
  const auth = req.headers.authorization
  if (typeof auth === 'string' && auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim()
  }
  const queryPin = url.searchParams.get('pin') ?? url.searchParams.get('token')
  if (queryPin && queryPin.trim()) {
    return queryPin.trim()
  }
  return ''
}

function sendJson(res, statusCode, body) {
  const json = JSON.stringify(body)
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  })
  res.end(json)
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let total = 0

    req.on('data', (chunk) => {
      total += chunk.length
      if (total > MAX_BODY_BYTES) {
        reject(new Error('PAYLOAD_TOO_LARGE'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })

    req.on('end', () => {
      resolve(Buffer.concat(chunks).toString('utf8'))
    })

    req.on('error', (err) => reject(err))
  })
}

async function parseRequestBody(req) {
  const raw = await readBody(req)
  if (!raw.trim()) {
    return {}
  }
  const contentType = String(req.headers['content-type'] || '').toLowerCase()
  if (contentType.includes('application/x-www-form-urlencoded')) {
    const params = new URLSearchParams(raw)
    return Object.fromEntries(params.entries())
  }
  return JSON.parse(raw)
}

function parseFiniteNumber(value) {
  if (value === null || value === undefined || value === '') {
    return null
  }
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

function isValidLatLng(lat, lng) {
  return (
    lat !== null &&
    lng !== null &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  )
}

function applyLocationUpdate({
  lat,
  lng,
  cityId,
  status,
  note,
  speed,
  heading,
  accuracy,
}) {
  const nextCity =
    typeof cityId === 'string' && VALID_CITIES.has(cityId)
      ? cityId
      : liveState.cityId

  let nextStatus = liveState.status
  if (typeof status === 'string' && VALID_STATUSES.has(status)) {
    nextStatus = status
  } else if (nextStatus === 'encerrada') {
    nextStatus = 'em_andamento'
  }

  const nextNote =
    typeof note === 'string' ? note.trim().slice(0, 140) : liveState.note

  liveState = {
    ...liveState,
    active: true,
    cityId: nextCity,
    status: nextStatus,
    note: nextNote,
    lat,
    lng,
    speed: speed !== null && speed >= 0 ? speed : null,
    heading: heading !== null && heading >= 0 && heading <= 360 ? heading : null,
    accuracy: accuracy !== null && accuracy >= 0 ? accuracy : null,
    updatedAt: Date.now(),
  }

  persistState()
  broadcastState()
  return buildPayload()
}

function serveStatic(req, reqPath, res) {
  const indexHtml = path.join(DIST_DIR, 'index.html')
  if (!fs.existsSync(indexHtml)) {
    return false
  }

  const safePath = decodeURIComponent(reqPath === '/' ? '/index.html' : reqPath)
  const target = path.resolve(DIST_DIR, `.${safePath}`)

  if (target !== DIST_DIR && !target.startsWith(DIST_DIR + path.sep)) {
    res.writeHead(403)
    res.end('Forbidden')
    return true
  }

  let fileToServe = target
  if (!fs.existsSync(fileToServe) || fs.statSync(fileToServe).isDirectory()) {
    fileToServe = indexHtml
  }

  const ext = path.extname(fileToServe).toLowerCase()
  const contentType = MIME_TYPES[ext] || 'application/octet-stream'
  const totalSize = fs.statSync(fileToServe).size
  const cacheControl =
    fileToServe === indexHtml ? 'no-cache' : 'public, max-age=31536000, immutable'
  const isHead = req.method === 'HEAD'
  const rangeHeader = req.headers.range

  if (typeof rangeHeader === 'string' && rangeHeader.startsWith('bytes=')) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim())
    if (!match) {
      res.writeHead(416, { 'Content-Range': `bytes */${totalSize}` })
      res.end()
      return true
    }

    const startRaw = match[1]
    const endRaw = match[2]
    let start
    let end

    if (startRaw === '' && endRaw !== '') {
      const suffixLength = Number(endRaw)
      if (!Number.isFinite(suffixLength) || suffixLength <= 0) {
        res.writeHead(416, { 'Content-Range': `bytes */${totalSize}` })
        res.end()
        return true
      }
      start = Math.max(0, totalSize - suffixLength)
      end = totalSize - 1
    } else {
      start = startRaw === '' ? 0 : Number(startRaw)
      end = endRaw === '' ? totalSize - 1 : Math.min(Number(endRaw), totalSize - 1)
    }

    if (
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      start < 0 ||
      start >= totalSize ||
      end < start
    ) {
      res.writeHead(416, { 'Content-Range': `bytes */${totalSize}` })
      res.end()
      return true
    }

    res.writeHead(206, {
      'Content-Type': contentType,
      'Content-Range': `bytes ${start}-${end}/${totalSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': String(end - start + 1),
      'Cache-Control': cacheControl,
    })
    if (isHead) {
      res.end()
      return true
    }
    fs.createReadStream(fileToServe, { start, end }).pipe(res)
    return true
  }

  res.writeHead(200, {
    'Content-Type': contentType,
    'Content-Length': String(totalSize),
    'Accept-Ranges': 'bytes',
    'Cache-Control': cacheControl,
  })
  if (isHead) {
    res.end()
    return true
  }
  fs.createReadStream(fileToServe).pipe(res)
  return true
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)
  const pathname = url.pathname

  if (req.method === 'GET' && pathname === '/api/health') {
    sendJson(res, 200, {
      ok: true,
      active: liveState.active,
      viewers: sseClients.size,
    })
    return
  }

  if (req.method === 'GET' && pathname === '/api/live') {
    sendJson(res, 200, buildPayload())
    return
  }

  if (req.method === 'GET' && pathname === '/api/live/stream') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    })
    res.flushHeaders?.()

    sseClients.add(res)
    res.write(`event: location\ndata: ${JSON.stringify(buildPayload())}\n\n`)
    broadcastState()

    req.on('close', () => {
      sseClients.delete(res)
      broadcastState()
    })
    return
  }

  if (req.method === 'POST' && pathname === '/api/audience/visit') {
    liveState = {
      ...liveState,
      totalViews: liveState.totalViews + 1,
    }
    persistState()
    broadcastState()
    pruneWaitingViewers()
    sendJson(res, 200, {
      totalViews: liveState.totalViews,
      viewers: sseClients.size,
      waitingCount: waitingViewers.size,
    })
    return
  }

  if (req.method === 'POST' && pathname === '/api/audience/location') {
    try {
      const body = await parseRequestBody(req)
      const sessionId =
        typeof body.sessionId === 'string' ? body.sessionId.trim().slice(0, 64) : ''
      const lat = parseFiniteNumber(body.lat)
      const lng = parseFiniteNumber(body.lng)
      if (!sessionId || !isValidLatLng(lat, lng)) {
        sendJson(res, 400, { error: 'Dados de localização inválidos' })
        return
      }

      pruneWaitingViewers()
      if (!waitingViewers.has(sessionId) && waitingViewers.size >= MAX_WAITING_VIEWERS) {
        const oldestKey = waitingViewers.keys().next().value
        if (oldestKey) {
          waitingViewers.delete(oldestKey)
        }
      }

      waitingViewers.set(sessionId, {
        lat: Math.round(lat * 1000) / 1000,
        lng: Math.round(lng * 1000) / 1000,
        updatedAt: Date.now(),
      })

      broadcastState()
      sendJson(res, 200, {
        ok: true,
        waitingCount: waitingViewers.size,
      })
    } catch (err) {
      if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
        sendJson(res, 413, { error: 'Payload muito grande' })
        return
      }
      sendJson(res, 400, { error: 'Corpo JSON inválido' })
    }
    return
  }

  if (req.method === 'GET' && pathname === '/api/driver/audience') {
    const pin = extractPin(req, url)
    if (!isValidPin(pin)) {
      sendJson(res, 401, { error: 'PIN inválido' })
      return
    }
    sendJson(res, 200, buildAudienceSummary())
    return
  }

  if (req.method === 'GET' && pathname === '/api/mural') {
    sendJson(res, 200, { posts: muralPosts })
    return
  }

  if (
    req.method === 'POST' &&
    (pathname === '/api/driver/mural' || pathname === '/api/driver/mural/remove')
  ) {
    const pin = extractPin(req, url)
    if (!isValidPin(pin)) {
      sendJson(res, 401, { error: 'PIN inválido' })
      return
    }
    let body
    try {
      body = await parseRequestBody(req)
    } catch {
      sendJson(res, 400, { error: 'Corpo inválido' })
      return
    }
    const postUrl = normalizeInstagramUrl(body?.url)
    if (!postUrl) {
      sendJson(res, 400, { error: 'Link de post do Instagram inválido' })
      return
    }
    const without = muralPosts.filter((p) => p.url !== postUrl)
    if (pathname === '/api/driver/mural') {
      if (without.length >= MAX_MURAL_POSTS) {
        sendJson(res, 409, { error: `O mural já tem ${MAX_MURAL_POSTS} posts. Remova algum antes.` })
        return
      }
      // Mais novo primeiro
      muralPosts = [{ url: postUrl, addedAt: Date.now() }, ...without]
    } else {
      muralPosts = without
    }
    try {
      persistMural()
    } catch {
      sendJson(res, 500, { error: 'Não foi possível salvar o mural' })
      return
    }
    sendJson(res, 200, { posts: muralPosts })
    return
  }

  if (req.method === 'POST' && pathname === '/api/driver/verify') {
    const pin = extractPin(req, url)
    if (!isValidPin(pin)) {
      sendJson(res, 401, { error: 'PIN inválido' })
      return
    }
    sendJson(res, 200, { ok: true })
    return
  }

  if (req.method === 'POST' && pathname === '/api/driver/location') {
    const pin = extractPin(req, url)
    if (!isValidPin(pin)) {
      sendJson(res, 401, { error: 'PIN inválido' })
      return
    }

    try {
      const body = await parseRequestBody(req)
      const lat = parseFiniteNumber(body.lat)
      const lng = parseFiniteNumber(body.lng)
      if (!isValidLatLng(lat, lng)) {
        sendJson(res, 400, { error: 'Coordenadas inválidas' })
        return
      }

      const payload = applyLocationUpdate({
        lat,
        lng,
        cityId: body.cityId,
        status: body.status,
        note: body.note,
        speed: parseFiniteNumber(body.speed),
        heading: parseFiniteNumber(body.heading),
        accuracy: parseFiniteNumber(body.accuracy),
      })

      sendJson(res, 200, payload)
    } catch (err) {
      if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
        sendJson(res, 413, { error: 'Payload muito grande' })
        return
      }
      sendJson(res, 400, { error: 'Corpo JSON inválido' })
    }
    return
  }

  if (req.method === 'POST' && pathname === '/api/driver/stop') {
    const pin = extractPin(req, url)
    if (!isValidPin(pin)) {
      sendJson(res, 401, { error: 'PIN inválido' })
      return
    }

    liveState = {
      ...liveState,
      active: false,
      status: 'encerrada',
      updatedAt: Date.now(),
    }
    persistState()
    broadcastState()
    sendJson(res, 200, buildPayload())
    return
  }

  if (
    (req.method === 'GET' || req.method === 'POST') &&
    pathname === '/api/ingest/traccar'
  ) {
    const pin = extractPin(req, url)
    if (!isValidPin(pin)) {
      sendJson(res, 401, { error: 'PIN inválido' })
      return
    }

    try {
      const body = req.method === 'POST' ? await parseRequestBody(req) : {}
      const lat = parseFiniteNumber(url.searchParams.get('lat') ?? body.lat)
      const lng = parseFiniteNumber(
        url.searchParams.get('lon') ??
          url.searchParams.get('lng') ??
          body.lon ??
          body.lng,
      )

      if (!isValidLatLng(lat, lng)) {
        sendJson(res, 400, { error: 'Coordenadas inválidas' })
        return
      }

      const cityParam =
        url.searchParams.get('city') ??
        url.searchParams.get('cityId') ??
        body.city ??
        body.cityId
      const statusParam = url.searchParams.get('status') ?? body.status
      const noteParam = url.searchParams.get('note') ?? body.note

      applyLocationUpdate({
        lat,
        lng,
        cityId: cityParam,
        status: statusParam,
        note: noteParam,
        speed: parseFiniteNumber(url.searchParams.get('speed') ?? body.speed),
        heading: parseFiniteNumber(
          url.searchParams.get('bearing') ??
            url.searchParams.get('heading') ??
            body.bearing ??
            body.heading,
        ),
        accuracy: parseFiniteNumber(
          url.searchParams.get('accuracy') ?? body.accuracy,
        ),
      })

      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('OK')
    } catch {
      sendJson(res, 400, { error: 'Requisição inválida' })
    }
    return
  }

  if (req.method === 'POST' && pathname === '/api/ingest/owntracks') {
    const pin = extractPin(req, url)
    if (!isValidPin(pin)) {
      sendJson(res, 401, { error: 'PIN inválido' })
      return
    }

    try {
      const body = await parseRequestBody(req)
      if (body._type && body._type !== 'location') {
        sendJson(res, 200, [])
        return
      }

      const lat = parseFiniteNumber(body.lat)
      const lng = parseFiniteNumber(body.lon ?? body.lng)
      if (!isValidLatLng(lat, lng)) {
        sendJson(res, 400, { error: 'Coordenadas inválidas' })
        return
      }

      const cityParam =
        url.searchParams.get('city') ??
        url.searchParams.get('cityId') ??
        body.cityId

      applyLocationUpdate({
        lat,
        lng,
        cityId: cityParam,
        status: url.searchParams.get('status') ?? undefined,
        note: undefined,
        speed: parseFiniteNumber(body.vel),
        heading: parseFiniteNumber(body.cog),
        accuracy: parseFiniteNumber(body.acc),
      })

      sendJson(res, 200, [])
    } catch {
      sendJson(res, 400, { error: 'Corpo JSON inválido' })
    }
    return
  }

  if (!pathname.startsWith('/api/') && (req.method === 'GET' || req.method === 'HEAD')) {
    if (serveStatic(req, pathname, res)) {
      return
    }
  }

  sendJson(res, 404, { error: 'Rota não encontrada' })
})

server.listen(PORT, HOST, () => {
  console.log(`[carreata-api] Ouvindo em http://${HOST}:${PORT}`)
})
