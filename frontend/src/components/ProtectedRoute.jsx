import { Navigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';

export default function ProtectedRoute({ children }) {
    const { user } = useAuth();
    // Connecté : on affiche la page. Sinon : redirection vers la connexion.
    return user ? children : <Navigate to="/login" replace />;
}