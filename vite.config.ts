import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { contentPlugin } from './build/content-plugin.ts';

// A project site lives at <user>.github.io/<repo>/. Actions tells us the repo name.
// A <user>.github.io repo, and local builds, are served from the root.
const repo = process.env.GITHUB_REPOSITORY?.split('/')[1];
const base = repo && !repo.endsWith('.github.io') ? `/${repo}/` : '/';

export default defineConfig({
  base,
  plugins: [contentPlugin(), react()],
  build: {
    chunkSizeWarningLimit: 1500,
    // Two pages: the calendar, and the day-25 heart on its own at heart/ (for now).
    rollupOptions: { input: { main: 'index.html', heart: 'heart/index.html' } },
  },
});
