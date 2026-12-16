// 숫자·날짜 표기 도우미

export function won(n) {
  if (!Number.isFinite(n)) return '0'
  return Math.round(n).toLocaleString('ko-KR')
}

export function num(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0
  if (v == null) return 0
  const s = String(v).replace(/[,\s원₩￦%]/g, '')
  if (s === '' || s === '-' || s === '.') return 0
  const n = Number.parseFloat(s)
  return Number.isFinite(n) ? n : 0
}

export function pct(n, digits = 1) {
  if (!Number.isFinite(n)) return '0'
  return (Math.round(n * 10 ** digits) / 10 ** digits).toFixed(digits).replace(/\.0$/, '')
}

export function todayISO() {
  const d = new Date()
  const off = d.getTimezoneOffset() * 60000
  return new Date(d.getTime() - off).toISOString().slice(0, 10)
}

export function dateDot(iso) {
  if (!iso) return ''
  const [y, m, d] = String(iso).split('-')
  if (!y || !m || !d) return iso
  return `${y}.${m}.${d}`
}

export function addDays(iso, days) {
  const d = new Date(iso + 'T00:00:00')
  if (Number.isNaN(d.getTime())) return iso
  d.setDate(d.getDate() + Number(days || 0))
  const off = d.getTimezoneOffset() * 60000
  return new Date(d.getTime() - off).toISOString().slice(0, 10)
}

const DIGIT = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구']
const UNIT4 = ['', '십', '백', '천']
const BIG = ['', '만', '억', '조']

export function koreanMoney(value) {
  let n = Math.round(Math.abs(Number(value) || 0))
  if (n === 0) return '영'
  const chunks = []
  let idx = 0
  while (n > 0) {
    chunks.unshift([n % 10000, idx])
    n = Math.floor(n / 10000)
    idx += 1
  }
  let out = ''
  chunks.forEach(([chunk, i]) => {
    if (!chunk) return
    const digits = String(chunk).split('').map(Number)
    let s = ''
    digits.forEach((d, pos) => {
      if (d === 0) return
      const unitPos = digits.length - 1 - pos
      s += DIGIT[d] + UNIT4[unitPos]
    })
    out += s + BIG[i]
  })
  return out
}

export function uid(prefix = 'id') {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`
}

export function clampNum(v, min, max) {
  const n = num(v)
  return Math.min(max, Math.max(min, n))
}
