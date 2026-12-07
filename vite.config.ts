import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { cpSync, createReadStream, mkdirSync, statSync } from 'node:fs'
import { extname, resolve, sep } from 'node:path'

// Keep the demo models in their own source directory while serving both
// entry points from the same Vite origin in development and production.
function worldDemoAssets(): Plugin {
  const prefix = '/tools/world-demo/assets/'
  const source = resolve('tools/world-demo/public/assets')
  let output = resolve('dist')
  let isBuild = false
  return {
    name: 'world-demo-assets',
    configResolved(config) { output = resolve(config.root, config.build.outDir); isBuild = config.command === 'build' },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const pathname = new URL(req.url ?? '/', 'http://localhost').pathname
        if (!pathname.startsWith(prefix)) return next()
        if (req.method !== 'GET' && req.method !== 'HEAD') { res.statusCode = 405; return res.end() }
        let file: string
        try { file = resolve(source, decodeURIComponent(pathname.slice(prefix.length))) } catch { res.statusCode = 400; return res.end() }
        if (!file.startsWith(source + sep)) { res.statusCode = 403; return res.end() }
        try {
          if (!statSync(file).isFile()) { res.statusCode = 404; return res.end() }
          const type = extname(file) === '.glb' ? 'model/gltf-binary' : extname(file) === '.json' ? 'application/json' : 'text/plain'
          res.setHeader('Content-Type', type)
          if (req.method === 'HEAD') return res.end()
          return createReadStream(file).on('error', next).pipe(res)
        } catch { res.statusCode = 404; return res.end() }
      })
    },
    closeBundle() {
      if (!isBuild) return
      const target = resolve(output, 'tools/world-demo/assets')
      mkdirSync(target, { recursive: true })
      cpSync(source, target, { recursive: true })
    },
  }
}

export default defineConfig({
  plugins: [react(), worldDemoAssets()],
  build: {
    rollupOptions: {
      input: {
        game: resolve('index.html'),
        worldDemo: resolve('tools/world-demo/index.html'),
        modelGallery: resolve('tools/model-gallery/index.html'),
      },
    },
  },
})
