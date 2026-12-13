import React, { useEffect, useState } from 'react'
import { Download, Share2 } from 'lucide-react'
import { dateOf, duration, clock, wingName } from './hotel'
import { playlist } from './music'

export function receiptRows(s) {
  return [
    ['객실', wingName(s.wing) + ' ' + s.room + '호'],
    ['체크인', clock(s.in)],
    ['체크아웃', clock(s.out)],
    ['머문 시간', duration(s)],
    ['알람 서비스', s.services.length ? s.services.length + '회' : '이용 내역 없음'],
    ['함께 들은 곡', s.tracks.length ? '' : '없음'],
    ...s.tracks.map((i) => [playlist[i].title, playlist[i].by.split(' ').at(-1)]),
  ]
}
async function drawTicket(stay) {
  const image = new Image()
  image.src = '/art/print.webp'
  await Promise.all([image.decode(), document.fonts.ready])
  const rows = receiptRows(stay)
  const canvas = document.createElement('canvas')
  const h = 362 + rows.length * 34
  canvas.width = 840
  canvas.height = h * 2
  const c = canvas.getContext('2d')
  c.scale(2, 2)
  const token = (k) => getComputedStyle(document.documentElement).getPropertyValue('--' + k)
  c.fillStyle = token('color-paper')
  c.fillRect(0, 0, 420, h)
  c.globalCompositeOperation = 'destination-out'
  for (let x = 10; x < 420; x += 20)
    for (const y of [0, h]) {
      c.beginPath()
      c.arc(x, y, 5, 0, Math.PI * 2)
      c.fill()
    }
  c.globalCompositeOperation = 'source-over'
  c.fillStyle = token('color-ink')
  c.strokeStyle = token('color-rule')
  c.textAlign = 'center'
  const font = (n) => {
    c.font = '700 ' + n + 'px ' + token('font-body')
  }
  font(24)
  c.fillText('숙박 영수증', 210, 52)
  c.globalCompositeOperation = 'multiply'
  c.drawImage(image, 90, 62, 240, 160)
  c.globalCompositeOperation = 'source-over'
  font(16)
  c.fillText(dateOf(stay.in), 210, 242)
  c.setLineDash([4, 4])
  for (const y of [264, h - 64]) {
    c.beginPath()
    c.moveTo(32, y)
    c.lineTo(388, y)
    c.stroke()
  }
  rows.forEach(([label, value], i) => {
    font(i >= 6 ? 14 : 16)
    c.textAlign = 'left'
    c.fillText(label, 32, 294 + i * 34)
    c.textAlign = 'right'
    c.fillText(value, 388, 294 + i * 34)
  })
  c.textAlign = 'center'
  font(15)
  c.fillText('편안한 밤 되세요.', 210, h - 30)
  return canvas.toDataURL('image/png')
}
export default function Receipt({ stay, act }) {
  const [src, setSrc] = useState('')
  const [message, setMessage] = useState('')
  useEffect(() => {
    drawTicket(stay)
      .then(setSrc)
      .catch(() => setMessage('영수증 이미지를 만들 수 없어요.'))
  }, [stay.id])
  const filename = 'Hotel-ON-' + dateOf(stay.in) + '.png'
  async function share() {
    try {
      const blob = await (await fetch(src)).blob()
      const files = [new File([blob], filename, { type: 'image/png' })]
      if (navigator.canShare?.({ files })) await navigator.share({ files })
      else if (navigator.clipboard?.write && window.ClipboardItem) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
        setMessage('영수증 이미지를 복사했어요.')
      } else setMessage('이 브라우저에서는 이미지를 저장한 뒤 공유해 주세요.')
    } catch (e) {
      if (e.name !== 'AbortError') setMessage('공유할 수 없어요. 이미지를 저장해 주세요.')
    }
  }
  return (
    <>
      {src ? (
        <img
          className="ticket"
          src={src}
          alt={'숙박 영수증 ' + dateOf(stay.in) + ' ' + receiptRows(stay).flat().join(' ')}
        />
      ) : (
        <p>{message || '영수증을 준비하고 있어요.'}</p>
      )}
      <div className="actions">
        <a className="primary" href={src || undefined} download={filename}>
          <Download />
          이미지 저장
        </a>
        <button className="secondary" disabled={!src} onClick={share}>
          <Share2 />
          공유하기
        </button>
      </div>
      {src && message && <p role="status">{message}</p>}
      {stay.score === undefined ? (
        <div className="survey">
          오늘 밤 덜 외로웠나요?
          {[true, false].map((value) => (
            <button key={String(value)} onClick={() => act('score', { id: stay.id, value })}>
              {value ? '네' : '아니요'}
            </button>
          ))}
        </div>
      ) : (
        <p className="survey">응답해 주셔서 고맙습니다.</p>
      )}
    </>
  )
}
