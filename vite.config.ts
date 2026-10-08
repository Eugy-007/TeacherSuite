import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

import { resolve } from 'path';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        student: resolve(__dirname, 'student.html'),
      },
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'scheduler'],
          firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore', 'firebase/storage', 'firebase/functions', 'firebase/messaging'],
          ui: ['lucide-react', 'framer-motion', 'motion', 'canvas-confetti', 'recharts']
        },
      },
    },
  },
});