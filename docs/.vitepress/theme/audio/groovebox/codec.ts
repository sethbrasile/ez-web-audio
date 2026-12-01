import type { GrooveboxState } from './state'
import { defaultState, validateState } from './state'

export function encodeState(state: GrooveboxState): string {
  const bytes = new TextEncoder().encode(JSON.stringify(validateState(state)))
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function decodeState(encoded: string): GrooveboxState {
  try {
    const binary = atob(encoded.replace(/-/g, '+').replace(/_/g, '/'))
    const bytes = Uint8Array.from(binary, char => char.charCodeAt(0))
    return validateState(JSON.parse(new TextDecoder().decode(bytes)))
  }
  catch {
    return defaultState()
  }
}

export function stateToHash(state: GrooveboxState): string {
  return `#gb=${encodeState(state)}`
}

export function stateFromLocation(hash: string): GrooveboxState | null {
  return hash.startsWith('#gb=') ? decodeState(hash.slice(4)) : null
}
