import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'
import { environmentStorageKey } from '../environment'

export async function getItemAsync(key: string): Promise<string | null> {
  key = environmentStorageKey(key)
  if (Platform.OS === 'web') {
    return browserSessionStorage().getItem(key)
  }
  return SecureStore.getItemAsync(key)
}

export async function setItemAsync(key: string, value: string): Promise<void> {
  key = environmentStorageKey(key)
  if (Platform.OS === 'web') {
    browserSessionStorage().setItem(key, value)
    return
  }
  await SecureStore.setItemAsync(key, value)
}

export async function deleteItemAsync(key: string): Promise<void> {
  key = environmentStorageKey(key)
  if (Platform.OS === 'web') {
    browserSessionStorage().removeItem(key)
    return
  }
  await SecureStore.deleteItemAsync(key)
}

function browserSessionStorage(): Storage {
  if (typeof globalThis.sessionStorage === 'undefined') {
    throw new Error('Browser session storage is unavailable.')
  }
  return globalThis.sessionStorage
}
