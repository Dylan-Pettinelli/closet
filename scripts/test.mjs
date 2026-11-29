// Runs Vitest from a cwd with an uppercase drive letter.
// On Windows, a lowercase "c:\" cwd (common in VS Code terminals) makes Vitest load two copies
// of its runner and every suite fails with "Cannot read properties of undefined (reading 'config')".
import { spawnSync } from 'node:child_process'
import path from 'node:path'

const cwd = process.cwd().replace(/^[a-z]:/, (d) => d.toUpperCase())
const bin = path.join(cwd, 'node_modules', 'vitest', 'vitest.mjs')
const { status } = spawnSync(process.execPath, [bin, ...process.argv.slice(2)], { cwd, stdio: 'inherit' })
process.exit(status ?? 1)
