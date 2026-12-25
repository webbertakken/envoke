/**
 * Who may publish.
 *
 * npm believes a build by its repository, its workflow file's name and its
 * environment, never by its branch. So whatever may speak to npm runs from
 * `main` alone, in an environment that accepts nothing else.
 */
import { strict as assert } from 'node:assert'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const workflows = join(dirname(fileURLToPath(import.meta.url)), '..', '.github', 'workflows')
const read = (file) => readFileSync(join(workflows, file), 'utf8')

let failures = 0
function check(name, fn) {
  try {
    fn()
    console.log(`  ok - ${name}`)
  } catch (error) {
    failures += 1
    console.error(`  not ok - ${name}\n    ${error.message}`)
  }
}

check('only the release workflow may ask for an identity', () => {
  const asking = readdirSync(workflows).filter((file) => /id-token:\s*write/.test(read(file)))
  assert.deepEqual(asking, ['release.yml'])
})

check('a release starts from main, never from a tag', () => {
  const release = read('release.yml')
  assert.match(release, /push:\n\s+branches: \[main\]\n/)
  assert.doesNotMatch(release, /^\s+tags(-ignore)?:/m)
  assert.match(release, /^\s+if: github\.ref == 'refs\/heads\/main'$/m)
})

check('a release runs in the environment that npm asks for', () => {
  assert.match(read('release.yml'), /environment:\n\s+name: production\n/)
})

check('a release brings nothing in from an earlier run', () => {
  const release = read('release.yml')
  assert.doesNotMatch(release, /actions\/cache|cache: (?!false)/)
  assert.match(release, /cache: false/)
})

if (failures > 0) {
  console.error(`\n${failures} release test(s) failed`)
  process.exit(1)
}
console.log('\nAll release tests passed')
