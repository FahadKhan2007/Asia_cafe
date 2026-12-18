import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import API from '../api/api';

const AuthContext = createContext();

const ADMIN_ROLES = ['admin', 'super_admin', 'restaurant_admin', 'manager'];

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('asia_cafe_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  const persistUser = (userObj) => {
    setUser(userObj);
    if (userObj) {
      localStorage.setItem('asia_cafe_user', JSON.stringify(userObj));
    } else {
      localStorage.removeItem('asia_cafe_user');
    }
  };

  const getStoredToken = () => {
    try {
      const saved = JSON.parse(localStorage.getItem('asia_cafe_user') || 'null');
      return saved?.token || '';
    } catch {
      return '';
    }
  };

  const logout = useCallback(async () => {
    try {
      await API.post('/auth/logout');
    } catch {
      // continue local cleanup
    }
    persistUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const { data } = await API.get('/auth/me');
      if (data.success && data.user) {
        let latest = null;
        setUser((prev) => {
          const token = prev?.token || getStoredToken();
          latest = { ...(prev || {}), ...data.user, ...(token ? { token } : {}) };
          localStorage.setItem('asia_cafe_user', JSON.stringify(latest));
          return latest;
        });
        return latest;
      }
    } catch (error) {
      if (error.response?.status === 401) {
        persistUser(null);
      }
    }
    return null;
  }, []);

  useEffect(() => {
    const checkAuth = async () => {
      if (user) {
        await refreshUser();
      }
      setLoading(false);
    };
    checkAuth();
  }, []);

  const login = async (email, password, totpCode = '') => {
    const isRecovery = totpCode && totpCode.includes('-');
    const { data } = await API.post('/auth/login', {
      email,
      password,
      ...(totpCode && !isRecovery ? { totpCode } : {}),
      ...(totpCode && isRecovery ? { recoveryCode: totpCode } : {})
    });
    if (data.success) {
      const userPayload = { ...data.user, token: data.token };
      persistUser(userPayload);
      return userPayload;
    }
  };

  const register = async (name, email, password, phone) => {
    const { data } = await API.post('/auth/register', { name, email, password, phone });
    if (data.success) {
      const userPayload = { ...data.user, token: data.token };
      persistUser(userPayload);
      return userPayload;
    }
  };

  const updateProfile = async (formData) => {
    const { data } = await API.put('/auth/profile', formData);
    if (data.success) {
      const updated = { ...user, ...data.user };
      persistUser(updated);
      return updated;
    }
  };

  const changePassword = async (currentPassword, newPassword) => {
    const { data } = await API.put('/auth/change-password', {
      currentPassword,
      newPassword
    });
    return data;
  };

  const addAddress = async (addressData) => {
    const { data } = await API.post('/auth/addresses', addressData);
    if (data.success) {
      const updated = { ...user, addresses: data.addresses };
      persistUser(updated);
      return data.addresses;
    }
  };

  const updateAddress = async (id, addressData) => {
    const { data } = await API.put(`/auth/addresses/${id}`, addressData);
    if (data.success) {
      const updated = { ...user, addresses: data.addresses };
      persistUser(updated);
      return data.addresses;
    }
  };

  const deleteAddress = async (id) => {
    const { data } = await API.delete(`/auth/addresses/${id}`);
    if (data.success) {
      const updated = { ...user, addresses: data.addresses };
      persistUser(updated);
      return data.addresses;
    }
  };

  const requestAccountDeletion = async (reason) => {
    const { data } = await API.post('/auth/delete-request', { reason });
    return data;
  };

  const role = user?.role || '';
  const isAdmin = ADMIN_ROLES.includes(role);
  const isKitchenStaff = role === 'kitchen_staff' || isAdmin;
  const isDeliveryStaff = role === 'delivery_staff' || isAdmin;

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        refreshUser,
        updateProfile,
        changePassword,
        addAddress,
        updateAddress,
        deleteAddress,
        requestAccountDeletion,
        isAdmin,
        isKitchenStaff,
        isDeliveryStaff
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
