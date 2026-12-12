import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // GitHub Pages(…github.io/저장소이름/)처럼 하위 경로에서도 열리게
  server: { host: '127.0.0.1', port: 5180, strictPort: true },
  preview: { host: '127.0.0.1', port: 5181, strictPort: true },
});
