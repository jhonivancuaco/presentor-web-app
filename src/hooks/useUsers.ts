'use client';

import { useState, useEffect } from 'react';
import { api } from '../lib/api';
import type { UserProfile } from '../lib/types';
import { useAuth } from '../contexts/AuthContext';

export function useUsers() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const { company } = useAuth();

  const fetchUsers = async () => {
    if (!company) {
      setUsers([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      const data = await api.listUsers();
      setUsers(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [company?.id]);

  const createStaffUser = async (userData: {
    username?: string;
    email: string;
    password: string;
    name: string;
    oppi?: string;
    team?: string;
    role: UserProfile['role'];
  }) => {
    if (!company) {
      return { error: new Error('No company found') };
    }

    try {
      const created = await api.createStaffUser(userData);
      setUsers((prev) => [created, ...prev]);
      return { data: created, error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const updateUser = async (id: string, userData: {
    username?: string;
    email?: string;
    password?: string;
    name?: string;
    oppi?: string;
    team?: string;
    reissueSecretPassword?: boolean;
    role?: UserProfile['role'];
  }) => {
    try {
      const updated = await api.updateUser(id, userData);
      setUsers((prev) => prev.map((user) => (user.id === id ? updated : user)));
      return { data: updated, error: null };
    } catch (error) {
      return { data: null, error: error as Error };
    }
  };

  return {
    users,
    loading,
    createStaffUser,
    updateUser,
    refreshUsers: fetchUsers,
  };
}
