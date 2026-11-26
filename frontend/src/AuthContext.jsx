import { createContext, useContext, useState } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    // useState : variable "réactive". Quand elle change, l'écran se met à jour.
    // La fonction passée en argument ne s'exécute qu'au premier affichage :
    // elle relit l'utilisateur sauvegardé dans le navigateur.
    const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user') || 'null'));

    // Appelée après une connexion ou inscription réussie
    const saveSession = ({ token, user }) => {
        localStorage.setItem('token', token);
        localStorage.setItem('user', JSON.stringify(user));
        setUser(user);
    };

    const logout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setUser(null);
    };

    return (
        <AuthContext.Provider value={{ user, saveSession, logout }}>
            {children}
        </AuthContext.Provider>
    );
}

// Raccourci pour utiliser le contexte dans n'importe quel composant
export const useAuth = () => useContext(AuthContext);