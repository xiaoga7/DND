import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 55173,
    host: '127.0.0.1', // 或 'localhost'
    strictPort: false, // 如果端口被占用，自动选择下一个可用端口
  },  
});

