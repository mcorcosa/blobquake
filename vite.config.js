import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  plugins: [{
    name: 'omit-local-import-map',
    apply: 'build',
    transformIndexHtml(html) {
      // The local server serves Three.js directly. Vite bundles it for Pages.
      return html.replace(/\s*<script type="importmap">[\s\S]*?<\/script>/, '');
    },
  }],
});
