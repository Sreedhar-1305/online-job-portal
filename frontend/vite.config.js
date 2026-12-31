import { defineConfig } from 'vite';

const apiProxy = {
  '/api/auth': 'http://127.0.0.1:8081',
  '/api/me/profile': 'http://127.0.0.1:8082',
  '/api/employer/company': 'http://127.0.0.1:8082',
  '/api/employer/jobs': 'http://127.0.0.1:8083',
  '/api/jobs': 'http://127.0.0.1:8083',
  '/api/resumes': 'http://127.0.0.1:8084',
  '/api/applications': 'http://127.0.0.1:8084',
  '/api/employer/applications': 'http://127.0.0.1:8084',
};

export default defineConfig({
  esbuild: { jsx: 'automatic' },
  server: { proxy: apiProxy },
  preview: { proxy: apiProxy },
});
