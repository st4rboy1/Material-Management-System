import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  ReactNode,
} from 'react';
import api from '../services/api';

interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  avatar_url?: string;
  role: string;
  role_name?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface LoginResponse {
  token: string;
  user: User;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (data: Record<string, unknown>) => Promise<User>;
  logout: () => void;
  hasRole: (...roles: string[]) => boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const initialized = useRef(false);

  const initAuth = useCallback(async () => {
    if (initialized.current) return;
    initialized.current = true;
    const token = localStorage.getItem('mms_token');
    const savedUser = localStorage.getItem('mms_user');
    if (token && savedUser) {
      try {
        const res = await api.get<User>('/auth/me');
        setUser(res.data);
        localStorage.setItem('mms_user', JSON.stringify(res.data));
      } catch {
        localStorage.removeItem('mms_token');
        localStorage.removeItem('mms_user');
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    initAuth();
  }, [initAuth]);

  const login = async (email: string, password: string): Promise<User> => {
    const res = await api.post<LoginResponse>('/auth/login', { email, password });
    const { token, user: userData } = res.data;
    localStorage.setItem('mms_token', token);
    localStorage.setItem('mms_user', JSON.stringify(userData));
    setUser(userData);
    return userData;
  };

  const register = async (data: Record<string, unknown>): Promise<User> => {
    const res = await api.post<LoginResponse>('/auth/register', data);
    const { token, user: userData } = res.data;
    localStorage.setItem('mms_token', token);
    localStorage.setItem('mms_user', JSON.stringify(userData));
    setUser(userData);
    return userData;
  };

  const logout = (): void => {
    localStorage.removeItem('mms_token');
    localStorage.removeItem('mms_user');
    setUser(null);
  };

  const hasRole = (...roles: string[]): boolean => (user ? roles.includes(user.role) : false);

  const value: AuthContextType = { user, loading, login, register, logout, hasRole };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
