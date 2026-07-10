import { DEFAULT_ORGS } from './orgs'

export const DEMO_MEMBER_IDS: Record<string, Record<string, string>> = {
  'rlm-kanban-org-alpha': {
    'alex.morgan@example.com': 'mbr-alpha-alex',
    'sam.rivera@example.com': 'mbr-alpha-sam',
    'jordan.lee@example.com': 'mbr-alpha-jordan',
  },
  'rlm-kanban-org-beta': {
    'alex.morgan@example.com': 'mbr-beta-alex',
    'riley.chen@example.com': 'mbr-beta-riley',
    'casey.kim@example.com': 'mbr-beta-casey',
  },
}

export function getDemoMemberId(realmId: string, email: string): string | undefined {
  return DEMO_MEMBER_IDS[realmId]?.[email.trim().toLowerCase()]
}

export function getDemoMemberRealmIds(email: string): string[] {
  const normalized = email.trim().toLowerCase()
  return DEFAULT_ORGS.map((org) => org.realmId).filter((realmId) =>
    Boolean(DEMO_MEMBER_IDS[realmId]?.[normalized]),
  )
}
