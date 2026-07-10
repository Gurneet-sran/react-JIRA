export const CLOUD_DATABASE_URL = import.meta.env.VITE_DEXIE_CLOUD_URL?.trim() ?? ''

export function isCloudConfigured(): boolean {
  return CLOUD_DATABASE_URL.length > 0
}
