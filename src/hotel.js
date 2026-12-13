export const hour = 3600000
export const minute = 60000
export const purposes = ['공부', '작업', '독서', '취미와 휴식']
export const wingName = (index) =>
  String.fromCharCode(65 + (index % 26)) + (index >= 26 ? Math.floor(index / 26) + 1 : '') + '동'
export const pad = (n) => String(n).padStart(2, '0')
export const kst = (ms) => new Date(ms + 9 * hour).toISOString()
export const dateOf = (ms) => kst(ms).slice(0, 10).replaceAll('-', '.')
export const clock = (ms) => kst(ms).slice(11, 16)
export function hours(ms) {
  const start = Math.floor((ms - 9 * hour) / (24 * hour)) * 24 * hour + 9 * hour
  const end = start + 9 * hour
  return { open: ms < end, start, end, next: start + 24 * hour }
}
export function countdown(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(pad).join(':')
}
export function duration(stay) {
  const minutes = Math.floor((stay.out - stay.in) / minute)
  return minutes
    ? (minutes >= 60 ? Math.floor(minutes / 60) + '시간 ' : '') + (minutes % 60) + '분'
    : '1분 미만'
}
// Start near the central arch, then spread toward both ends of each floor.
export const allocationOrder = [2, 3, 1, 4].flatMap((floor) =>
  [6, 5, 7, 4, 8, 3, 9, 2, 10, 1, 11].map((n) => floor * 100 + n),
)

export const capacity = allocationOrder.length

export function wingsFor(stays) {
  const wings = Array(Math.max(5, ...stays.map((s) => s.wing + 1))).fill(capacity)
  for (const s of stays) wings[s.wing]--
  if (wings.every((n) => !n)) wings.push(capacity)
  return wings
}
export function checkText(text, nickname = false) {
  if (nickname && !/^[가-힣a-zA-Z0-9]{2,8}$/.test(text)) return '한글, 영문, 숫자로 2~8자를 입력해 주세요.'
  if (
    nickname &&
    /^[김이박최정강조윤장임한오신권황안송전홍유고문손서배백허남심노하곽성차주우구민류진지엄채양][가-힣][준현진윤영민우빈희호수훈지혁은연원아서경율림정]$/.test(
      text,
    )
  )
    return '실명 대신 별명을 입력해 주세요.'
  if (!text || text.length > 120) return '한 줄에 120자까지 남길 수 있어요.'
  const clean = text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\u200b-\u200f]/g, '')
  if (
    /https?|www|@|[a-z0-9][.][a-z]{2,}|[가-힣][.](?:com|kr|net|me|한국)|카톡|카카오톡|인스타|연락처|전화번호|오픈채팅|실명|제이름은|(?:\d\D{0,3}){7}/.test(
      clean,
    )
  )
    return '개인정보와 링크는 남길 수 없어요.'
  if (
    /ㅅㅂ|ㅂㅅ/.test(text) ||
    /씨발|시발|ㅅㅂ|병신|개새끼|ㅂㅅ|미친놈|지랄|fuck|shit/.test(clean.replace(/[^가-힣a-zㄱ-ㅎ]/g, ''))
  )
    return '다른 손님이 편히 읽을 수 있는 표현을 써 주세요.'
}
