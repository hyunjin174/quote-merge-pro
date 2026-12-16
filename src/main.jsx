import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import App from './App'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
)

// PWA 서비스 워커 등록 (단일 실행 HTML 번들·file:// 에서는 건너뜀)
if (
  import.meta.env.PROD &&
  !import.meta.env.VITE_SINGLEFILE &&
  'serviceWorker' in navigator &&
  typeof window !== 'undefined' &&
  window.location.protocol.startsWith('http')
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .catch((err) => console.warn('Service worker registration failed', err))
  })
}
