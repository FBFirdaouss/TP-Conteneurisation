import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';

export default function Navbar() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate('/');
    };

    return (
        <nav className="navbar" aria-label="Navigation principale">
            <Link to="/" className="brand"><span aria-hidden="true">✦</span> MiniBlog</Link>
            <div className="nav-actions">
                {user ? (
                    <>
                        <Link to="/new" className="nav-link">Écrire</Link>
                        <Link to="/import" className="nav-link">Importer</Link>
                        <span className="welcome muted">Bonjour, {user.username}</span>
                        <button className="btn btn-outline" onClick={handleLogout}>Déconnexion</button>
                    </>
                ) : (
                    <>
                        <Link to="/login" className="nav-link">Connexion</Link>
                        <Link to="/register" className="btn">Créer un compte</Link>
                    </>
                )}
            </div>
        </nav>
    );
}