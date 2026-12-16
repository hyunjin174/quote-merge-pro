// 단일 HTML 번들 이름 정리 + release/ 복사
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const src = path.join(root, 'dist-standalone', 'index.html')
const named = path.join(root, 'dist-standalone', '견적서통합변환기-단독실행.html')
const releaseDir = path.join(root, 'release')
const releaseFile = path.join(releaseDir, '견적서통합변환기-단독실행.html')

if (!fs.existsSync(src)) {
  console.error('dist-standalone/index.html 이 없습니다. 먼저 vite build --config vite.config.single.js 를 실행하세요.')
  process.exit(1)
}
fs.copyFileSync(src, named)
fs.mkdirSync(releaseDir, { recursive: true })
fs.copyFileSync(src, releaseFile)

const kb = (p) => `${(fs.statSync(p).size / 1024 / 1024).toFixed(2)} MB`
console.log(`standalone bundle: ${named} (${kb(named)})`)
console.log(`release copy     : ${releaseFile}`)
