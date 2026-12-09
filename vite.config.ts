import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * Configuration Vite pour l'application GT Logistics — Réunions & Pilotage (Point 15 / Com 30).
 * Alignée sur le socle technique VGP.
 */
export default defineConfig({
  plugins: [react(), tailwindcss()],
})
