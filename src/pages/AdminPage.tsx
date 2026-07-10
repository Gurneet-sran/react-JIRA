import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { db } from '../db/kanbanDB'
import { createOrg, deduplicateOrgMembers, ensureOrgMember, getAllManagedOrgs, listOrgMembers, provisionDemoOrgMemberships, type UserOrg } from '../services/orgService'
import { pullCloudData, pushCloudData } from '../services/syncService'
import type { AppRole } from '../constants/dummyUsers'

const ROLE_OPTIONS: { value: AppRole; label: string }[] = [
  { value: 'admin', label: 'Admin' },
  { value: 'editor', label: 'Editor' },
  { value: 'contributor', label: 'Contributor' },
  { value: 'viewer', label: 'Viewer' },
]

export function AdminPage() {
  const { user } = useAuth()
  const [orgs, setOrgs] = useState<UserOrg[]>([])
  const [selectedRealmId, setSelectedRealmId] = useState<string>('')
  const [inviteName, setInviteName] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<AppRole>('viewer')
  const [newOrgName, setNewOrgName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [membersSyncing, setMembersSyncing] = useState(false)

  useEffect(() => {
    void getAllManagedOrgs().then((managed) => {
      setOrgs(managed)
      setSelectedRealmId((current) => current || managed[0]?.realmId || '')
    })
  }, [])

  const selectedOrg = useMemo(
    () => orgs.find((org) => org.realmId === selectedRealmId) ?? null,
    [orgs, selectedRealmId],
  )

  const members = useLiveQuery(
    async () => {
      if (!selectedRealmId) return []
      return listOrgMembers(selectedRealmId)
    },
    [selectedRealmId, membersSyncing],
    [],
  )

  const handleCreateOrg = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      const name = newOrgName.trim()
      if (!name) {
        setError('Organization name is required.')
        return
      }

      setSaving(true)
      setError(null)
      try {
        const created = await createOrg(name)
        const updated = await getAllManagedOrgs()
        setOrgs(updated)
        setSelectedRealmId(created.realmId)
        setNewOrgName('')
      } catch {
        setError('Failed to create organization.')
      } finally {
        setSaving(false)
      }
    },
    [newOrgName],
  )

  useEffect(() => {
    if (!selectedRealmId) return
    void (async () => {
      setMembersSyncing(true)
      try {
        await db.open()
        await pullCloudData()
        await provisionDemoOrgMemberships()
        await deduplicateOrgMembers(selectedRealmId)
        await pushCloudData()
      } finally {
        setMembersSyncing(false)
      }
    })()
  }, [selectedRealmId])

  const handleInvite = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      if (!selectedRealmId) return
      const name = inviteName.trim()
      const email = inviteEmail.trim()
      if (!name || !email) {
        setError('Name and email are required.')
        return
      }

      setSaving(true)
      setError(null)
      try {
        await ensureOrgMember(selectedRealmId, email, name, inviteRole)
        setInviteName('')
        setInviteEmail('')
        setInviteRole('viewer')
      } catch {
        setError('Failed to send invite.')
      } finally {
        setSaving(false)
      }
    },
    [inviteName, inviteEmail, inviteRole, selectedRealmId],
  )

  const handleRoleChange = useCallback(
    async (
      memberId: string | undefined,
      email: string,
      name: string,
      role: AppRole,
    ) => {
      if (!selectedRealmId) return
      setSaving(true)
      setError(null)
      try {
        if (memberId) {
          await db.members.update(memberId, { roles: [role] })
        } else {
          await ensureOrgMember(selectedRealmId, email, name, role)
        }
        await pushCloudData()
      } catch {
        setError('Failed to update role.')
      } finally {
        setSaving(false)
      }
    },
    [selectedRealmId],
  )

  const handleRemove = useCallback(
    async (memberId: string, memberEmail: string | undefined) => {
      if (memberEmail === user?.email) {
        const confirmed = window.confirm(
          'You are about to remove yourself. You may lose admin access. Continue?',
        )
        if (!confirmed) return
      }

      setSaving(true)
      setError(null)
      try {
        await db.members.delete(memberId)
      } catch {
        setError('Failed to remove member.')
      } finally {
        setSaving(false)
      }
    },
    [user?.email],
  )

  const sortedMembers = useMemo(() => members ?? [], [members])

  return (
    <main className="min-h-svh bg-gray-100 p-6">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">Admin — Manage Organizations</h1>
          <Link
            to="/board"
            className="rounded-lg px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-200"
          >
            ← Back
          </Link>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <section className="mb-8 rounded-xl bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-gray-900">Organizations</h2>
          <div className="mb-4 flex flex-wrap gap-2">
            {orgs.map((org) => (
              <button
                key={org.realmId}
                type="button"
                onClick={() => setSelectedRealmId(org.realmId)}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                  org.realmId === selectedRealmId
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {org.name}
              </button>
            ))}
          </div>
          <form onSubmit={handleCreateOrg} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label htmlFor="new-org-name" className="mb-1 block text-sm font-medium text-gray-700">
                New organization
              </label>
              <input
                id="new-org-name"
                type="text"
                value={newOrgName}
                onChange={(e) => setNewOrgName(e.target.value)}
                placeholder="Organization name"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-gray-800 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-900 disabled:opacity-60"
            >
              Create org
            </button>
          </form>
        </section>

        {selectedOrg && (
          <>
            <section className="mb-8 rounded-xl bg-white p-6 shadow-sm">
              <h2 className="mb-1 text-lg font-semibold text-gray-900">
                Invite to {selectedOrg.name}
              </h2>
              <p className="mb-4 text-sm text-gray-500">
                Add members to this organization. They will only see tasks in this org.
              </p>
              <form onSubmit={handleInvite} className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label htmlFor="invite-name" className="mb-1 block text-sm font-medium text-gray-700">
                    Name
                  </label>
                  <input
                    id="invite-name"
                    type="text"
                    value={inviteName}
                    onChange={(e) => setInviteName(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
                <div className="flex-1">
                  <label htmlFor="invite-email" className="mb-1 block text-sm font-medium text-gray-700">
                    Email
                  </label>
                  <input
                    id="invite-email"
                    type="email"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="invite-role" className="mb-1 block text-sm font-medium text-gray-700">
                    Role
                  </label>
                  <select
                    id="invite-role"
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as AppRole)}
                    className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  >
                    {ROLE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
                >
                  Send Invite
                </button>
              </form>
            </section>

            <section className="rounded-xl bg-white p-6 shadow-sm">
              <h2 className="mb-4 text-lg font-semibold text-gray-900">
                Members — {selectedOrg.name}
              </h2>
              {membersSyncing ? (
                <p className="text-sm text-gray-500">Loading members…</p>
              ) : sortedMembers.length === 0 ? (
                <p className="text-sm text-gray-500">No members yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-gray-200 text-gray-600">
                        <th className="pb-3 pr-4 font-medium">Name</th>
                        <th className="pb-3 pr-4 font-medium">Email</th>
                        <th className="pb-3 pr-4 font-medium">Role</th>
                        <th className="pb-3 font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedMembers.map((member) => {
                        const memberId = member.id
                        const rowKey = memberId ?? member.email ?? member.name ?? 'member'
                        const currentRole = (member.roles?.[0] ?? 'viewer') as AppRole
                        const canEdit = Boolean(memberId) || Boolean(member.email)
                        return (
                          <tr key={rowKey} className="border-b border-gray-100">
                            <td className="py-3 pr-4 font-medium text-gray-900">
                              {member.name ?? '—'}
                            </td>
                            <td className="py-3 pr-4 text-gray-600">{member.email ?? '—'}</td>
                            <td className="py-3 pr-4">
                              <select
                                value={currentRole}
                                onChange={(e) =>
                                  void handleRoleChange(
                                    memberId,
                                    member.email,
                                    member.name,
                                    e.target.value as AppRole,
                                  )
                                }
                                disabled={saving || !canEdit}
                                className="rounded border border-gray-300 px-2 py-1 text-sm disabled:opacity-60"
                              >
                                {ROLE_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-3">
                              <button
                                type="button"
                                onClick={() =>
                                  memberId && void handleRemove(memberId, member.email)
                                }
                                disabled={saving || !canEdit}
                                className="rounded px-2 py-1 text-red-600 transition-colors hover:bg-red-50 disabled:opacity-40"
                                aria-label={`Remove ${member.name}`}
                              >
                                ×
                              </button>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  )
}
