import { existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const executable = resolve(
  root,
  process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python',
)

if (!existsSync(executable)) {
  console.error('Python environment not found. Run `npm run setup` first.')
  process.exit(1)
}

const result = spawnSync(executable, process.argv.slice(2), {
  cwd: root,
  env: { ...process.env, PYTHONUTF8: '1' },
  stdio: 'inherit',
})

if (result.error) {
  console.error(result.error.message)
  process.exit(1)
}
process.exit(result.status ?? 1)
