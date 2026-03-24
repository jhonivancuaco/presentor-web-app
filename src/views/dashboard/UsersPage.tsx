'use client';

import { FormEvent, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle, Copy, Lock, Mail, Pencil, Plus, User, Users as UsersIcon, X } from 'lucide-react';
import { DashboardLayout } from '../../components/DashboardLayout';
import { useAuth } from '../../contexts/AuthContext';
import { useUsers } from '../../hooks/useUsers';
import { assignableRoles, canAssignRole, canManageCompany, type UserRole } from '../../lib/roles';
import type { UserProfile } from '../../lib/types';

const roleLabels: Record<UserRole, string> = {
  admin: 'Admin',
  developer: 'Developer',
  representative: 'Representative',
};

export function UsersPage() {
  const { company, profile } = useAuth();
  const { users, loading, createStaffUser, updateUser } = useUsers();
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [representativeName, setRepresentativeName] = useState('');
  const [username, setUsername] = useState('');
  const [oppi, setOppi] = useState('');
  const [team, setTeam] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('representative');
  const [reissueSecretPassword, setReissueSecretPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);

  const themeColor = company?.theme_color || '#007bff';
  const isCompanyAdmin = canManageCompany(profile?.role);
  const adminCount = users.filter((user) => user.role === 'admin').length;

  const availableRoles = useMemo(
    () =>
      assignableRoles.filter((item) =>
        canAssignRole(profile?.role, item)
      ),
    [profile?.role]
  );

  const resetForm = () => {
    setEditingUser(null);
    setRepresentativeName('');
    setUsername('');
    setOppi('');
    setTeam('');
    setEmail('');
    setPassword('');
    setRole(availableRoles[0] || 'representative');
    setReissueSecretPassword(false);
    setError('');
    setSuccess('');
  };

  const openCreateModal = () => {
    resetForm();
    setShowModal(true);
  };

  const openEditModal = (user: UserProfile) => {
    if (!isCompanyAdmin && user.role === 'admin') {
      return;
    }

    setEditingUser(user);
    setRepresentativeName(user.name || '');
    setUsername(user.username || '');
    setOppi(user.oppi || '');
    setTeam(user.team || '');
    setEmail(user.email || '');
    setPassword('');
    setRole(user.role);
    setReissueSecretPassword(false);
    setError('');
    setSuccess('');
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    resetForm();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);

    const name = representativeName.trim();

    if (!name) {
      setError('Representative name is required');
      setSaving(false);
      return;
    }

    if (!editingUser && password.length < 6) {
      setError('Password must be at least 6 characters long');
      setSaving(false);
      return;
    }

    if (editingUser && password && password.length < 6) {
      setError('Password must be at least 6 characters long');
      setSaving(false);
      return;
    }

    if (editingUser) {
      const { error: updateError } = await updateUser(editingUser.id, {
        username: username || undefined,
        email,
        password: password || undefined,
        name,
        oppi: oppi || undefined,
        team: team || undefined,
        reissueSecretPassword,
        role,
      });

      if (updateError) {
        setError(updateError.message);
      } else {
        setSuccess('User updated successfully!');
        setTimeout(() => closeModal(), 1200);
      }
    } else {
      const { error: createError } = await createStaffUser({
        username: username || undefined,
        email,
        password,
        name,
        oppi: oppi || undefined,
        team: team || undefined,
        role,
      });

      if (createError) {
        setError(createError.message);
      } else {
        setSuccess('User created successfully!');
        setRepresentativeName('');
        setUsername('');
        setOppi('');
        setTeam('');
        setEmail('');
        setPassword('');
        setRole(availableRoles[0] || 'representative');
      }
    }

    setSaving(false);
  };

  const handleCopySecretPassword = async () => {
    if (!editingUser?.secret_password) {
      return;
    }

    try {
      await navigator.clipboard.writeText(editingUser.secret_password);
      setSuccess('Secret password copied.');
    } catch {
      setError('Failed to copy secret password');
    }
  };

  const isOnlyAdminUser = Boolean(editingUser && editingUser.role === 'admin' && adminCount === 1);

  return (
    <DashboardLayout currentPage="users">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Users</h1>
            <p className="text-gray-600">Manage team members, roles, and access permissions</p>
          </div>
          <button
            onClick={openCreateModal}
            className="flex items-center space-x-2 px-4 py-2 text-white rounded-lg font-medium hover:opacity-90 transition-opacity"
            style={{ backgroundColor: themeColor }}
          >
            <Plus className="h-5 w-5" />
            <span>Add User</span>
          </button>
        </div>

        {loading ? (
          <div className="bg-white rounded-xl shadow-sm p-8">
            <div className="animate-pulse space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="grid grid-cols-5 gap-4">
                  <div className="h-4 bg-gray-200 rounded"></div>
                  <div className="h-4 bg-gray-200 rounded"></div>
                  <div className="h-4 bg-gray-200 rounded"></div>
                  <div className="h-4 bg-gray-200 rounded"></div>
                  <div className="h-4 bg-gray-200 rounded"></div>
                </div>
              ))}
            </div>
          </div>
        ) : users.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm p-12 text-center">
            <UsersIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No users yet</h3>
            <p className="text-gray-600 mb-6">Start by adding your first user account</p>
            <button
              onClick={openCreateModal}
              className="inline-flex items-center space-x-2 px-4 py-2 text-white rounded-lg font-medium hover:opacity-90 transition-opacity"
              style={{ backgroundColor: themeColor }}
            >
              <Plus className="h-5 w-5" />
              <span>Add User</span>
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Name</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Username</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Email</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Role</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Joined</th>
                    <th className="px-6 py-3 text-right text-xs font-semibold uppercase tracking-wide text-gray-500">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {users.map((user) => (
                    <tr key={user.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4">
                        <div className="font-medium text-gray-900">
                          {user.name}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600">{user.username || '-'}</td>
                      <td className="px-6 py-4 text-sm text-gray-600">{user.email || 'No email found'}</td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                            user.role === 'admin'
                              ? 'bg-red-100 text-red-700'
                              : user.role === 'developer'
                                ? 'bg-blue-100 text-blue-700'
                                : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {roleLabels[user.role]}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600">
                        {new Date(user.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => openEditModal(user)}
                          disabled={!isCompanyAdmin && user.role === 'admin'}
                          className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Pencil className="h-4 w-4" />
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="hide-scrollbar bg-white rounded-xl shadow-xl max-w-xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 z-10 flex justify-between items-center border-b border-gray-200 bg-white p-6">
              <h2 className="text-xl font-bold text-gray-900">{editingUser ? 'Edit User' : 'Add User'}</h2>
              <button onClick={closeModal} className="text-gray-400 hover:text-gray-600">
                <X className="h-6 w-6" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-start space-x-2">
                  <AlertCircle className="h-5 w-5 flex-shrink-0 mt-0.5" />
                  <span className="text-sm">{error}</span>
                </div>
              )}

              {success && (
                <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg flex items-start space-x-2">
                  <CheckCircle className="h-5 w-5 flex-shrink-0 mt-0.5" />
                  <span className="text-sm">{success}</span>
                </div>
              )}

              {editingUser && (
                <div>
                  <h3 className="text-xl font-bold text-gray-900">Edit User</h3>
                  <p className="mt-1 text-sm text-gray-600">Update account details, access, or re-issue a credential.</p>
                </div>
              )}

              <div>
                <label htmlFor="user-name" className="block text-sm font-medium text-gray-700 mb-2">
                  Representative Name
                </label>
                <input
                  id="user-name"
                  type="text"
                  required
                  value={representativeName}
                  onChange={(e) => setRepresentativeName(e.target.value)}
                  className="block w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <div>
                <label htmlFor="user-username" className="block text-sm font-medium text-gray-700 mb-2">
                  Username
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <User className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    id="user-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Optional username"
                  />
                </div>
              </div>

              {editingUser && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="user-oppi" className="block text-sm font-medium text-gray-700 mb-2">
                      OPPI
                    </label>
                    <input
                      id="user-oppi"
                      type="text"
                      value={oppi}
                      onChange={(e) => setOppi(e.target.value)}
                      className="block w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label htmlFor="user-team" className="block text-sm font-medium text-gray-700 mb-2">
                      Team
                    </label>
                    <input
                      id="user-team"
                      type="text"
                      value={team}
                      onChange={(e) => setTeam(e.target.value)}
                      className="block w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="user-email" className="block text-sm font-medium text-gray-700 mb-2">
                  Email
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Mail className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    id="user-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="user-password" className="block text-sm font-medium text-gray-700 mb-2">
                  {editingUser ? 'Manual Password' : 'Password'}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    id="user-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder={editingUser ? 'Optional' : 'Enter password'}
                    autoComplete="new-password"
                  />
                </div>
                {editingUser && (
                  <p className="mt-1 text-xs text-gray-500">
                    Optional. If entered, this becomes the dashboard login password.
                  </p>
                )}
              </div>

              {editingUser && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Secret Password
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      readOnly
                      value={editingUser.secret_password || ''}
                      className="block w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50 font-mono text-gray-900"
                    />
                    <button
                      type="button"
                      onClick={handleCopySecretPassword}
                      className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                    >
                      Copy
                    </button>
                  </div>
                  <p className="mt-1 text-xs text-gray-500">
                    Admin secret keygen for offline credential use.
                  </p>
                </div>
              )}

              <div>
                <label htmlFor="user-role" className="block text-sm font-medium text-gray-700 mb-2">
                  Access
                </label>
                <select
                  id="user-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  disabled={isOnlyAdminUser}
                  className="block w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  {availableRoles.map((item) => (
                    <option key={item} value={item}>
                      {roleLabels[item]}
                    </option>
                  ))}
                </select>
                {isOnlyAdminUser && (
                  <p className="mt-2 text-xs text-gray-500">
                    This field is locked because this is the only admin at the company.
                  </p>
                )}
              </div>

              {editingUser && (
                <label className="flex items-center gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={reissueSecretPassword}
                    onChange={(e) => setReissueSecretPassword(e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>Re-issue credential password</span>
                </label>
              )}

              <div className="flex space-x-3 pt-4">
                <button
                  type="button"
                  onClick={closeModal}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 px-4 py-2 text-white rounded-lg font-medium hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{ backgroundColor: themeColor }}
                >
                  {saving ? 'Saving...' : editingUser ? 'Save Changes' : 'Add User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
