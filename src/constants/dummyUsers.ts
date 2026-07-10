import { avatarUrlForName } from './currentUser'

export type AppRole = 'admin' | 'editor' | 'contributor' | 'viewer'

export interface DummyUser {
  id: string
  name: string
  email: string
  avatarUrl: string
  role: AppRole
  orgSlugs: string[]
  displayLabel: string
}

export const DUMMY_USERS: DummyUser[] = [
  {
    id: 'dummy-admin-alex',
    name: 'Alex Morgan',
    email: 'alex.morgan@example.com',
    avatarUrl: avatarUrlForName('Alex Morgan'),
    role: 'admin',
    orgSlugs: ['org-alpha', 'org-beta'],
    displayLabel: 'Alex Morgan — Admin (all orgs)',
  },
  {
    id: 'dummy-editor-sam',
    name: 'Sam Rivera',
    email: 'sam.rivera@example.com',
    avatarUrl: avatarUrlForName('Sam Rivera'),
    role: 'editor',
    orgSlugs: ['org-alpha'],
    displayLabel: 'Sam Rivera — Org Alpha (editor)',
  },
  {
    id: 'dummy-viewer-jordan',
    name: 'Jordan Lee',
    email: 'jordan.lee@example.com',
    avatarUrl: avatarUrlForName('Jordan Lee'),
    role: 'viewer',
    orgSlugs: ['org-alpha'],
    displayLabel: 'Jordan Lee — Org Alpha (viewer)',
  },
  {
    id: 'dummy-editor-riley',
    name: 'Riley Chen',
    email: 'riley.chen@example.com',
    avatarUrl: avatarUrlForName('Riley Chen'),
    role: 'editor',
    orgSlugs: ['org-beta'],
    displayLabel: 'Riley Chen — Org Beta (editor)',
  },
  {
    id: 'dummy-viewer-casey',
    name: 'Casey Kim',
    email: 'casey.kim@example.com',
    avatarUrl: avatarUrlForName('Casey Kim'),
    role: 'viewer',
    orgSlugs: ['org-beta'],
    displayLabel: 'Casey Kim — Org Beta (viewer)',
  },
]

export function getDummyUserByEmail(email: string | undefined): DummyUser | undefined {
  if (!email) return undefined
  const normalized = email.trim().toLowerCase()
  return DUMMY_USERS.find((user) => user.email.toLowerCase() === normalized)
}
