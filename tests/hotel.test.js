import test from 'node:test'
import assert from 'node:assert/strict'
import { hours, clock, checkText, hour, wingsFor, allocationOrder } from '../src/hotel.js'
import { hotel } from '../local/hotel-api.js'
const start = Date.parse('2026-12-13T18:00:00+09:00')
const end = start + 9 * hour
function client(h, name) {
  const cookies = {}
  const res = {
    setHeader(key, value) {
      for (const v of [value].flat()) {
        const [k, s] = v.split(';')[0].split('=')
        cookies[k] = s
      }
    },
  }
  const send = (command = 'state', data = {}) => h.handle(command, data, cookies, res, false)
  send('demo')
  send('name', { name })
  return send
}
test('opening and closing boundaries in Seoul', () => {
  assert.equal(clock(start), '18:00')
  assert(!hours(start - 1).open)
  assert(hours(start).open)
  assert(hours(end - 1).open)
  assert(!hours(end).open)
  assert.equal(hours(end).next, start + 24 * hour)
})
test('five wings fill first and the last room opens one wing', () => {
  assert.equal(new Set(allocationOrder).size, 44)
  for (const floor of [1, 2, 3, 4]) {
    for (let i = 1; i <= 11; i++) assert(allocationOrder.includes(floor * 100 + i))
  }
  const full = Array.from({ length: 220 }, (_, i) => ({ wing: i % 5 }))
  assert.deepEqual(wingsFor(full), [0, 0, 0, 0, 0, 44])
  assert.deepEqual(wingsFor(full.slice(1)), [1, 0, 0, 0, 0])
})
test('shared windows, private wings, anonymity, reports, lights out and receipt', () => {
  let t = end - 45000
  const h = hotel('test', () => t)
  const a = client(h, '고요'),
    b = client(h, '새벽'),
    c = client(h, '산책')
  a('in', { wing: 0, purpose: 0 })
  b('in', { wing: 0, purpose: 3 })
  c('in', { wing: 3, purpose: 2 })
  assert.equal(c().rooms.length, 1)
  assert.equal(b().total, 3)
  assert.equal(a().rooms.length, 2)
  assert.notEqual(a().stay.room, b().stay.room)
  a('note', { text: '좋은 밤 되세요.', anonymous: true })
  assert.equal(b().notes[0].name, '익명')
  b('report', { id: b().notes[0].id })
  a('track', { index: 0 })
  a('alarm', { at: t + 20000 })
  t = end
  assert.equal(a().total, 0)
  assert.equal(b().me.history[0].reason, 'closing')
  assert.equal(a().me.history[0].services.length, 1)
  assert.deepEqual(a().me.history[0].tracks, [0])
  assert.throws(() => c('in', { wing: 1, purpose: 1 }))
})
test('disconnect and repeated stays', () => {
  let t = start
  const h = hotel('test', () => t)
  const a = client(h, '피아노')
  for (let i = 0; i < 4; i++) {
    a('in', { wing: 0, purpose: 1 })
    a('out')
  }
  assert(a('in', { wing: 0, purpose: 1 }).stay.vip)
  assert.equal(a().visited, 1)
  t += 91000
  assert.equal(a().total, 0)
  assert.equal(a().me.history[0].reason, 'disconnect')
})
test('guestbook filtering', () => {
  for (const s of ['www.example.com', '시 발', '010-1234-5678', 'ㅅㅂ', '앗'.repeat(121)])
    assert(checkText(s))
  assert(!checkText('고맙습니다. 다음에 또 만나요.'))
})
test('one wing holds exactly 44 separate rooms and can reuse a vacancy', () => {
  const h = hotel('test', () => start)
  const guests = Array.from({ length: 45 }, (_, i) => client(h, '투숙' + i))
  for (const guest of guests.slice(0, 44)) guest('in', { wing: 0, purpose: 1 })
  const state = guests[0]()
  assert.equal(state.wings[0], 0)
  assert.equal(new Set(state.rooms.map((s) => s.room)).size, 44)
  assert.throws(() => guests[44]('in', { wing: 0, purpose: 2 }))
  guests[0]('out')
  assert.equal(guests[44]('in', { wing: 0, purpose: 2 }).stay.room, state.stay.room)
})
