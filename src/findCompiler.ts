import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

/** The packages that can read a tsconfig, and the name of the command each brings. */
const COMPILERS = [
  { packageName: 'typescript', name: 'tsc' },
  { packageName: 'tsrs', name: 'tsrs' },
] as const

export type Compiler = { readonly name: string; readonly bin: string }

/** The first compiler installed for the project at `projectPath`. */
export function findCompiler(projectPath: string): Compiler | undefined {
  const projectRequire = createRequire(join(projectPath, 'package.json'))
  for (const { packageName, name } of COMPILERS) {
    try {
      const packageJson = projectRequire.resolve(`${packageName}/package.json`)
      return { name, bin: join(dirname(packageJson), 'bin', name) }
    } catch {
      // Not installed: the next one is asked.
    }
  }
  return undefined
}
