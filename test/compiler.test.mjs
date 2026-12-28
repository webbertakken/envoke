/**
 * Path aliases are read by the project's own compiler: `typescript`, or `tsrs` where that is the only one.
 * Runs the BUILT cli (dist/index.js) in a project outside this repository, so it finds what is linked there alone.
 */
import { strict as assert } from 'node:assert'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const cli = join(root, 'dist', 'index.js')

let failures = 0
function check(name, packages, fn) {
  const project = mkdtempSync(join(tmpdir(), 'envoke-compiler-'))
  try {
    mkdirSync(join(project, 'node_modules'))
    mkdirSync(join(project, 'scripts'))
    mkdirSync(join(project, '.git'))
    writeFileSync(join(project, 'package.json'), '{}')
    writeFileSync(join(project, 'tsconfig.json'), '{"compilerOptions":{"paths":{"@scripts/*":["./scripts/*"]}}}')
    writeFileSync(join(project, 'scripts', 'hello.ts'), 'console.log("hello" as string)')
    for (const name of packages)
      symlinkSync(join(root, 'node_modules', name), join(project, 'node_modules', name), 'junction')
    const result = spawnSync(process.execPath, [cli, '--verbose', '@scripts/hello'], { cwd: project })
    fn({ status: result.status, stdout: String(result.stdout), stderr: String(result.stderr) })
    console.log(`PASS ${name}`)
  } catch (error) {
    failures++
    console.error(`FAIL ${name}: ${error.message}`)
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
}

const runsBy = (compiler) => ({ status, stdout, stderr }) => {
  assert.equal(status, 0, stderr + stdout)
  assert.match(stdout, /^hello$/m)
  assert.match(stdout, new RegExp(`by ${compiler}\\b`))
}

check('resolves an alias by typescript', ['typescript'], runsBy('tsc'))
check('resolves an alias by tsrs when typescript is not installed', ['tsrs'], runsBy('tsrs'))
check('keeps to typescript when both are installed', ['typescript', 'tsrs'], runsBy('tsc'))
check('names both when neither is installed', [], ({ status, stderr }) => {
  assert.equal(status, 1)
  assert.match(stderr, /typescript or tsrs/)
})

if (failures > 0) {
  console.error(`\n${failures} compiler test(s) failed`)
  process.exit(1)
}
console.log('\nAll compiler tests passed')
