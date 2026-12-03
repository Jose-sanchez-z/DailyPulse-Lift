import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

function offlineShell() {
  let output
  return {
    name: 'offline-shell',
    apply: 'build',
    configResolved(config) {
      output = resolve(config.root, config.build.outDir)
    },
    async closeBundle() {
      const entries = await readdir(output, { recursive: true, withFileTypes: true })
      const files = entries.filter(entry => entry.isFile() && entry.name !== 'sw.js')
        .map(entry => resolve(entry.parentPath, entry.name)).sort()
      const hash = createHash('sha256')
      for (const file of files) hash.update(await readFile(file))
      const assets = files.map(file => './' + file.slice(output.length + 1))
      const worker = await readFile(new URL('./src/platform/service-worker.js', import.meta.url), 'utf8')
      hash.update(worker)
      await writeFile(resolve(output, 'sw.js'),
        `const version = ${JSON.stringify(hash.digest('hex'))}\nconst assets = ${JSON.stringify(assets)}\n${worker}`)
    },
  }
}

export default defineConfig({ base: './', plugins: [vue(), tailwindcss(), offlineShell()] })
