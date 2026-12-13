import { randomUUID } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync, existsSync, renameSync } from 'node:fs'
import { hours, checkText, allocationOrder, wingsFor, hour, purposes } from '../src/hotel.js'

const ttl = 90_000 // Expire closed clients after the reconnect window.
const cookie = (name, value, age = 2592000) =>
  name + '=' + value + '; HttpOnly; SameSite=Lax; Path=/; Max-Age=' + age
const requireThat = (condition, message) => {
  if (!condition) throw new Error(message)
}
const id = () => randomUUID()
const clockFor = (mode) => {
  const start = Date.now()
  const offset = { night: 5 * hour, day: 18 * hour, closing: 9 * hour - 45000 }[mode]
  return offset == null ? () => Date.now() : () => hours(start).start + offset + Date.now() - start
}

export function hotel(mode, now = clockFor(mode)) {
  const file = '.hotel-data/' + mode + '.json'
  const db =
    mode === 'live' && existsSync(file)
      ? JSON.parse(readFileSync(file, 'utf8'))
      : { members: [], stays: [], sessions: {}, notes: [], reports: [] }
  const save = () => {
    if (mode !== 'live') return
    mkdirSync('.hotel-data', { recursive: true })
    writeFileSync(file + '.tmp', JSON.stringify(db), { mode: 0o600 })
    renameSync(file + '.tmp', file)
  }
  function expire(t) {
    let changed = false
    for (const s of db.stays) {
      if (s.out) continue
      const end = hours(s.in).end
      const limit = Math.min(end, s.last + ttl)
      if (t >= limit) {
        s.out = limit
        s.reason = limit === end ? 'closing' : 'disconnect'
        changed = true
      }
    }
    if (changed) save()
  }
  function login(account, res) {
    let member = db.members.find((m) => m.account === account)
    if (!member) {
      member = { id: id(), account, name: '' }
      db.members.push(member)
    }
    const key = id()
    db.sessions[key] = member.id
    res.setHeader('Set-Cookie', cookie('on_' + mode, key))
    save()
    return key
  }
  function handle(command, data, cookies, res, google) {
    const t = now()
    expire(t)
    const period = hours(t)
    let key = cookies['on_' + mode]
    const active = db.stays.filter((s) => !s.out)
    const rooms = wingsFor(active)
    if (command === 'demo') {
      requireThat(!google && period.open, '지금은 체크인할 수 없어요.')
      const device = cookies['device_' + mode] || id()
      key = login('demo:' + device, res)
      res.setHeader('Set-Cookie', [cookie('on_' + mode, key), cookie('device_' + mode, device)])
    }
    let me = db.members.find((m) => m.id === db.sessions[key])
    let stay = active.find((s) => s.owner === me?.id)
    const nameOf = (s) => db.members.find((m) => m.id === s.owner)?.name
    const history = () => db.stays.filter((s) => s.owner === me?.id)
    if (!['state', 'demo', 'report'].includes(command)) requireThat(me, '로그인이 필요해요.')
    if (['in', 'note', 'alarm'].includes(command)) requireThat(period.open, '저녁 6시에 문을 엽니다.')
    if (command === 'name') {
      const name = String(data.name ?? '').trim()
      const error = checkText(name, true)
      requireThat(!error, error)
      requireThat(
        !db.members.some((m) => m !== me && m.name.toLowerCase() === name.toLowerCase()),
        '이미 사용 중인 닉네임이에요.',
      )
      me.name = name
    }
    if (command === 'in') {
      requireThat(
        !stay && me.name && Number.isInteger(data.wing) && rooms[data.wing] > 0,
        '빈 객실을 다시 선택해 주세요.',
      )
      requireThat(Number.isInteger(data.purpose) && purposes[data.purpose], '목적을 선택해 주세요.')
      const taken = active.filter((s) => s.wing === data.wing).map((s) => s.room)
      const room = allocationOrder.find((r) => !taken.includes(r))
      stay = {
        id: id(),
        owner: me.id,
        wing: data.wing,
        purpose: data.purpose,
        room,
        in: t,
        last: t,
        services: [],
        tracks: [],
        vip: history().length >= 4,
      }
      db.stays.unshift(stay)
    }
    if (command === 'out' && stay) {
      stay.out = t
      stay.reason = 'manual'
      stay = null
    }
    if (command === 'alarm') {
      requireThat(
        stay && (data.at === null || (Number.isFinite(data.at) && data.at > t && data.at < period.end)),
        '소등 전의 시각을 골라 주세요.',
      )
      stay.alarm = data.at
      if (data.at) stay.services.push(data.at)
    }
    if (command === 'track' && stay && [0, 1, 2].includes(data.index) && !stay.tracks.includes(data.index))
      stay.tracks.push(data.index)
    if (command === 'note') {
      requireThat(stay, '투숙 중에만 남길 수 있어요.')
      const text = String(data.text ?? '').trim()
      const error = checkText(text)
      requireThat(!error, error)
      db.notes.unshift({ id: id(), owner: me.id, anonymous: !!data.anonymous, text, time: t })
    }
    if (command === 'report') {
      const target = [...db.notes, ...active].find((n) => n.id === data.id)
      requireThat(target, '이미 사라진 항목이에요.')
      if (!db.reports.some((r) => r.by === me?.id && r.target === target.id))
        db.reports.push({ target: target.id, by: me?.id, time: t, name: nameOf(target) })
    }
    if (command === 'score') {
      const visit = history().find((s) => s.id === data.id && s.out)
      requireThat(visit && typeof data.value === 'boolean', '영수증을 찾지 못했어요.')
      visit.score = data.value
    }
    if (['logout', 'delete'].includes(command)) {
      requireThat(!stay, '먼저 체크아웃해 주세요.')
      if (command === 'delete') {
        db.stays = db.stays.filter((s) => s.owner !== me.id)
        db.notes = db.notes.filter((n) => n.owner !== me.id)
        db.members = db.members.filter((m) => m !== me)
        db.reports = db.reports.filter((r) => r.by !== me.id && r.name !== me.name)
        for (const k in db.sessions) if (db.sessions[k] === me.id) delete db.sessions[k]
      }
      delete db.sessions[key]
      me = null
    }
    const pulse = stay && t - stay.last > 12000
    if (pulse) stay.last = t
    if (command !== 'state' || pulse) save()
    const guests = db.stays.filter((s) => !s.out)
    const wing = stay?.wing ?? guests[0]?.wing ?? 0
    return {
      now: t,
      google,
      wing,
      wings: wingsFor(guests),
      total: guests.length,
      visited: new Set(db.stays.filter((s) => s.in >= period.start).map((s) => s.owner)).size,
      me: me ? { name: me.name, count: history().length, history: history().filter((s) => s.out) } : null,
      stay,
      rooms: guests
        .filter((s) => s.wing === wing)
        .map((s) => ({ id: s.id, name: nameOf(s), purpose: s.purpose, room: s.room, vip: s.vip })),
      notes: db.notes.map((n) => ({
        id: n.id,
        text: n.text,
        time: n.time,
        name: n.anonymous ? '익명' : nameOf(n),
      })),
    }
  }
  return { handle, login, expire: () => expire(now()) }
}

export function install(server, env) {
  const hotels = { live: hotel('live'), night: hotel('night'), day: hotel('day') }
  let closingStart = 0
  const timer = setInterval(() => Object.values(hotels).forEach((h) => h.expire()), 5000)
  timer.unref()
  server.httpServer?.once('close', () => clearInterval(timer))
  const { HOTEL_GOOGLE_ID: client_id, HOTEL_GOOGLE_SECRET: client_secret, HOTEL_ORIGIN: origin } = env
  const google = !!(client_id && client_secret && origin)
  const redirect_uri = origin + '/api/callback'
  server.middlewares.use('/api', async (req, res) => {
    const url = new URL(req.url, 'http://localhost')
    const mode = url.searchParams.get('preview')
    if (mode === 'closing' && Date.now() - closingStart > 120000) {
      closingStart = Date.now()
      hotels.closing = hotel('closing')
    }
    const h = Object.hasOwn(hotels, mode) ? hotels[mode] : hotels.live
    const cookies = Object.fromEntries((req.headers.cookie || '').split('; ').map((x) => x.split('=')))
    const redirect = (path) => {
      res.writeHead(302, { Location: path })
      res.end()
    }
    res.setHeader('Cache-Control', 'no-store')
    try {
      if (google && url.pathname === '/google') {
        const state = id()
        res.setHeader('Set-Cookie', cookie('oauth', state, 300))
        return redirect(
          'https://accounts.google.com/o/oauth2/v2/auth?' +
            new URLSearchParams({ client_id, redirect_uri, state, response_type: 'code', scope: 'openid' }),
        )
      }
      if (google && url.pathname === '/callback') {
        if (
          !cookies.oauth ||
          url.searchParams.get('state') !== cookies.oauth ||
          !url.searchParams.has('code')
        )
          return redirect('/?login=error')
        const token = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          body: new URLSearchParams({
            client_id,
            client_secret,
            redirect_uri,
            grant_type: 'authorization_code',
            code: url.searchParams.get('code'),
          }),
        }).then((r) => r.json())
        if (!token.access_token) return redirect('/?login=error')
        const user = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
          headers: { Authorization: 'Bearer ' + token.access_token },
        }).then((r) => r.json())
        if (!user.sub) return redirect('/?login=error')
        hotels.live.login('google:' + user.sub, res)
        res.setHeader('Set-Cookie', [res.getHeader('Set-Cookie'), cookie('oauth', '', 0)])
        return redirect('/?login=ok')
      }
      res.setHeader('Content-Type', 'application/json')
      requireThat(
        req.method === 'POST' &&
          req.headers['content-type'] === 'application/json' &&
          (!req.headers.origin || new URL(req.headers.origin).host === req.headers.host),
        '잘못된 요청입니다.',
      )
      let body = ''
      for await (const part of req) {
        body += part
        requireThat(body.length < 4096, '입력이 너무 길어요.')
      }
      res.end(
        JSON.stringify(
          h.handle(url.pathname.slice(1), JSON.parse(body), cookies, res, google && h === hotels.live),
        ),
      )
    } catch (error) {
      res.statusCode = 400
      res.end(
        JSON.stringify({ error: /[가-힣]/.test(error.message) ? error.message : '연결을 확인해 주세요.' }),
      )
    }
  })
}
