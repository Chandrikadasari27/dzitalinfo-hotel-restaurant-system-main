import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'


// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  base: '/dzitalinfo-hotel-rooms-bookings/', // Replace with your exact subfolder path on the server
})