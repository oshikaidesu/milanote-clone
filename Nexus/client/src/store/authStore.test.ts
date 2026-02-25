import { describe, it, expect, beforeEach } from 'vitest'
import { useAuthStore } from './authStore'

describe('authStore', () => {
  beforeEach(() => {
    useAuthStore.getState().logout()
  })

  it('starts unauthenticated', () => {
    expect(useAuthStore.getState().isAuthenticated).toBe(false)
    expect(useAuthStore.getState().user).toBeNull()
  })

  it('login sets user and token', () => {
    useAuthStore.getState().login('fake-token', {
      id: '1',
      name: 'Test',
      username: 'test',
    })
    expect(useAuthStore.getState().isAuthenticated).toBe(true)
    expect(useAuthStore.getState().user?.name).toBe('Test')
    expect(useAuthStore.getState().token).toBe('fake-token')
  })

  it('logout clears state', () => {
    useAuthStore.getState().login('t', { id: '1', name: 'X', username: 'x' })
    useAuthStore.getState().logout()
    expect(useAuthStore.getState().isAuthenticated).toBe(false)
    expect(useAuthStore.getState().user).toBeNull()
  })
})
