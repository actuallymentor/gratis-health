import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig( {
    plugins: [
        react(),
        VitePWA( {
            strategies: `injectManifest`,
            srcDir: `src`,
            filename: `sw.js`,
            registerType: `autoUpdate`,
            injectRegister: `auto`,
            manifest: {
                name: `Gratis Health Monitor`,
                short_name: `Gratis Health Monitor`,
                start_url: `/`,
                display: `standalone`,
                background_color: `#0f0f0f`,
                theme_color: `#7ec0d0`,
                icons: [
                    { src: `/assets/logo192.png`, sizes: `192x192`, type: `image/png` },
                    { src: `/assets/logo512.png`, sizes: `512x512`, type: `image/png` },
                ],
            },
            injectManifest: {
                globPatterns: [ `**/*.{js,css,html,ico,png,svg,woff2}` ],
            },
        } ),
    ],
    server: {
        port: 5173,
    },
} )
