import { useEffect, useState, useRef } from 'react'
import { hours } from './hotel'

// Piano miniatures, sequenced from notes. No recording, sample or MIDI file is loaded.
const chords = [
  [48, 52, 55, 60, 64],
  [48, 50, 57, 62, 65],
  [47, 50, 55, 62, 65],
  [48, 52, 55, 60, 64],
  [48, 52, 57, 64, 69],
  [48, 50, 54, 57, 62],
  [47, 50, 55, 62, 67],
  [47, 48, 52, 55, 60],
  [45, 48, 52, 55, 60],
  [38, 45, 50, 54, 60],
  [43, 47, 50, 55, 59],
  [43, 46, 52, 55, 61],
  [41, 45, 50, 57, 62],
  [41, 44, 50, 53, 59],
  [40, 43, 48, 55, 60],
  [40, 41, 45, 48, 53],
  [38, 41, 45, 48, 53],
  [31, 38, 43, 47, 53],
  [36, 40, 43, 48, 52],
]
const prelude = chords.flatMap((c) =>
  Array.from({ length: 16 }, (_, i) => [c[[0, 1, 2, 3, 4, 2, 3, 4][i % 8]]]),
)
const joy = [
  [64, 64, 65, 67],
  [67, 65, 64, 62],
  [60, 60, 62, 64],
  [64, 0, 62, 62],
  [64, 64, 65, 67],
  [67, 65, 64, 62],
  [60, 60, 62, 64],
  [62, 0, 60, 60],
  [62, 62, 64, 60],
  [62, 64, 65, 64, 60],
  [62, 64, 65, 64, 62],
  [60, 62, 55, 0],
  [64, 64, 65, 67],
  [67, 65, 64, 62],
  [60, 60, 62, 64],
  [62, 0, 60, 60],
].flatMap((bar, i) => {
  const tones = [
    [48, 55, 60],
    [43, 50, 59],
    [48, 55, 60],
    [43, 50, 55],
  ][i % 4]
  const tune =
    bar.length === 5 ? [bar[0], 0, bar[1], bar[2], bar[3], 0, bar[4], 0] : bar.flatMap((n) => [n, 0])
  return tune.map((n, j) => [n, i % 8 === 7 && j >= 4 ? 48 : tones[[0, 1, 2, 1][j % 4]]])
})
const star = [
  60, 60, 67, 67, 69, 69, 67, 0, 65, 65, 64, 64, 62, 62, 60, 0, 67, 67, 65, 65, 64, 64, 62, 0, 67, 67, 65, 65,
  64, 64, 62, 0, 60, 60, 67, 67, 69, 69, 67, 0, 65, 65, 64, 64, 62, 62, 60, 0,
]
const variations = star.flatMap((n, i) => {
  const bass = [
    48, 48, 41, 48, 41, 48, 43, 48, 48, 41, 48, 43, 48, 41, 48, 43, 48, 48, 41, 48, 41, 48, 43, 48,
  ][Math.floor(i / 2)]
  return [[n, bass], [bass + 7], [bass + 12], [bass + 7]]
})
export const playlist = [
  { title: '프렐류드 C장조', by: '요한 제바스티안 바흐', notes: prelude, beat: 215 },
  { title: '작은 별 변주곡', by: '볼프강 아마데우스 모차르트', notes: variations, beat: 210 },
  { title: '환희의 송가', by: '루트비히 판 베토벤', notes: joy, beat: 360 },
]
const length = (s) => s.notes.length * s.beat + 3000
const cycle = playlist.reduce((sum, s) => sum + length(s), 0)
export function position(t) {
  let offset = (t - hours(t).start) % cycle
  for (const [index, s] of playlist.entries()) {
    if (offset < length(s)) return { ...s, index, offset }
    offset -= length(s)
  }
}
let context, bus
export function audioOn() {
  if (!window.AudioContext) return
  if (!context) {
    context = new AudioContext()
    bus = context.createGain()
    bus.connect(context.destination)
  }
  return context.resume()
}
function tone(pitch, start, volume, node) {
  const gain = context.createGain()
  gain.gain.setValueAtTime(0.00001, start)
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.018)
  gain.gain.exponentialRampToValueAtTime(0.00001, start + 2.8)
  gain.connect(node)
  const hz = 440 * 2 ** ((pitch - 69) / 12)
  const osc = context.createOscillator()
  osc.setPeriodicWave(
    context.createPeriodicWave(new Float32Array(6), new Float32Array([0, 1, 0.25, 0.14, 0.035, 0.02])),
  )
  osc.frequency.value = hz
  osc.connect(gain)
  osc.start(start)
  osc.stop(start + 3)
  osc.onended = () => gain.disconnect()
}
export function chime() {
  if (!context) return
  ;[72, 76, 79, 84, 79, 76, 72].forEach((n, i) =>
    tone(n, context.currentTime + i * 0.42, 0.14, context.destination),
  )
}
export function useMusic(data, now, offset, mark) {
  const [muted, setMuted] = useState(true)
  const song = position(now)
  const active = !!data?.stay && hours(now).open
  const recorded = useRef('')
  const play = async () => {
    try {
      await audioOn()
      setMuted(context?.state !== 'running')
    } catch {
      setMuted(true)
    }
  }
  useEffect(() => {
    if (muted || !active || !context) return
    let last = 0
    function schedule() {
      const t = Date.now() + offset.current
      const { end, open } = hours(t)
      bus.gain.setTargetAtTime(open ? Math.min(1, (end - t) / 900000) : 0, context.currentTime, 0.1)
      if (!open) return
      const { beat, notes, offset: ms } = position(t)
      const first = Math.ceil(ms / beat)
      for (let i = first; i < notes.length && i * beat < ms + 1000; i++) {
        const at = t - ms + i * beat
        if (at <= last) continue
        last = at
        notes[i].forEach((n, k) => {
          if (n) tone(n, context.currentTime + (at - t) / 1000, k ? 0.027 : 0.074, bus)
        })
      }
    }
    schedule()
    const interval = setInterval(schedule, 180)
    return () => {
      clearInterval(interval)
      bus.gain.setTargetAtTime(0, context.currentTime, 0.04)
    }
  }, [muted, active])
  useEffect(() => {
    const key = data?.stay?.id + '-' + song.index
    if (active && !muted && key !== recorded.current) {
      recorded.current = key
      mark(song.index)
    }
  }, [active, muted, song.index, data?.stay?.id])
  return { ...song, muted, play, toggle: () => (muted ? play() : setMuted(true)) }
}
