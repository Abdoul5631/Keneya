import { createContext, useContext, useState, useEffect } from 'react';
import { login as loginAPI, monProfil, logout as logoutAPI } from 'api/auth';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null);
  const [profil, setProfil]   = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('access_token');
    if (token) {
      monProfil()
        .then((res) => {
          setUser({ ...res.data, profil: res.data.profil });
          setProfil(res.data.profil);
        })
        .catch(() => localStorage.clear())
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const login = async (email, password) => {
    const res = await loginAPI({ email, password });
    const { tokens, utilisateur, profil: p } = res.data;
    localStorage.setItem('access_token', tokens.access);
    localStorage.setItem('refresh_token', tokens.refresh);
    const fullUser = { ...utilisateur, profil: p };
    setUser(fullUser);
    setProfil(p);
    return fullUser;
  };

  const logout = async () => {
    try {
      const refresh = localStorage.getItem('refresh_token');
      await logoutAPI({ refresh });
    } catch {}
    localStorage.clear();
    setUser(null);
    setProfil(null);
  };

  const estPatient       = user?.role === 'PATIENT';
  const estProfessionnel = user?.role === 'PROFESSIONNEL';
  const estAdmin         = user?.role === 'ADMIN';
  const estResponsable   = user?.role === 'RESPONSABLE';

  return (
    <AuthContext.Provider value={{
      user, profil, loading,
      login, logout,
      estPatient, estProfessionnel,
      estAdmin, estResponsable
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);