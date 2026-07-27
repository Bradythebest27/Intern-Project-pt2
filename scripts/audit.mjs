import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const npm = process.env.npm_execpath ? process.execPath : 'npm'
const npmPrefix = process.env.npm_execpath ? [process.env.npm_execpath] : []
const acceptedAdvisories = new Map([
  [
    'https://github.com/advisories/GHSA-qwww-vcr4-c8h2',
    'RSC action handling is not shipped: DRPI is a client-only BrowserRouter SPA with a separate FastAPI API.',
  ],
])

function audit(args, label) {
  const result = spawnSync(npm, [...npmPrefix, 'audit', '--json', ...args], { cwd: root, encoding: 'utf8' })
  if (result.error) throw result.error
  let report
  try {
    report = JSON.parse(result.stdout)
  } catch {
    process.stderr.write(result.stderr)
    throw new Error(`Could not parse ${label} audit output.`)
  }

  const vulnerabilities = Object.values(report.vulnerabilities ?? {})
  if (vulnerabilities.length === 0) {
    console.log(`${label}: no known vulnerabilities.`)
    return
  }
  const advisories = vulnerabilities.flatMap((entry) =>
    entry.via.filter((item) => typeof item === 'object'),
  )
  const unaccepted = advisories.filter((advisory) => !acceptedAdvisories.has(advisory.url))
  if (unaccepted.length > 0 || advisories.length === 0) {
    process.stderr.write(result.stdout)
    throw new Error(`${label}: unaccepted dependency vulnerabilities found.`)
  }
  for (const advisory of advisories) {
    console.warn(`${label}: accepted ${advisory.url} — ${acceptedAdvisories.get(advisory.url)}`)
  }
}

try {
  audit([], 'Root tooling')
  audit(['--prefix', 'frontend'], 'Frontend')
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exit(1)
}
