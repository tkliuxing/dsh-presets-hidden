/**
 * Drift guard between the presets upstream ships and the copy this plugin
 * carries for them.
 *
 * Upstream ships a built-in preset every so often (`chat`, order 2, in DSH
 * 0.3.0) and grows its copy-key union with it. `src/client/preset-copy.ts` no
 * longer inlines that table — it carries its own, so a build against a newer
 * host keeps working and a preset it does not know yet renders its id — which
 * means a shipped preset can now go unnoticed instead of failing the build.
 * This test reads upstream's table from the installed registry package, so the
 * miss surfaces exactly when the devDependencies are moved to a new line.
 *
 * The table is private to upstream (`BUILT_IN_PRESET_KEYS` is not exported), so
 * it is read from the emitted module rather than the type union.
 */

import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'
import { en, zh } from '../src/client/locales.ts'
import { SHIPPED_PRESET_COPY } from '../src/client/preset-copy.ts'

/** The preset ids the installed registry ships, read from its display module. */
function shippedPresetIds(): readonly string[] {
  const entry = createRequire(import.meta.url).resolve('@deepseek-ai/dsh-agent-preset-registry/display')
  const source = readFileSync(entry, 'utf8')
  const ids = [...source.matchAll(/(\w+):\s*\{\s*name:\s*['"`]preset\w+Name['"`]/g)]
    .map(match => match[1] ?? '')
    .filter(id => id !== '')
  return [...new Set(ids)]
}

describe('shipped preset copy coverage', () => {
  const ids = shippedPresetIds()

  it('finds the shipped preset table it is guarding', () => {
    // A regex that stops matching (upstream moved the table, or minified it past
    // recognition) would make the coverage assertion below vacuous.
    expect(ids.length).toBeGreaterThanOrEqual(4)
  })

  it('carries copy for every preset upstream ships', () => {
    const unknown = ids.filter(id => !Object.hasOwn(SHIPPED_PRESET_COPY, id))
    expect(unknown, `add these presets to SHIPPED_PRESET_COPY in src/client/preset-copy.ts: ${unknown.join(', ')}`)
      .toEqual([])
  })

  it('has both locales filled for every preset it carries', () => {
    const english = en as Record<string, string | undefined>
    const chinese = zh as Record<string, string | undefined>
    const missing = Object.values(SHIPPED_PRESET_COPY).flatMap(keys => [keys.name, keys.description])
      .filter(key => (english[key] ?? '') === '' || (chinese[key] ?? '') === '')
    expect(missing, `add these keys to src/client/locales.ts: ${missing.join(', ')}`).toEqual([])
  })
})
