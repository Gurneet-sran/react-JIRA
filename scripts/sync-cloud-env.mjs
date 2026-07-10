import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const cloudConfigPath = resolve(root, 'dexie-cloud.json')

if (!existsSync(cloudConfigPath)) {
  console.error('dexie-cloud.json not found. Run: pnpm cloud:create')
  process.exit(1)
}

const config = JSON.parse(readFileSync(cloudConfigPath, 'utf8'))
const dbUrl = config.dbUrl?.trim()

if (!dbUrl) {
  console.error('dexie-cloud.json has no dbUrl. Run: pnpm cloud:create')
  process.exit(1)
}

function upsertEnvFile(filePath) {
  const line = `VITE_DEXIE_CLOUD_URL=${dbUrl}`
  let content = ''

  if (existsSync(filePath)) {
    content = readFileSync(filePath, 'utf8')
    if (/^VITE_DEXIE_CLOUD_URL=.*$/m.test(content)) {
      content = content.replace(/^VITE_DEXIE_CLOUD_URL=.*$/m, line)
    } else {
      content = `${content.trimEnd()}\n${line}\n`
    }
  } else {
    content = `${line}\nVITE_ENABLE_DUMMY_USERS=true\n`
  }

  writeFileSync(filePath, content.endsWith('\n') ? content : `${content}\n`)
  console.log(`Updated ${filePath}`)
}

upsertEnvFile(resolve(root, '.env'))
upsertEnvFile(resolve(root, '.env.local'))
console.log(`Cloud URL: ${dbUrl}`)
