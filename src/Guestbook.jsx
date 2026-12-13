import React, { useState, useRef } from 'react'
import { ChevronLeft, ChevronRight, Flag, PenLine, BookOpen } from 'lucide-react'
import { ObjectArt } from './Exterior'
import { dateOf, clock, checkText } from './hotel'
import './guestbook.css'

const perPage = 2
export default function Guestbook({ data: { notes, stay }, act, show, busy }) {
  const [text, setText] = useState('')
  const [anonymous, setAnonymous] = useState(true)
  const [writing, setWriting] = useState(false)
  const [selected, setSelected] = useState(1)
  const field = useRef()
  const pages = Math.max(1, Math.ceil(notes.length / perPage))
  const page = Math.min(pages, selected)
  const first = Math.max(1, Math.min(page - 1, pages - 2))
  const error = checkText(text.trim())
  function submit(e) {
    e.preventDefault()
    if (error || busy) return
    act('note', { text, anonymous }, () => {
      setText('')
      setSelected(1)
      setWriting(false)
    })
  }
  function flip() {
    if (!writing && stay) requestAnimationFrame(() => field.current?.focus())
    setWriting(!writing)
  }
  return (
    <>
      <div className={'spread' + (writing ? ' writing' : '')}>
        <section className="leaf leftPage">
          <h2>로비 방명록</h2>
          <div className="notes" key={page} aria-live="polite">
            {!notes.length && (
              <div className="blank">
                <img src="/art/print.webp" alt="눈 쌓인 호텔 온과 토끼" />
                <p>아직 첫 장이 비어 있어요.</p>
              </div>
            )}
            {notes.slice((page - 1) * perPage, page * perPage).map((n) => (
              <article key={n.id}>
                <div className="byline">
                  <strong>{n.name}</strong>
                  <small>
                    {dateOf(n.time).slice(5)} {clock(n.time)}
                  </small>
                  <button aria-label="글 신고" className="icon" onClick={() => show('flagNote', n.id)}>
                    <Flag />
                  </button>
                </div>
                <p>{n.text}</p>
              </article>
            ))}
          </div>
          <div className="pager" role="group" aria-label="방명록 페이지">
            <button
              className="icon"
              disabled={page === 1}
              aria-label="앞장"
              onClick={() => setSelected(page - 1)}
            >
              <ChevronLeft />
            </button>
            {Array.from({ length: Math.min(3, pages) }, (_, i) => first + i).map((n) => (
              <button
                key={n}
                aria-label={n + '쪽'}
                aria-current={page === n ? 'page' : undefined}
                onClick={() => setSelected(n)}
              >
                {n}
              </button>
            ))}
            <button
              className="icon"
              disabled={page === pages}
              aria-label="다음 장"
              onClick={() => setSelected(page + 1)}
            >
              <ChevronRight />
            </button>
          </div>
        </section>
        <section className="leaf rightPage">
          {stay ? (
            <form onSubmit={submit}>
              <h2>오늘 밤의 한 줄</h2>
              <textarea
                ref={field}
                maxLength={120}
                value={text}
                placeholder="이곳에 글을 남겨 주세요."
                aria-label="방명록 내용"
                onChange={(e) => setText(e.target.value)}
              />
              <div className="byline">
                <label>
                  <input
                    type="checkbox"
                    checked={anonymous}
                    onChange={(e) => setAnonymous(e.target.checked)}
                  />{' '}
                  익명
                </label>
                <small>{text.length} / 120</small>
              </div>
              {text && error && (
                <p className="warn" role="alert">
                  {error}
                </p>
              )}
              <button className="primary" disabled={!!error || busy}>
                남기기
              </button>
            </form>
          ) : (
            <>
              <h2>손님께</h2>
              <div className="dedication">
                <p>
                  누군가 남겨 둔 한 줄이
                  <br />
                  오늘 밤 창가의 작은 불빛처럼
                  <br />
                  곁에 머물기를 바랍니다.
                </p>
                <p className="signature">호텔 온 지배인 드림</p>
                <ObjectArt index={4} size={66} />
              </div>
            </>
          )}
        </section>
      </div>
      <button className="flip" onClick={flip}>
        {writing ? <BookOpen /> : <PenLine />}
        {writing ? '방명록 읽기' : stay ? '글 남기기' : '지배인의 편지'}
      </button>
    </>
  )
}
