/**
 * Display copy for roster rows on this plugin's own surfaces.
 *
 * Upstream's `presetDisplayText` resolves a shipped preset through a copy-key
 * table that it documents as a "pure fold with no runtime imports, so browser
 * bundles inline it": whichever client bundle asks, carries the table as of its
 * own build. Inlining it here froze the plugin's knowledge of the shipped
 * presets at the line its devDependencies point at — deliberately the bottom of
 * the supported range — so on a newer Host every preset shipped since then
 * rendered as its raw id with a "Custom" badge and "No description." (the
 * `chat` preset in DSH 0.3.0, issue #4). Handing upstream's function this
 * plugin's namespace-bound `t` added a second, type-level version of the same
 * coupling: a host newer than the dictionary no longer compiled.
 *
 * This module owns the seam instead, so nothing here depends on the installed
 * upstream line:
 *
 * - the shipped presets this plugin knows are listed below, and their copy keys
 *   are members of this plugin's own dictionary key union, so a preset added
 *   here cannot ship without copy (that is a compile error, not a fallback);
 * - a dictionary that somehow lacks a listed key degrades to a label derived
 *   from the key instead of the bare key, and says so once on the console;
 * - everything else is a declaration that owns its own metadata, resolved
 *   exactly as upstream resolves it.
 *
 * A preset upstream ships after this table was written degrades to its id and
 * the "Custom" badge; `tests/upstream-copy-coverage.test.ts` reports that miss
 * when the devDependencies are moved to the new line.
 */

import type { PresetVisibilityKey } from './locales.ts'
import type { PresetRecord } from './types.ts'

/** Lookup bound to this plugin's `settings.presetVisibility` dictionary. */
export type PresetVisibilityLookup = (key: PresetVisibilityKey) => string

/** Copy resolved for the active locale. */
export interface PresetCopyText {
  /** Localized built-in name, or the preset's own fallback name. */
  readonly name: string
  /** Localized built-in description, when the preset has copy for one. */
  readonly description?: string
}

/** The two dictionary keys one shipped preset renders through. */
export interface ShippedPresetCopy {
  /** Name key, a member of this plugin's dictionary key union. */
  readonly name: PresetVisibilityKey
  /** Description key, a member of this plugin's dictionary key union. */
  readonly description: PresetVisibilityKey
}

/**
 * The shipped presets this plugin carries copy for, by preset id.
 *
 * Ids, not copy keys, are what a roster row carries, and upstream grows this
 * set whenever it ships a preset (`chat`, order 2, in DSH 0.3.0). Adding a row
 * here is the whole change a new preset needs, next to its two dictionary
 * entries.
 */
export const SHIPPED_PRESET_COPY: Readonly<Record<string, ShippedPresetCopy>> = {
  standard: { name: 'presetStandardName', description: 'presetStandardDescription' },
  chat: { name: 'presetChatName', description: 'presetChatDescription' },
  ptc: { name: 'presetPtcName', description: 'presetPtcDescription' },
  minimal: { name: 'presetMinimalName', description: 'presetMinimalDescription' },
  cordis: { name: 'presetCordisName', description: 'presetCordisDescription' },
}

/** A copy key spelled `<preset><name>Name` or `<preset><name>Description`. */
const COPY_KEY = /^preset(.+?)(Name|Description)$/

/** Copy keys already reported as missing, so a re-render does not repeat it. */
const reported = new Set<string>()

/**
 * The words a copy key spells, for a dictionary that lacks it.
 *
 * `presetChatName` derives `Chat`. A description carries no text to derive, so
 * it yields nothing rather than an invented sentence.
 */
function derivedCopy(key: string): string | undefined {
  const [, stem = '', field = ''] = COPY_KEY.exec(key) ?? []
  if (field !== 'Name' || stem === '') return undefined
  const words = stem.replace(/([a-z0-9])([A-Z])/g, '$1 $2')
  return `${words.charAt(0).toLocaleUpperCase()}${words.slice(1)}`
}

/**
 * Whether a roster row is one of the shipped presets whose copy this plugin
 * carries. A shipped preset publishes no `name`; a declaration that names
 * itself owns its copy.
 *
 * @param preset - roster row.
 * @returns true for a shipped preset id without a published name.
 */
export function isShippedPreset(preset: Pick<PresetRecord, 'id' | 'name'>): boolean {
  return preset.name === undefined && Object.hasOwn(SHIPPED_PRESET_COPY, preset.id)
}

/** One dictionary lookup, degrading to a derived label instead of the key itself. */
function copyOf(key: PresetVisibilityKey, t: PresetVisibilityLookup): string {
  const lookup = t as (key: string) => string
  const translated = lookup(key)
  if (translated !== key) return translated
  // The active dictionary predates this key: `translate` fell through to it,
  // which is not copy.
  if (!reported.has(key)) {
    reported.add(key)
    console.warn(
      `[dsh-presets-hidden] no display copy for "${key}"; `
      + 'add it to src/client/locales.ts. Rendering a label derived from the key.',
    )
  }
  return derivedCopy(key) ?? ''
}

/**
 * Resolve a roster row's display copy on any supported host line.
 *
 * A shipped preset resolves through this plugin's dictionary; a declaration
 * that publishes its own name keeps it untranslated, exactly as upstream
 * resolves it.
 *
 * @param preset - roster row whose copy is being rendered.
 * @param t - this plugin's namespace-bound translate function.
 * @returns the name (never empty) and the description, when there is one.
 */
export function presetDisplayCopy(preset: PresetRecord, t: PresetVisibilityLookup): PresetCopyText {
  const keys = preset.name === undefined ? SHIPPED_PRESET_COPY[preset.id] : undefined
  if (keys === undefined) {
    return {
      name: preset.name ?? preset.id,
      ...preset.description === undefined ? {} : { description: preset.description },
    }
  }
  const name = copyOf(keys.name, t)
  const description = copyOf(keys.description, t)
  return {
    name: name === '' ? preset.id : name,
    ...description === '' ? {} : { description },
  }
}
