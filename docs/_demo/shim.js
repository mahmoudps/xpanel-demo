// The public demo answers the interface from recorded files. Nothing here reaches a server: every change is refused.
(() => {
  // A file host adds a slash to the address of a folder; the interface knows its pages without it.
  if (location.pathname.length > 1 && location.pathname.endsWith('/')) history.replaceState(history.state, '', location.pathname.slice(0, -1) + location.search + location.hash)
  const portal = document.documentElement.dataset.surface, base = `/_demo/${portal}/`, DAY = 864e5
  const words = {
    en: {
      change: 'The public demo is read-only. Use your own panel to save changes.',
      missing: 'This part is not in the demo.',
      file: 'This file is unavailable in the public demo. Download it from your own panel.',
      retry: 'The download failed. Try again.',
    },
    ar: {
      change: 'النسخة التجريبية للقراءة فقط. استخدم لوحة التحكم على خادمك لحفظ التغييرات.',
      missing: 'هذا الجزء غير موجود في النسخة التجريبية.',
      file: 'هذا الملف غير متاح في النسخة التجريبية. يمكنك تنزيله من لوحة التحكم على خادمك.',
      retry: 'تعذّر تنزيل الملف. حاول مرة أخرى.',
    },
  }
  const realFetch = window.fetch.bind(window)
  const recording = async (file) => {
    const response = await realFetch(`${base}${file}`)
    if (!response.ok) throw new Error('Demo recording unavailable')
    return response
  }
  const index = recording('index.json').then((r) => r.json())
  const query = (search) => [...new URLSearchParams(search)].map(([k, v]) => `${k}=${v}`).sort()
  // A time window counts by its length: "the last 7 days" asked today is the recorded "last 7 days".
  const lengths = (parts, now) => {
    const at = (key) => parts.find((p) => p.startsWith(`${key}=`))?.slice(key.length + 1), since = Date.parse(at('since')), until = Date.parse(at('until') ?? new Date(now).toISOString())
    return Number.isNaN(since) || Number.isNaN(until) ? parts : [...parts.filter((p) => !/^(since|until)=/.test(p)), `window=${Math.round((until - since) / 36e5)}`].sort()
  }
  const answer = (status, body, type = 'application/json', near = '') => new Response(status === 204 ? null : body, { status, headers: { 'content-type': type, ...(near && { 'x-demo-near': near }) } })
  // Recorded times move forward, so "5 minutes ago" stays true on any day.
  const moved = (text, recordedAt) => {
    const by = Date.now() - recordedAt, days = Math.floor(by / DAY) * DAY
    return text.replace(/"(\d{4}-\d\d-\d\d)(T\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d))?"/g, (all, date, time) => {
      const at = Date.parse(time ? date + time : `${date}T00:00:00Z`)
      if (Number.isNaN(at)) return all
      const iso = new Date(at + (time ? by : days)).toISOString()
      return `"${time ? iso : iso.slice(0, 10)}"`
    })
  }
  const pick = (list, wanted, recordedAt) => {
    let best = null, score = -1
    for (const one of list) {
      const q = recordedAt ? lengths(one.q, recordedAt) : one.q, same = q.filter((p) => wanted.includes(p)).length, all = q.length === wanted.length && same === wanted.length
      if (all) return one
      if (same > score) [best, score] = [one, same]
    }
    return best
  }
  const read = async (one) => (await recording(one.file)).json()
  // The search of the mailbox looks through the recorded letters.
  const searched = async (calls, lang, asked) => {
    const mine = (path) => (calls[`GET ${path}`] ?? []).filter((c) => c.lang === lang), folder = asked.get('folder') ?? 'INBOX', words = (asked.get('q') ?? '').trim()
    const box = await read(pick(mine('/api/webmail/inbox'), [`folder=${folder}`, 'limit=25', 'offset=0'])), messages = []
    for (const letter of box.messages) {
      const whole = (await read(pick(mine(`/api/webmail/inbox/${letter.uid}`), [`folder=${folder}`]))).message
      if (`${whole.subject} ${whole.fromName} ${whole.from} ${whole.body}`.toLowerCase().includes(words.toLowerCase())) messages.push(letter)
    }
    return { context: { folder, mailbox: box.mailbox, query: words, uidValidity: box.uidValidity }, messages, page: { limit: messages.length, nextCursor: null, totalMatches: messages.length } }
  }
  window.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url, location.href)
    if (url.origin !== location.origin || !/^\/(api|branding|share|login\/)/.test(url.pathname)) return realFetch(input, init)
    const method = (init.method ?? input.method ?? 'GET').toUpperCase(), headers = new Headers(init.headers ?? {})
    const lang = (headers.get('accept-language') ?? document.documentElement.lang ?? 'en').startsWith('ar') ? 'ar' : 'en'
    const said = (status, reason, message) => answer(status, JSON.stringify({ error: reason, code: reason, reason, message, stateChanged: false }))
    if (url.pathname === '/api/auth/logout') { location.href = '/'; return new Promise(() => {}) }
    const { recordedAt, calls } = await index, body = typeof init.body === 'string' ? init.body : ''
    if (method === 'GET' && url.pathname === '/api/webmail/search') return answer(200, moved(JSON.stringify(await searched(calls, lang, url.searchParams)), recordedAt))
    const list = (calls[`${method} ${url.pathname}`] ?? []).filter((c) => method === 'GET' || c.body === body)
    if (!list.length) return method === 'GET' ? said(404, 'not_in_demo', words[lang].missing) : said(403, 'demo_mode_readonly', words[lang].change)
    const wanted = lengths(query(url.search), Date.now()), own = list.filter((c) => c.lang === lang), found = pick(own.length ? own : list, wanted, recordedAt), near = lengths(found.q, recordedAt).join('&') === wanted.join('&') ? '' : 'yes'
    if (!found.file) return answer(found.status, '', found.type)
    const text = await (await recording(found.file)).text()
    return answer(found.status, found.type.includes('json') ? moved(text, recordedAt) : text, found.type, near)
  }
  // A download is a recorded file too, so a link to it never leaves the page.
  const isFile = (address) => { const url = new URL(address, location.href); return url.origin === location.origin && url.pathname.startsWith('/api/') }
  const save = async (address) => {
    const text = words[document.documentElement.lang.startsWith('ar') ? 'ar' : 'en']
    let file
    try {
      const found = await window.fetch(address)
      if (!found.ok) {
        const error = await found.json()
        return window.alert(error?.code === 'not_in_demo' ? text.file : error?.message || text.retry)
      }
      file = await found.blob()
    } catch {
      return window.alert(text.retry)
    }
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: new URL(address, location.href).pathname.split('/').pop() })
    link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  document.addEventListener('click', (event) => { const link = event.target.closest?.('a[href]'); if (link && isFile(link.href)) { event.preventDefault(); void save(link.href) } }, true)
  window.navigation?.addEventListener('navigate', (event) => { if (event.cancelable && isFile(event.destination.url)) { event.preventDefault(); void save(event.destination.url) } })
  const realOpen = window.open.bind(window); window.open = (address, ...rest) => (address && isFile(address) ? (void save(address), null) : realOpen(address, ...rest))
  // The live channel stays open and silent; a terminal says that it is not part of the demo.
  window.WebSocket = class extends EventTarget {
    static CONNECTING = 0; static OPEN = 1; static CLOSING = 2; static CLOSED = 3
    readyState = 0; bufferedAmount = 0; binaryType = 'blob'; protocol = ''; extensions = ''
    constructor(url) { super(); this.url = String(url); setTimeout(() => { if (this.readyState === 0) { this.readyState = 1; this.#tell(new Event('open')) } }, 50) }
    #tell(event) { this[`on${event.type}`]?.(event); this.dispatchEvent(event) }
    send() {}
    close() { if (this.readyState === 3) return; this.readyState = 3; setTimeout(() => this.#tell(new CloseEvent('close', { code: 1000, wasClean: true })), 0) }
  }
})()
