import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { clearSession, getStoredUser, saveSession } from '../api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(getStoredUser());

  const login = useCallback((token, loggedInUser) => {
    saveSession(token, loggedInUser);
    setUser(loggedInUser);
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setUser(null);
  }, []);

  // api.js fires this event when the server says the token is no longer valid
  useEffect(() => {
    window.addEventListener('sweety:session-expired', logout);
    return () => window.removeEventListener('sweety:session-expired', logout);
  }, [logout]);

  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
