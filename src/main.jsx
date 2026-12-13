import React, { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/gowun-batang/700.css'
import '@fontsource/gowun-batang/400.css'
import '@fontsource/eb-garamond/latin-500.css'
import './style.css'
import './paper.css'
import Exterior from './Exterior'
import Panels from './Panels'
import { useMusic, chime } from './music'
import { hours } from './hotel'
const params = new URLSearchParams(location.search)
const preview = encodeURIComponent(params.get('preview') || 'live')
async function api(action, payload = {}) {
  const response = await fetch('/api/' + action + '?preview=' + preview, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  const result = await response.json()
  if (result.error) throw Error(result.error)
  return result
}
function App() {
  const [data, setData] = useState(null)
  const [now, setNow] = useState(Date.now)
  const [panel, setPanel] = useState({})
  const [sequence, setSequence] = useState(null)
  const [error, setError] = useState('')
  const [offline, setOffline] = useState(false)
  const [busy, setBusy] = useState(false)
  const current = useRef(null)
  const offset = useRef(0)
  function show(page, id, origin) {
    setError('')
    if (page === 'mail') localStorage.setItem('letter-' + current.current?.stay?.id, 'read')
    setPanel({ page, id, origin })
  }
  function checkIn(d = data) {
    show(!d?.me ? 'login' : !d.me.name ? 'name' : 'in')
  }
  function update(next) {
    const prev = current.current
    if (prev && prev.now > next.now && prev.now - next.now < 30000) return
    offset.current = next.now - Date.now()
    current.current = next
    setOffline(false)
    setData(next)
    setNow(next.now)
    if (prev?.me && !next.me) {
      setSequence(null)
      show()
    }
    if (prev && !prev.stay && next.stay) {
      show()
      setSequence({ page: 'key', id: next.stay.id })
    }
    if (prev && !next.stay && !hours(next.now).open && hours(prev.now).open) show()
    if (prev?.stay && !next.stay) {
      const old = next.me?.history.find((s) => s.id === prev.stay.id)
      show()
      if (old && old.reason !== 'disconnect') {
        const closing = old.reason === 'closing'
        setSequence({
          page: 'receipt',
          id: old.id,
          closing,
          remaining: closing ? [] : prev.rooms.filter((p) => p.id !== old.id),
        })
      } else setSequence(null)
    }
    if (!prev && params.has('login')) {
      if (params.get('login') === 'ok' && !next.stay && hours(next.now).open) checkIn(next)
      if (params.get('login') === 'error') {
        show('login')
        setError('로그인을 다시 시도해 주세요.')
      }
      history.replaceState({}, '', location.pathname)
    }
  }
  // Keep the facade visible while the lamps change, before lifting the key or receipt.
  useEffect(() => {
    if (!sequence) return
    const delay = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1120
    const timer = setTimeout(() => {
      setSequence(null)
      show(sequence.page, sequence.id)
    }, delay)
    return () => clearTimeout(timer)
  }, [sequence])
  async function refresh() {
    try {
      update(await api('state'))
    } catch {
      setOffline(true)
    }
  }
  async function act(action, payload, then) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const next = await api(action, payload)
      update(next)
      then?.(next)
    } catch (e) {
      setError(e instanceof TypeError ? '연결을 확인해 주세요.' : e.message)
      refresh()
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    refresh()
    const poll = setInterval(refresh, 4000)
    const tick = setInterval(() => {
      const time = Date.now() + offset.current
      setNow(time)
      if (current.current && hours(time).open !== hours(current.current.now).open) refresh()
    }, 500)
    window.addEventListener('focus', refresh)
    return () => {
      clearInterval(poll)
      clearInterval(tick)
      window.removeEventListener('focus', refresh)
    }
  }, [])
  const music = useMusic(data, now, offset, (index) => api('track', { index }).catch(() => setOffline(true)))
  const alarm = data?.stay?.alarm
  const ringing = useRef(null)
  useEffect(() => {
    if (alarm && now >= alarm && ringing.current !== alarm && hours(now).open) {
      ringing.current = alarm
      chime()
      show('ring')
      api('alarm', { at: null })
        .then(update)
        .catch(() => setOffline(true))
    }
  }, [alarm, now])
  const small = data?.stay && data.rooms.length <= 5
  useEffect(() => {
    const key = 'letter-' + data?.stay?.id
    if (small && !sequence && !panel.page && !localStorage.getItem(key)) {
      const timer = setTimeout(() => {
        show('mail')
      }, 12000)
      return () => clearTimeout(timer)
    }
  }, [small, panel.page, data?.stay?.id, sequence])
  return (
    <>
      <Exterior {...{ data, now, show, music, panel, sequence }} checkIn={() => checkIn()} />
      {data && panel.page && (
        <Panels key={panel.page} {...{ data, now, panel, act, checkIn, show, busy, error, music }} />
      )}
      {offline && (
        <button className="offline" onClick={refresh}>
          연결이 끊겼어요. 다시 연결
        </button>
      )}
    </>
  )
}
createRoot(document.getElementById('root')).render(<App />)
