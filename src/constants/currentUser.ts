export const CURRENT_USER = {
  name: 'Alex Morgan',
  avatarUrl: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Alex+Morgan',
} as const

export function avatarUrlForName(name: string): string {
  return `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name)}`
}
