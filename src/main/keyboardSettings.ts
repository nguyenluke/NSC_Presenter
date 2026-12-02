import fs from 'fs'
import path from 'path'
import { randomUUID } from 'crypto'
import { DEFAULT_SHORTCUTS, ShortcutBindings, validateShortcuts } from '../shared/keyboardShortcuts'

const SHORTCUT_SCHEMA_VERSION = 2

export class KeyboardSettings {
  private file: string
  constructor(directory: string) { this.file = path.join(directory, 'keyboard-shortcuts.json') }
  read(): ShortcutBindings {
    if (!fs.existsSync(this.file)) return structuredClone(DEFAULT_SHORTCUTS)
    const raw = JSON.parse(fs.readFileSync(this.file, 'utf8'))
    if (raw && typeof raw === 'object' && !Array.isArray(raw) && raw.version === SHORTCUT_SCHEMA_VERSION && raw.bindings) {
      return validateShortcuts(raw.bindings)
    }
    const bindings = validateShortcuts(raw)
    const assigned = new Set(Object.values(bindings).flat())
    let migrated = false
    if (!assigned.has('PageDown') && bindings.next.length < 6) {
      bindings.next = [...bindings.next, 'PageDown']
      assigned.add('PageDown')
      migrated = true
    }
    if (!assigned.has('PageUp') && bindings.previous.length < 6) {
      bindings.previous = [...bindings.previous, 'PageUp']
      assigned.add('PageUp')
      migrated = true
    }
    try {
      this.writeVersioned(bindings)
    } catch {
      // Keep in-memory migrated bindings even if storage is read-only.
      void migrated
    }
    return bindings
  }
  save(value: unknown): ShortcutBindings {
    const bindings = validateShortcuts(value)
    this.writeVersioned(bindings)
    return bindings
  }
  private writeVersioned(bindings: ShortcutBindings): void {
    fs.mkdirSync(path.dirname(this.file), { recursive: true })
    const temporary = `${this.file}.${randomUUID()}.tmp`
    try {
      fs.writeFileSync(temporary, JSON.stringify({ version: SHORTCUT_SCHEMA_VERSION, bindings }, null, 2), { flag: 'wx' })
      fs.renameSync(temporary, this.file)
    } finally { if (fs.existsSync(temporary)) fs.unlinkSync(temporary) }
  }
}
