import { fileURLToPath } from 'node:url'
import { build } from 'vite'

// Build the same entry point standalone users run. Resolve the hooks from the
// workspace so the docs can demonstrate the candidate before npm publication.
await build({
  configFile: false,
  root: fileURLToPath(new URL('../examples/react-basic/', import.meta.url)),
  base: './',
  define: { 'import.meta.env.VITE_CLICK_URL': JSON.stringify('../../audio/click.mp3') },
  build: {
    outDir: fileURLToPath(new URL('../docs/public/demos/react-basic/', import.meta.url)),
    emptyOutDir: true,
  },
})
