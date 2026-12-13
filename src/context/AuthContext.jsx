import React, { createContext, useContext, useState, useEffect } from 'react';
import api, { getSafeToken, authService } from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(getSafeToken());
  const [role, setRole] = useState(localStorage.getItem('userRole') || null);
  const [loading, setLoading] = useState(true);

  // Synchronize token state changes with storage keys
  const saveAuthSession = (newToken, userObj, userRole) => {
    // Save to safe key
    localStorage.setItem('fitness_token', newToken);
    // Backward compatibility keys
    localStorage.setItem('token', newToken);
    localStorage.setItem('authToken', newToken);
    
    if (userRole === 'coach') {
      localStorage.setItem('coachToken', newToken);
      localStorage.removeItem('clientToken');
    } else {
      localStorage.setItem('clientToken', newToken);
      localStorage.removeItem('coachToken');
    }

    if (userObj) {
      localStorage.setItem('user', JSON.stringify(userObj));
      localStorage.setItem('userName', `${userObj.first_name || ''} ${userObj.last_name || ''}`.trim());
      localStorage.setItem('userEmail', userObj.email || '');
      localStorage.setItem('userId', userObj.id || '');
    }

    localStorage.setItem('userRole', userRole);
    localStorage.setItem('userType', userRole);

    setToken(newToken);
    setUser(userObj);
    setRole(userRole);
  };

  const clearAuthSession = () => {
    const keys = [
      'fitness_token', 'authToken', 'token', 'clientToken', 'coachToken',
      'user', 'userName', 'userEmail', 'userId', 'userRole', 'userType'
    ];
    keys.forEach(k => localStorage.removeItem(k));
    
    setToken(null);
    setUser(null);
    setRole(null);
  };

  const checkAuth = async () => {
    const currentToken = getSafeToken();
    if (!currentToken) {
      clearAuthSession();
      setLoading(false);
      return;
    }

    try {
      const response = await authService.me();
      if (response.data && response.data.success) {
        const { user: u, role: resolvedRole } = response.data.data;
        saveAuthSession(currentToken, u, resolvedRole);
      } else {
        clearAuthSession();
      }
    } catch (error) {
      console.warn('Authentication check failed:', error.message);
      clearAuthSession();
    } finally {
      setLoading(false);
    }
  };

  // Run on startup
  useEffect(() => {
    checkAuth();
  }, []);

  const login = async (email, password) => {
    try {
      const response = await authService.login(email.trim(), password);
      if (response.data && response.data.success) {
        const { token, role, user } = response.data.data;
        saveAuthSession(token, user, role);
        return { success: true, role };
      }
      return { success: false, message: response.data.message || 'Login failed' };
    } catch (error) {
      const message = error.response?.data?.message || 'Network error. Please try again.';
      return { success: false, message, code: error.response?.data?.code, onboardingToken: error.response?.data?.onboardingToken };
    }
  };

  const register = async (formData) => {
    try {
      const response = await authService.register(formData);
      if (response.data && response.data.success) {
        return { success: true, message: response.data.message, user: response.data.data };
      }
      return { success: false, message: response.data.message || 'Registration failed' };
    } catch (error) {
      const message = error.response?.data?.message || 'Network error. Please try again.';
      return { success: false, message };
    }
  };

  const logout = async () => {
    try {
      await authService.logout();
    } catch (err) {
      console.warn('Logout request failed:', err.message);
    } finally {
      clearAuthSession();
    }
  };

  const value = {
    user,
    token,
    role,
    loading,
    login,
    register,
    logout,
    checkAuth,
    saveAuthSession
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
