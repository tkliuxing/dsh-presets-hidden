import { afterEach, describe, expect, it, vi } from 'vitest'
import { en, zh, type PresetVisibilityKey } from '../src/client/locales.ts'
import { isShippedPreset, presetDisplayCopy } from '../src/client/preset-copy.ts'

/** A dictionary lookup shaped like the namespace-bound `t`. */
function dictionary(entries: Partial<Record<PresetVisibilityKey, string>> = en) {
  return (key: PresetVisibilityKey): string => entries[key] ?? key
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('presetDisplayCopy', () => {
  it('resolves a shipped preset through the active dictionary', () => {
    expect(presetDisplayCopy({ id: 'standard' }, dictionary())).toEqual({
      name: en.presetStandardName,
      description: en.presetStandardDescription,
    })
    expect(presetDisplayCopy({ id: 'standard' }, dictionary(zh))).toEqual({
      name: zh.presetStandardName,
      description: zh.presetStandardDescription,
    })
  })

  it('carries the copy for every shipped preset, the chat preset included', () => {
    // The `chat` preset (DSH 0.3.0) has no key here until this plugin adds one;
    // the assertion is on the dictionary, which does not depend on the upstream
    // line the devDependencies point at.
    expect(en.presetChatName).toBe('Chat mode')
    expect(en.presetChatDescription).not.toBe('')
    expect(zh.presetChatName).toBe('聊天模式')
    expect(zh.presetChatDescription).not.toBe('')
  })

  it('treats the shipped presets it carries copy for as built-in, and nothing else', () => {
    expect(isShippedPreset({ id: 'standard' })).toBe(true)
    // Shipped after every supported line of this plugin's devDependencies.
    expect(isShippedPreset({ id: 'chat' })).toBe(true)
    expect(isShippedPreset({ id: 'mine' })).toBe(false)
    // A declaration publishing a name for a shipped id owns its own copy.
    expect(isShippedPreset({ id: 'standard', name: 'Mine' })).toBe(false)
  })

  it('keeps a declaration that publishes its own name untranslated', () => {
    const t = vi.fn(dictionary())
    expect(presetDisplayCopy({ id: 'mine', name: 'Mine', description: 'Owned copy' }, t))
      .toEqual({ name: 'Mine', description: 'Owned copy' })
    expect(t).not.toHaveBeenCalled()
  })

  it('derives a label for a copy key the dictionary lacks, and reports it once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    // A dictionary older than the shipped preset: each key lookup falls through
    // to the key itself, which is not copy. The name is derived from its key,
    // the description has nothing to derive and stays absent.
    const sparse = dictionary({ nav: 'Nav' })
    expect(presetDisplayCopy({ id: 'standard' }, sparse)).toEqual({ name: 'Standard' })
    expect(warn).toHaveBeenCalledTimes(2)
    expect(warn.mock.calls.map(call => String(call[0])).join('\n')).toContain('presetStandardName')
    // One report per key, not one per render.
    presetDisplayCopy({ id: 'standard' }, sparse)
    expect(warn).toHaveBeenCalledTimes(2)
  })
})
