import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// 크몽/자체 판매 구매자에게 전달하는 단일 오프라인 실행 HTML 번들
// 산출물: dist-standalone/index.html → scripts/finalize-single.mjs 가
//         dist-standalone/견적서통합변환기-단독실행.html 및 release/ 로 복사한다.
export default defineConfig({
  base: './',
  plugins: [react(), viteSingleFile({ removeViteModuleLoader: true })],
  define: {
    'import.meta.env.VITE_SINGLEFILE': JSON.stringify('1')
  },
  build: {
    outDir: 'dist-standalone',
    cssCodeSplit: false,
    assetsInlineLimit: 100000000,
    chunkSizeWarningLimit: 5000,
    rollupOptions: {
      output: {
        inlineDynamicImports: true
      }
    }
  }
})
