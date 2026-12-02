import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'

const distDir = 'docs/.vitepress/dist'
const llmsFullPath = join(distDir, 'llms-full.txt')

let sizeKB

try {
  const stats = statSync(llmsFullPath)
  sizeKB = Math.round(stats.size / 1024)
}
catch {
  console.warn('Warning: llms-full.txt not found in dist. Skipping size patching.')
  process.exit(0)
}

const placeholder = '__LLMS_FULL_SIZE__'
const replacement = `${sizeKB} KB`
let patchedCount = 0

function walkDir(dir, callback) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name)
    if (entry.isDirectory()) {
      walkDir(fullPath, callback)
    }
    else {
      callback(fullPath)
    }
  }
}

walkDir(distDir, (filePath) => {
  if (!filePath.endsWith('.html') && !filePath.endsWith('.txt')) {
    return
  }

  const content = readFileSync(filePath, 'utf-8')
  let patched = content.replaceAll(placeholder, replacement)
  if (filePath.endsWith('.html')) {
    // Place the build value outside Vue's root, including on the homepage.
    // Components rendered later by client-side navigation share this value.
    patched = patched.replace(/<html\b(?: data-llms-full-size="[^"]*")?/, `<html data-llms-full-size="${replacement}"`)
  }
  if (patched !== content) {
    writeFileSync(filePath, patched, 'utf-8')
    patchedCount++
  }
})

console.log(`Patched llms-full.txt size: ${sizeKB} KB (${patchedCount} files updated)`)
