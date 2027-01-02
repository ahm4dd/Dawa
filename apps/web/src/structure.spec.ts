import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const srcRoot = fileURLToPath(new URL('.', import.meta.url))
const CANONICAL_FEATURE_SUBFOLDERS = new Set(['pages', 'components', 'hooks', 'lib'])

function collectWebLayoutViolations(): string[] {
  const violations: string[] = []
  const featuresDir = join(srcRoot, 'features')
  const features = readdirSync(featuresDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .toSorted()

  for (const feature of features) {
    const dir = join(featuresDir, feature)
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isFile()) {
        if (entry.name !== 'index.ts') {
          violations.push(
            `features/${feature}/${entry.name}: only index.ts belongs at feature root`,
          )
        }
      } else if (entry.isDirectory() && !CANONICAL_FEATURE_SUBFOLDERS.has(entry.name)) {
        violations.push(
          `features/${feature}/${entry.name}: non-canonical subfolder (allowed: pages, components, hooks, lib)`,
        )
      }
    }
  }

  for (const entry of readdirSync(join(srcRoot, 'lib'), { withFileTypes: true })) {
    if (entry.isFile() && /^use-.*\.tsx?$/u.test(entry.name)) {
      violations.push(`lib/${entry.name}: shared React hooks belong in src/hooks/`)
    }
  }

  return violations
}

describe('web folder structure', () => {
  it('places feature modules in canonical subfolders and shared hooks in src/hooks', () => {
    expect(collectWebLayoutViolations()).toEqual([])
  })
})
