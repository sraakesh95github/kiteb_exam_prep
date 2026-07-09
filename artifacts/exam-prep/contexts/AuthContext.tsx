import React, { createContext, useContext, useState } from "react";

type User = {
  username: string;
  isAdmin: boolean;
};

type AuthContextType = {
  user: User | null;
  login: (username: string, password: string) => boolean;
  logout: () => void;
};

const CREDENTIALS: Record<string, { password: string; isAdmin: boolean }> = {
  admin: { password: "admin123", isAdmin: true },
  user: { password: "user123", isAdmin: false },
};

const AuthContext = createContext<AuthContextType>({
  user: null,
  login: () => false,
  logout: () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);

  const login = (username: string, password: string): boolean => {
    const cred = CREDENTIALS[username.toLowerCase()];
    if (!cred || cred.password !== password) return false;
    setUser({ username: username.toLowerCase(), isAdmin: cred.isAdmin });
    return true;
  };

  const logout = () => setUser(null);

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
