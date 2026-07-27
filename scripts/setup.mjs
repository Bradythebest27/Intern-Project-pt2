import { existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const venvPython = resolve(
  root,
  process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python',
)
const npm = process.env.npm_execpath ? process.execPath : 'npm'
const npmPrefix = process.env.npm_execpath ? [process.env.npm_execpath] : []

function run(command, args) {
  console.log(`\n> ${command} ${args.join(' ')}`)
  const result = spawnSync(command, args, {
    cwd: root,
    env: { ...process.env, PYTHONUTF8: '1' },
    stdio: 'inherit',
  })
  if (result.error || result.status !== 0) {
    throw result.error ?? new Error(`${command} exited with ${result.status}`)
  }
}

function findPython() {
  const candidates =
    process.platform === 'win32'
      ? [['py', ['-3']], ['python', []]]
      : [['python3', []], ['python', []]]
  for (const [command, prefix] of candidates) {
    const result = spawnSync(command, [...prefix, '--version'], { encoding: 'utf8' })
    if (result.status === 0) return { command, prefix }
  }
  throw new Error('Python 3.12 or newer was not found on PATH.')
}

try {
  if (!existsSync(venvPython)) {
    const python = findPython()
    run(python.command, [...python.prefix, '-m', 'venv', '.venv'])
  }
  run(venvPython, ['-m', 'pip', 'install', '--upgrade', 'pip'])
  run(venvPython, ['-m', 'pip', 'install', '--editable', './backend[dev]'])
  run(npm, [...npmPrefix, 'ci', '--prefix', 'frontend'])
  run(venvPython, ['-m', 'alembic', 'upgrade', 'head'])
  run(venvPython, ['-m', 'app.cli', 'init-db'])
  console.log('\nSetup complete. Run `npm run dev` or `docker compose up --build`.')
} catch (error) {
  console.error(`\nSetup failed: ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
}
