import { createContext,useContext,useEffect,useState,type ReactNode } from 'react';
import { apiFetch } from '../lib/api';

export interface User {
  id: string;
  username: string;
  email: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string,password: string) => Promise<void>;
  register: (
    username: string,
    email: string,
    password: string,
    passwordConfirmation: string
  ) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user,setUser] = useState<User | null>(null);
  const [loading,setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ user: User }>('/api/user')
      .then((res) => setUser(res.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  },[]);

  const login = async (email: string,password: string) => {
    const res = await apiFetch<{ user: User }>('/api/login',{
      method: 'POST',
      body: JSON.stringify({ email,password }),
    });
    setUser(res.user);
  };

  const register = async (
    username: string,
    email: string,
    password: string,
    password_confirmation: string
  ) => {
    const res = await apiFetch<{ user: User }>('/api/register',{
      method: 'POST',
      body: JSON.stringify({ username,email,password,password_confirmation }),
    });
    setUser(res.user);
  };

  const logout = async () => {
    await apiFetch('/api/logout',{ method: 'POST' });
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user,loading,login,register,logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
