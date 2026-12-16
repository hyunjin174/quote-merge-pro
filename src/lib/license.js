// Pro 라이선스 키: 오프라인에서도 검증 가능한 체크섬 포맷 (QMPRO-XXXX-XXXX-XXXX)
// QMPRO-[8자리 payload]-[4자리 체크섬]. 서버 통신 없이 브라우저에서 검증한다.

const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const STORE_KEY = 'qmp.license.v1'

function fnv1a(str) {
  let h = 0x811c9dc5
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h >>> 0
}

export function checksum4(payload) {
  let n = fnv1a(`QMP|${payload}`)
  let out = ''
  for (let i = 0; i < 4; i++) {
    out = ALPHABET[n % 36] + out
    n = Math.floor(n / 36)
  }
  return out
}

/** 판매자/테스트용 키 생성: payload 8자리 영숫자 (예: 'DEMO2026') */
export function generateLicenseKey(payload) {
  const p = String(payload || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .padEnd(8, 'X')
    .slice(0, 8)
  return `QMPRO-${p.slice(0, 4)}-${p.slice(4, 8)}-${checksum4(p)}`
}

export const DEMO_KEY = generateLicenseKey('DEMO2026')

export function parseLicenseKey(raw) {
  const compact = String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
  if (!compact.startsWith('QMPRO')) {
    return { valid: false, message: '키는 QMPRO-XXXX-XXXX-XXXX 형식이어야 합니다.' }
  }
  const body = compact.slice(5)
  if (body.length !== 12) {
    return { valid: false, message: '키 자릿수를 확인해 주세요. (예: QMPRO-DEMO-2026-XXXX)' }
  }
  const payload = body.slice(0, 8)
  const check = body.slice(8)
  if (checksum4(payload) !== check) {
    return { valid: false, message: '유효하지 않은 라이선스 키입니다. 키를 다시 확인해 주세요.' }
  }
  const formatted = `QMPRO-${payload.slice(0, 4)}-${payload.slice(4, 8)}-${check}`
  return {
    valid: true,
    key: formatted,
    payload,
    demo: payload === 'DEMO2026',
    message: payload === 'DEMO2026' ? '데모 Pro 키가 적용되었습니다.' : 'Pro 라이선스가 활성화되었습니다.'
  }
}

export function loadLicense() {
  try {
    const raw = localStorage.getItem(STORE_KEY)
    if (!raw) return { pro: false, key: '' }
    const v = JSON.parse(raw)
    if (!v || !v.key) return { pro: false, key: '' }
    const res = parseLicenseKey(v.key)
    if (!res.valid) return { pro: false, key: '' }
    return { pro: true, key: res.key, demo: !!res.demo, activatedAt: v.activatedAt || '' }
  } catch {
    return { pro: false, key: '' }
  }
}

export function saveLicense(key) {
  const res = parseLicenseKey(key)
  if (!res.valid) return { ok: false, message: res.message }
  const data = { key: res.key, activatedAt: new Date().toISOString() }
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(data))
  } catch {}
  return { ok: true, message: res.message, license: { pro: true, key: res.key, demo: !!res.demo, activatedAt: data.activatedAt } }
}

export function clearLicense() {
  try {
    localStorage.removeItem(STORE_KEY)
  } catch {}
}

/* ---------- Pro: 사업자 프로필 (최대 5개) ---------- */
export const PROFILES_KEY = 'qmp.profiles.v1'
export const MAX_PROFILES = 5

export function loadProfiles() {
  try {
    const arr = JSON.parse(localStorage.getItem(PROFILES_KEY) || '[]')
    return Array.isArray(arr) ? arr : []
  } catch {
    return []
  }
}

export function saveProfiles(list) {
  try {
    localStorage.setItem(PROFILES_KEY, JSON.stringify(list.slice(0, MAX_PROFILES)))
    return true
  } catch {
    return false
  }
}

/* ---------- Pro: 견적 이력 (최근 50건) ---------- */
export const HISTORY_KEY = 'qmp.history.v1'
export const MAX_HISTORY = 50

export function loadHistory() {
  try {
    const arr = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]')
    return Array.isArray(arr) ? arr : []
  } catch {
    return []
  }
}

/** localStorage 용량을 넘지 않도록 오래된 항목부터 줄여 저장 */
export function saveHistory(list) {
  let trimmed = list.slice(0, MAX_HISTORY)
  while (trimmed.length >= 0) {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed))
      return trimmed
    } catch {
      if (!trimmed.length) return []
      trimmed = trimmed.slice(0, -1)
    }
  }
  return []
}
