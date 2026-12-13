import React from 'react'
import { ArrowUp, Volume2, VolumeX } from 'lucide-react'
import { hours, clock, countdown, kst, wingName } from './hotel'

export function ObjectArt({ index, size = 64 }) {
  return (
    <span
      className="object"
      aria-hidden
      style={{ width: size, backgroundPosition: (index % 3) * 50 + '% ' + Math.floor(index / 3) * 50 + '%' }}
    />
  )
}
export function RoomArt({ purpose }) {
  return (
    <div
      className="roomArt"
      style={{ backgroundPosition: (purpose % 2) * 100 + '% ' + Math.floor(purpose / 2) * 100 + '%' }}
    />
  )
}
export function Label({ person }) {
  return (
    <span className="plaque">
      {person.vip && <small>VIP</small>}
      {person.name}
    </span>
  )
}
// Pixel centres of the arch openings on the 1672 × 941 night painting.
const columns = [310, 402, 493, 584, 739, 831, 924, 1078, 1167, 1254, 1342]
const rows = [636, 538, 440, 342]
const windows = rows.flatMap((y, floor) =>
  columns.map((x, col) => ({
    room: (floor + 1) * 100 + col + 1,
    left: (x / 1672) * 100 + '%',
    top: (y / 941) * 100 + '%',
  })),
)

function Balcony({ address, person, mine, show }) {
  const { room, left, top } = address
  function visit(event) {
    const rect = event.currentTarget.getBoundingClientRect()
    show('room', person.id, {
      x: rect.x + rect.width / 2 - window.innerWidth / 2,
      y: rect.y + rect.height / 2 - window.innerHeight / 2,
    })
  }
  return (
    <div className={'balcony' + (person ? ' lit' : '') + (mine ? ' mine' : '')} style={{ left, top }}>
      <span className="light" aria-hidden />
      {person && (
        <button className="window" onClick={visit} aria-label={room + '호 창문'}>
          {mine && <Label person={person} />}
        </button>
      )}
    </div>
  )
}

function MenuItem({ index, label, onClick }) {
  return (
    <button className="item" onClick={onClick}>
      <ObjectArt index={index} size={46} />
      {label}
    </button>
  )
}
const snowflakes = Array.from({ length: 25 }, (_, i) => (
  <i
    key={i}
    style={{
      left: i * 4.1 + '%',
      animationDelay: -((i * 3.67) % 18) + 's',
      animationDuration: 14 + (i % 8) + 's',
      width: 2 + (i % 3),
    }}
  />
))
export default function Exterior({ data, now, show, checkIn, music, panel, sequence }) {
  const { open: operating, next, end } = hours(now)
  const open = operating || sequence?.closing || !!data?.stay
  const zoom = panel.page === 'room' ? panel.origin : null
  const { me, stay, rooms, total, visited, wing } = data || {}
  const closing = sequence?.closing || (open && (!operating || end - now <= 15 * 60000))
  const guests = new Map((sequence?.remaining ?? rooms ?? []).map((p) => [p.room, p]))
  const stamp = kst(now)
  const date =
    Number(stamp.slice(5, 7)) +
    '월 ' +
    Number(stamp.slice(8, 10)) +
    '일 ' +
    '일월화수목금토'[new Date(stamp).getUTCDay()] +
    '요일'
  return (
    <main
      inert={sequence ? '' : undefined}
      className={'stage ' + (open ? 'night' : 'day') + (stay ? ' staying' : '')}
    >
      <h1 className="visually-hidden">Hotel ON</h1>
      <div
        className="camera"
        style={zoom ? { transform: 'scale(2.5) translate(' + -zoom.x + 'px,' + -zoom.y + 'px)' } : undefined}
      >
        <span className="sky" aria-hidden />
        <svg className="trail" viewBox="0 0 100 120" preserveAspectRatio="none" aria-hidden>
          <path
            d="M98 0 Q12 14 20 68 T4 122"
            fill="none"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeDasharray="4 5 4 7"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <div
          className="world"
          style={{ '--dimming': closing ? 0.48 * (1 - Math.max(0, end - now) / 900000) : 0 }}
        >
          <img
            className="painting"
            src={open ? '/art/full.webp' : '/art/day.webp'}
            alt="눈 내리는 언덕 위 호텔 온의 네 층과 정문, 작은 흰 토끼"
            fetchpriority="high"
          />
          {windows.map((address) => {
            const person = open ? guests.get(address.room) : null
            return (
              <Balcony
                key={address.room}
                address={address}
                person={person}
                mine={!!stay && person?.id === stay.id}
                show={show}
              />
            )
          })}
          {open && !stay && !sequence && (
            <button className="door" disabled={!data} onClick={checkIn} aria-label="정문으로 체크인" />
          )}
        </div>
      </div>
      <div className="snow" aria-hidden>
        {snowflakes}
      </div>
      <div className="hud">
        <header>
          <div className="time">
            <time>{clock(now)}</time>
            <div>{stay ? wingName(wing) + ' ' + stay.room + '호' : date}</div>
            {stay && <div className="arrived">체크인 {clock(stay.in)}</div>}
          </div>
          <div className="census">
            {open ? (
              <>
                <div>
                  지금 투숙객 <b>{total ?? '–'}</b>명
                </div>
                <span className="divider" />
                <div>
                  오늘 밤 다녀간 손님 <b>{visited ?? '–'}</b>명
                </div>
              </>
            ) : (
              <div className="opening">
                오늘 저녁 6시에 문을 엽니다<time>{countdown(next - now)}</time>
              </div>
            )}
          </div>
          <nav aria-label="호텔 서비스">
            <MenuItem index={0} label="방명록" onClick={() => show('book')} />
            {stay && <MenuItem index={1} label="알람" onClick={() => show('alarm')} />}
            {me?.name && <MenuItem index={5} label="멤버십" onClick={() => show('member')} />}
            {stay && <MenuItem index={6} label="체크아웃" onClick={() => show('leave')} />}
          </nav>
        </header>
        {open && !stay && !sequence && (
          <button className="entry" onClick={checkIn} disabled={!data}>
            <ArrowUp size={28} strokeWidth={1.6} />
            <span className="plaque">체크인 하러 가기</span>
          </button>
        )}
        {stay && (
          <footer>
            <div className="radio">
              <button className="track" onClick={() => show('music')}>
                <span className={'disc' + (music.muted ? ' paused' : '')} />
                <span>
                  {music.title}
                  <small>{music.by}</small>
                </span>
              </button>
              <button
                className="sound"
                aria-label={music.muted ? '음악 켜기' : '음소거'}
                onClick={music.toggle}
              >
                {music.muted ? <VolumeX /> : <Volume2 />}
              </button>
            </div>
            <div className="departure">{closing ? '소등까지 ' + countdown(end - now) : '체크아웃 03:00'}</div>
            {rooms.length <= 5 && <MenuItem index={3} label="엽서" onClick={() => show('mail')} />}
          </footer>
        )}
      </div>
    </main>
  )
}
