import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { access, cp, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const work = await mkdtemp(join(tmpdir(), 'ez-audio-install-'))
const consumer = join(work, 'consumer')
const readManifest = async dir => JSON.parse(await readFile(join(dir, 'package.json'), 'utf8'))

try {
  execFileSync('pnpm', ['build:lib'], { cwd: root, stdio: 'inherit' })
  // The example normally installs public versions. Substitute the candidate
  // archives only in this temporary copy, outside the pnpm workspace.
  await cp(join(root, 'examples/react-basic'), consumer, {
    recursive: true,
    filter: source => !['node_modules', 'dist'].includes(basename(source)),
  })
  const app = await readManifest(consumer)
  for (const dir of ['core', 'vue', 'react']) {
    const cwd = join(root, 'packages', dir)
    const { name, version } = await readManifest(cwd)
    execFileSync('pnpm', ['pack', '--pack-destination', work], { cwd, stdio: 'inherit' })
    const archive = `${name.replace('@', '').replace('/', '-')}-${version}.tgz`
    await access(join(work, archive))
    app.dependencies[name] = `file:../${archive}`
  }
  app.dependencies.vue = (await readManifest(join(root, 'packages/vue/node_modules/vue'))).version
  await writeFile(join(consumer, 'package.json'), JSON.stringify(app))
  const run = (command, args) => execFileSync(command, args, { cwd: consumer, stdio: 'inherit' })
  run('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund', '--strict-peer-deps'])
  const installed = join(consumer, 'node_modules')
  const { version } = await readManifest(join(installed, 'ez-web-audio'))
  for (const adapter of ['vue', 'react']) {
    const pkg = await readManifest(join(installed, '@ez-web-audio', adapter))
    assert.equal(pkg.version, version)
    assert.equal(pkg.peerDependencies['ez-web-audio'], `^${version}`)
  }
  const imports = `import { createSound } from 'ez-web-audio'
import { useSound as useVueSound } from '@ez-web-audio/vue'
import { useSound as useReactSound } from '@ez-web-audio/react'

if ([createSound, useVueSound, useReactSound].some(value => typeof value !== 'function'))
  throw new Error('Missing public export')
`
  await writeFile(join(consumer, 'imports.mjs'), imports)
  await writeFile(join(consumer, 'imports.mts'), imports)
  // Render through the installed frameworks in a Node process with no Web Audio globals.
  await cp(join(root, 'scripts/fixtures/packed-ssr.mjs'), join(consumer, 'ssr.mjs'))
  const snippets = []
  // Each marked fence is a separate module, just as if a reader pasted it
  // into a fresh TypeScript file. Keep compiler errors traceable to the page.
  async function addExamples(path, prefix) {
    const markdown = (await readFile(path, 'utf8')).replaceAll('\r\n', '\n')
    for (const match of markdown.matchAll(/^<!-- typecheck -->\n\n?```(typescript|ts|tsx|vue)\n([\s\S]*?)^```/gm)) {
      const [, lang, fence] = match
      const line = markdown.slice(0, match.index).split('\n').length
      const filename = `${prefix}-${line}.${lang === 'tsx' ? 'tsx' : 'mts'}`
      // The Vue quick start uses <script setup> with no compiler macros.
      const code = lang === 'vue' ? fence.match(/<script setup lang="ts">\n([\s\S]*?)<\/script>/)?.[1] : fence
      assert(code, `Missing TypeScript in ${prefix} at line ${line}`)
      await writeFile(join(consumer, filename), code)
      snippets.push(filename)
    }
  }
  for (const dir of ['', 'examples', 'guide']) {
    const pageDir = join(root, 'docs', dir)
    for (const file of await readdir(pageDir)) {
      if (file.endsWith('.md'))
        await addExamples(join(pageDir, file), `${dir || 'home'}-${file}`)
    }
  }
  for (const pkg of ['ez-web-audio', '@ez-web-audio/react', '@ez-web-audio/vue'])
    await addExamples(join(installed, pkg, 'README.md'), pkg.replace('@', '').replace('/', '-'))
  assert(snippets.length > 0, 'No documentation examples selected for typechecking')
  console.log(`Checking ${snippets.length} documentation examples against the tarballs`)
  run('node', ['imports.mjs'])
  run('node', ['ssr.mjs'])
  run('npm', ['exec', '--', 'tsc', '--noEmit', '--strict', '--jsx', 'react-jsx', '--module', 'NodeNext', '--target', 'ES2022', 'imports.mts', ...snippets])
  run('npm', ['run', 'build'])
}
finally {
  await rm(work, { recursive: true, force: true })
}
