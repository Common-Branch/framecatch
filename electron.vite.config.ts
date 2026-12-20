import { resolve } from 'path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
    main: {},
    preload: {
        build: {
            rolldownOptions: {
                input: {
                    index: resolve('src/preload/index.ts'),
                    overlay: resolve('src/preload/overlay.ts'),
                    recorder: resolve('src/preload/recorder.ts')
                }
            }
        }
    },
    renderer: {
        resolve: {
            alias: {
                '@renderer': resolve('src/renderer/src')
            }
        },
        plugins: [react()],
        build: {
            rolldownOptions: {
                input: {
                    index: resolve('src/renderer/index.html'),
                    overlay: resolve('src/renderer/overlay.html'),
                    recorder: resolve('src/renderer/recorder.html')
                }
            }
        }
    }
})