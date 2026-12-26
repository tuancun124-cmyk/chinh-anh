import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { groupAssets, verifyGroups } from './src/pwa/asset-groups'

/**
 * Writes down what this build produced, so the offline shell can precache it
 * and the prefetcher can warm the rest.
 *
 * Two problems are being solved here. The first is that Vite fingerprints its
 * output, so nothing checked in can name the files; the manifest is emitted
 * alongside them instead. The second is subtler: `sw.js` is served under a
 * stable name and is byte-identical between deploys, so a browser has no reason
 * to re-install it — and a service worker that never re-installs would go on
 * precaching the previous build's filenames forever. Stamping the build id into
 * it is what makes each deploy a new worker.
 */
function precache(): Plugin {
  return {
    name: '35mm:precache',
    apply: 'build',
    generateBundle(_options, bundle) {
      /*
       * Named rather than read from the bundle, for two different reasons.
       *
       * `public/` is copied after the bundle is generated, so those files are
       * not in it — stable names are the whole reason they live there. And
       * `index.html` is emitted by Vite's own HTML plugin, which runs after
       * this one, so it is not in the bundle *yet*. Leaving it out cost the
       * offline reload: the navigation fallback matches on `index.html`.
       */
      const alsoShipped = [
        'index.html',
        'manifest.webmanifest',
        'icon.svg',
        'favicon.svg',
        'models/u2netp.onnx',
        'models/yunet.onnx',
        'models/migan.onnx',
        'models/realesr-general-x4v3.onnx',
        'models/nafnet-w32-hiso-fp16.onnx',
        // The lens index, so a photo matches offline; shards are cached as used.
        'lensdb/index.json',
      ]
      const groups = groupAssets([...Object.keys(bundle), ...alsoShipped])

      // A misclassified binary is silent, and expensive: the shell is precached
      // for every visitor, so a renamed wasm landing there would hand seventeen
      // megabytes to someone who only wanted to crop a JPEG. Fail the build.
      const problems = verifyGroups(groups)
      if (problems.length) {
        this.error(`precache grouping is wrong:\n  ${problems.join('\n  ')}`)
      }

      // Hash the shell's own filenames: they carry content hashes, so this
      // changes whenever anything in the app does, and not otherwise.
      const build = createHash('sha256').update(groups.shell.join('|')).digest('hex').slice(0, 12)

      this.emitFile({
        type: 'asset',
        fileName: 'precache.json',
        source: JSON.stringify({ build, ...groups }),
      })
    },
    /**
     * `public/sw.js` is copied rather than bundled, so the stamp above never
     * sees it. Writing it again at close is the only hook that runs after the
     * copy.
     */
    async closeBundle() {
      const { readFile, writeFile } = await import('node:fs/promises')
      const path = 'dist/sw.js'
      try {
        const source = await readFile(path, 'utf8')
        const manifest = JSON.parse(await readFile('dist/precache.json', 'utf8'))
        await writeFile(path, source.replace('__BUILD__', manifest.build))
      } catch (err) {
        this.warn(`could not stamp the service worker: ${String(err)}`)
      }
    },
  }
}

// Mặc định chạy ở gốc. Bản GitHub Pages nằm ở /chinh-anh/ nên scripts/phat-hanh.sh đặt BASE_PATH.
export default defineConfig(({ command }) => ({
  base: command === 'serve' ? '/' : (process.env.BASE_PATH ?? '/'),
  resolve: { alias: { '@vi': fileURLToPath(new URL('./src/vi', import.meta.url)) } },
  plugins: [react({ jsxImportSource: '@vi' }), precache()],
  // iPhone mở app qua Tailscale nên tên máy là *.ts.net; chỉ nghe trên máy này.
  preview: { host: '127.0.0.1', port: 5179, strictPort: true, allowedHosts: ['.ts.net'] },
  worker: { format: 'es' },
  /**
   * libraw-wasm starts its decoder with `new Worker(new URL('./worker.js',
   * import.meta.url))`. Pre-bundling rewrites the package into .vite/deps but
   * leaves that sibling behind, so the URL resolves to a file that is not there
   * and the worker 404s — in dev only; the production build resolves it fine.
   * Serving the package unbundled keeps the two files next to each other.
   *
   * onnxruntime-web is here for exactly the same reason, and it fails more
   * quietly: its WebAssembly is a sibling of the module, the optimizer leaves
   * it behind, and the dev server answers the request with index.html rather
   * than a 404 — so the runtime receives an HTML page where a module should be
   * and reports something unrelated. Also dev-only; the build emits the 13.6 MB
   * artefact correctly either way.
   */
  optimizeDeps: { exclude: ['libraw-wasm', 'onnxruntime-web'] },
  build: { target: 'es2022', assetsInlineLimit: 0 },
}))
