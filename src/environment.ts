export const isUat = process.env.EXPO_PUBLIC_APP_ENVIRONMENT === 'uat'

export function environmentStorageKey(key: string) {
  return isUat ? `uat.${key}` : key
}
