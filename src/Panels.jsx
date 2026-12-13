import React, { useState, useEffect, useRef } from 'react'
import { X, ChevronLeft, ChevronRight, Flag, Volume2, VolumeX, Settings } from 'lucide-react'
import { ObjectArt, RoomArt, Label } from './Exterior'
import { purposes, wingName, hours, minute, clock, dateOf, duration, checkText } from './hotel'
import { audioOn } from './music'
import Guestbook from './Guestbook'
import Receipt from './Receipt'

function Heading({ children, art, size = 82 }) {
  return (
    <>
      {art != null && <ObjectArt index={art} size={size} />}
      <h2>{children}</h2>
    </>
  )
}
function Name({ data: { me }, act, show }) {
  const [name, setName] = useState(me.name)
  const [error, setError] = useState('')
  const edit = !!me.name
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const msg = checkText(name.trim(), true)
        if (msg) return setError(msg)
        act('name', { name }, () => show(edit ? 'settings' : 'in'))
      }}
    >
      <Heading art={7}>{edit ? '닉네임 변경' : '어떻게 불러 드릴까요?'}</Heading>
      <label className="field">
        닉네임
        <input
          autoFocus
          value={name}
          maxLength={8}
          placeholder="한글, 영문, 숫자 2~8자"
          onChange={(e) => {
            setName(e.target.value)
            setError('')
          }}
        />
      </label>
      <p className={error ? 'warn' : 'hint'}>{error || '발코니에 표시돼요. 실명은 피해주세요.'}</p>
      <button className="primary" disabled={!name.trim() || name === me.name}>
        {edit ? '변경하기' : '다음'}
      </button>
    </form>
  )
}
function CheckIn({ data: { wings }, act, music }) {
  const [wing, setWing] = useState(() => wings.findIndex((n) => n > 0))
  const [purpose, setPurpose] = useState(null)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        audioOn()
        act('in', { wing, purpose }, () => {
          music.play()
        })
      }}
    >
      <Heading art={2} size={68}>
        체크인
      </Heading>
      <fieldset>
        <legend>머물 동</legend>
        <div className="wings">
          {wings.map((n, i) => (
            <button type="button" disabled={!n} key={i} aria-pressed={wing === i} onClick={() => setWing(i)}>
              {wingName(i)}
              <small>{n ? n + '실 남음' : '만실'}</small>
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>오늘 밤 할 일</legend>
        <div className="purposes">
          {purposes.map((label, i) => (
            <button type="button" key={i} aria-pressed={purpose === i} onClick={() => setPurpose(i)}>
              <RoomArt purpose={i} />
              {label}
            </button>
          ))}
        </div>
      </fieldset>
      <button className="primary" disabled={purpose === null || !wings[wing]}>
        체크인하기
      </button>
    </form>
  )
}
function Alarm({ data: { stay }, act, now, show }) {
  const [at, setAt] = useState('')
  const end = hours(now).end
  const [h, m] = at.split(':').map(Number)
  const target = end + ((h < 3 ? h : h - 24) * 60 + m - 180) * minute
  const valid = target > now && target < end
  return (
    <>
      <Heading art={1}>알람 서비스</Heading>
      {stay.alarm ? (
        <>
          <p>예약한 알람</p>
          <time>{clock(stay.alarm)}</time>
          <button className="secondary" onClick={() => act('alarm', { at: null })}>
            알람 해제
          </button>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (valid) {
              audioOn()
              act('alarm', { at: target }, () => show())
            }
          }}
        >
          <input
            aria-label="알람 시각"
            type="time"
            required
            value={at}
            onChange={(e) => setAt(e.target.value)}
          />
          <div className="shortcuts">
            {[10, 20, 30].map((n) => (
              <button
                type="button"
                key={n}
                onClick={() => setAt(clock(now + n * minute))}
                disabled={now + n * minute >= end}
              >
                {n}분 뒤
              </button>
            ))}
          </div>
          <p className={at && !valid ? 'warn' : 'hint'}>
            {at && !valid
              ? '지금부터 새벽 3시 사이로 선택해 주세요.'
              : '알람이 울릴 때까지 이 탭을 열어 두세요.'}
          </p>
          <button className="primary" disabled={!valid}>
            설정하기
          </button>
        </form>
      )}
    </>
  )
}
function Membership({ data: { me }, show }) {
  return (
    <>
      <Heading>멤버십 카드</Heading>
      <div className="membership">
        <strong>Hotel ON</strong>
        <div>
          {me.name} {me.count >= 5 && <b>VIP</b>}
        </div>
        <span>누적 투숙 {me.count}회</span>
        <ObjectArt index={4} size={76} />
      </div>
      <button className="listButton" onClick={() => show('history')}>
        투숙 기록부
        <ChevronRight />
      </button>
      <button className="listButton" onClick={() => show('settings')}>
        계정 설정
        <Settings />
      </button>
    </>
  )
}
function Body(props) {
  const {
    data,
    show,
    act,
    music,
    panel: { page, id },
    checkIn,
    now,
  } = props
  const { me, stay, rooms } = data
  const person = rooms.find((p) => p.id === id)
  const close = () => show()
  const reservation = me?.history.find((s) => s.id === id)
  const staying = ['mail', 'leave', 'alarm', 'ring', 'key', 'music'].includes(page)
  if (staying && !stay) return <Heading>체크아웃하셨습니다.</Heading>
  switch (page) {
    case 'login':
      return (
        <>
          <Heading art={7} size={130}>
            호텔 온에 오신 걸 환영합니다
          </Heading>
          {data.google ? (
            <a href="/api/google" className="secondary">
              Google로 계속하기
            </a>
          ) : (
            <>
              <button className="secondary" disabled>
                Google로 계속하기
              </button>
              <p className="hint">소셜 로그인 연결 전입니다.</p>
              <button className="primary" onClick={() => act('demo', {}, checkIn)}>
                미리보기로 입장
              </button>
            </>
          )}
        </>
      )
    case 'name':
      return <Name {...props} />
    case 'in':
      return <CheckIn {...props} />
    case 'key':
      return (
        <>
          <ObjectArt index={2} size={154} />
          <h2>
            {wingName(stay.wing)} {stay.room}호
          </h2>
          <p>{me.name}님, 편히 머무세요.</p>
        </>
      )
    case 'room':
      return person ? (
        <>
          <RoomArt purpose={person.purpose} />
          <Label person={person} />
          {person.id !== stay?.id && (
            <button className="report" onClick={() => show('flagRoom', id)}>
              <Flag size={15} />
              닉네임 신고
            </button>
          )}
        </>
      ) : (
        <p>손님이 체크아웃하셨어요.</p>
      )
    case 'book':
      return <Guestbook {...props} />
    case 'alarm':
      return <Alarm {...props} />
    case 'ring':
      return (
        <>
          <Heading art={1}>예약하신 시간입니다</Heading>
          <time>{clock(now)}</time>
          <button className="primary" onClick={close}>
            확인
          </button>
        </>
      )
    case 'member':
      return <Membership {...props} />
    case 'history':
      return (
        <>
          <Heading>투숙 기록부</Heading>
          {!me.history.length && <p>체크아웃하면 영수증이 여기에 보관됩니다.</p>}
          {me.history.map((s) => (
            <button className="listButton" key={s.id} onClick={() => show('past', s.id)}>
              {dateOf(s.in)}
              <small>{duration(s)}</small>
              <ChevronRight />
            </button>
          ))}
        </>
      )
    case 'settings':
      return (
        <>
          <Heading>계정 설정</Heading>
          <button className="listButton" onClick={() => show('name')}>
            닉네임 변경<span>{me.name}</span>
            <ChevronRight />
          </button>
          <button className="listButton" disabled={!!stay} onClick={() => act('logout', {}, close)}>
            로그아웃
            <ChevronRight />
          </button>
          <button className="listButton warn" disabled={!!stay} onClick={() => show('delete')}>
            회원 탈퇴
            <ChevronRight />
          </button>
          {stay && <p className="hint">로그아웃과 탈퇴는 체크아웃 후에 가능해요.</p>}
        </>
      )
    case 'delete':
      return (
        <>
          <Heading>탈퇴하시겠어요?</Heading>
          <p>방명록과 투숙 기록이 모두 삭제됩니다.</p>
          <div className="actions">
            <button className="secondary" onClick={() => show('settings')}>
              취소
            </button>
            <button className="primary" onClick={() => act('delete', {}, close)}>
              탈퇴하기
            </button>
          </div>
        </>
      )
    case 'leave':
      return (
        <>
          <Heading art={6} size={110}>
            체크아웃하시겠어요?
          </Heading>
          <div className="actions">
            <button className="secondary" onClick={close}>
              취소
            </button>
            <button className="primary" onClick={() => act('out')}>
              체크아웃
            </button>
          </div>
        </>
      )
    case 'past':
    case 'receipt':
      return reservation ? <Receipt stay={reservation} act={act} /> : <p>기록을 찾을 수 없어요.</p>
    case 'flagNote':
    case 'flagRoom':
      return (
        <>
          <Heading>{page === 'flagNote' ? '이 글을' : '이 닉네임을'} 신고할까요?</Heading>
          <div className="actions">
            <button className="secondary" onClick={() => show(page === 'flagNote' ? 'book' : 'room', id)}>
              취소
            </button>
            <button className="primary" onClick={() => act('report', { id }, () => show('reported'))}>
              신고하기
            </button>
          </div>
        </>
      )
    case 'reported':
      return (
        <>
          <Heading>신고를 접수했습니다</Heading>
          <button className="primary" onClick={close}>
            확인
          </button>
        </>
      )
    case 'mail':
    case 'music':
      return (
        <>
          <Heading art={page === 'mail' ? 3 : 8} size={104}>
            {page === 'mail' ? '마지막까지 함께한 손님께' : '라운지 방송'}
          </Heading>
          <p className="letter">
            {page === 'mail'
              ? '어느덧 창에 남은 불빛이 몇 개 없네요. 아직 깨어 계신 손님을 위해 이 곡을 골랐습니다.'
              : [
                  '한 음씩 천천히 쌓이는 화음을 따라 잠시 숨을 돌려 보세요.',
                  '익숙한 선율에 귀를 기울이며 잠시 쉬어 가세요.',
                  '오늘 밤의 끝에 작은 기쁨이 남기를 바랍니다.',
                ][music.index]}
          </p>
          <p className="signature">호텔 온 지배인 드림</p>
          <button
            className="listButton"
            onClick={music.toggle}
            aria-label={music.muted ? '라운지 음악 켜기' : '라운지 음소거'}
          >
            <span>
              {music.title}
              <small>{music.by}</small>
            </span>
            {music.muted ? <VolumeX /> : <Volume2 />}
          </button>
        </>
      )
    default:
      return null
  }
}
const backs = { settings: 'member', history: 'member', past: 'history', delete: 'settings', flagNote: 'book' }
export default function Panels(props) {
  const {
    show,
    error,
    busy,
    panel: { page },
    data,
  } = props
  const ref = useRef()
  const origin = props.panel.origin
  const back = page === 'name' && data.me?.name ? 'settings' : backs[page]
  const ticket = page === 'receipt' || page === 'past'
  useEffect(() => {
    const el = ref.current
    el.showModal()
    el.querySelector('input:not([type=checkbox])')?.focus()
    const timeout = page === 'key' ? setTimeout(() => show(), 2200) : null
    return () => {
      clearTimeout(timeout)
      el.close()
    }
  }, [])
  const close = () => {
    if (!busy) show()
  }
  return (
    <dialog
      ref={ref}
      aria-label={page === 'book' ? '로비 방명록' : page === 'room' ? '객실 창문' : '호텔 서비스'}
      style={origin ? { '--from-x': origin.x + 'px', '--from-y': origin.y + 'px' } : undefined}
      className={page + (ticket ? ' receipt' : '')}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <section className="paper" aria-busy={busy}>
        {back && (
          <button className="icon back" aria-label="뒤로" onClick={() => show(back)}>
            <ChevronLeft />
          </button>
        )}
        <button className="icon close" aria-label="닫기" onClick={close}>
          <X />
        </button>
        <Body {...props} />
        {error && (
          <p role="alert" className="warn">
            {error}
          </p>
        )}
      </section>
    </dialog>
  )
}
