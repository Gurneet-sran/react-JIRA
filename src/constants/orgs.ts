export interface OrgDefinition {
  slug: string
  name: string
  realmId: string
}

export const DEFAULT_ORGS: OrgDefinition[] = [
  { slug: 'org-alpha', name: 'Org Alpha', realmId: 'rlm-kanban-org-alpha' },
  { slug: 'org-beta', name: 'Org Beta', realmId: 'rlm-kanban-org-beta' },
]

export function getOrgBySlug(slug: string): OrgDefinition | undefined {
  return DEFAULT_ORGS.find((org) => org.slug === slug)
}

export function getOrgByName(name: string): OrgDefinition | undefined {
  return DEFAULT_ORGS.find((org) => org.name === name)
}

export function getOrgRealmId(slug: string): string | undefined {
  return getOrgBySlug(slug)?.realmId
}
