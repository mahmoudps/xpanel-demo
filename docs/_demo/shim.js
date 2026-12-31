// The public demo answers the interface from recorded files. Nothing here reaches a server: every change is refused.
(() => {
  // A file host adds a slash to the address of a folder; the interface knows its pages without it.
  if (location.pathname.length > 1 && location.pathname.endsWith('/')) history.replaceState(history.state, '', location.pathname.slice(0, -1) + location.search + location.hash)
  const portal = document.documentElement.dataset.surface, base = `/_demo/${portal}/`, DAY = 864e5
  const words = {
    en: { change: 'This is the public demo: you can open everything, but nothing is saved.', missing: 'This part is not in the demo.' },
    ar: { change: 'هذه نسخة تجريبية عامة: يمكنك فتح كل شيء، لكن لا يُحفظ أي تغيير.', missing: 'هذا الجزء غير موجود في النسخة التجريبية.' },
  }
  const realFetch = window.fetch.bind(window)
  const index = realFetch(`${base}index.json`).then((r) => r.json())
  const query = (search) => [...new URLSearchParams(search)].map(([k, v]) => `${k}=${v}`).sort()
  const answer = (status, body, type = 'application/json') => new Response(status === 204 ? null : body, { status, headers: { 'content-type': type } })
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
  const pick = (list, wanted) => {
    let best = null, score = -1
    for (const one of list) {
      const same = one.q.filter((p) => wanted.includes(p)).length, all = one.q.length === wanted.length && same === wanted.length
      if (all) return one
      if (same > score) [best, score] = [one, same]
    }
    return best
  }
  window.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url, location.href)
    if (url.origin !== location.origin || !/^\/(api|branding|share|login\/)/.test(url.pathname)) return realFetch(input, init)
    const method = (init.method ?? input.method ?? 'GET').toUpperCase(), headers = new Headers(init.headers ?? {})
    const lang = (headers.get('accept-language') ?? document.documentElement.lang ?? 'en').startsWith('ar') ? 'ar' : 'en'
    const said = (status, reason, message) => answer(status, JSON.stringify({ error: reason, code: reason, reason, message, stateChanged: false }))
    if (url.pathname === '/api/auth/logout') { location.href = '/'; return new Promise(() => {}) }
    const { recordedAt, calls } = await index, body = typeof init.body === 'string' ? init.body : ''
    const list = (calls[`${method} ${url.pathname}`] ?? []).filter((c) => method === 'GET' || c.body === body)
    if (!list.length) return method === 'GET' ? said(404, 'not_in_demo', words[lang].missing) : said(403, 'demo_mode_readonly', words[lang].change)
    const own = list.filter((c) => c.lang === lang), found = pick(own.length ? own : list, query(url.search))
    if (!found.file) return answer(found.status, '', found.type)
    const text = await (await realFetch(`${base}${found.file}`)).text()
    return answer(found.status, found.type.includes('json') ? moved(text, recordedAt) : text, found.type)
  }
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
