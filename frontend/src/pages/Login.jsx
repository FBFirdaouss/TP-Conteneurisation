import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api.js';
import { useAuth } from '../AuthContext.jsx';

export default function Login() {
    const [form, setForm] = useState({ email: '', password: '' });
    const [error, setError] = useState('');
    const { saveSession } = useAuth();
    const navigate = useNavigate();

    const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

    const handleSubmit = async (e) => {
        e.preventDefault();
        // Validation côté client : les deux champs sont obligatoires
        if (!form.email || !form.password) return setError('Tous les champs sont obligatoires');

        try {
            const { data } = await api.post('/auth/login', form);
            saveSession(data);
            navigate('/');
        } catch (err) {
            setError(err.response?.data?.message || 'Erreur serveur');
        }
    };

    return (
        <form className="form-card auth-form" onSubmit={handleSubmit}>
            <p className="eyebrow">BON RETOUR</p>
            <h1>Se connecter</h1>
            <p className="form-intro">Retrouvez vos articles et continuez à partager vos idées.</p>
            {error && <p className="notice notice-error" role="alert">{error}</p>}
            <label className="field-label" htmlFor="login-email">Adresse e-mail</label>
            <input id="login-email" name="email" type="email" autoComplete="email" placeholder="vous@exemple.com" value={form.email} onChange={handleChange} required />
            <label className="field-label" htmlFor="login-password">Mot de passe</label>
            <input id="login-password" name="password" type="password" autoComplete="current-password" placeholder="Votre mot de passe" value={form.password} onChange={handleChange} required />
            <button type="submit">Se connecter</button>
        </form>
    );
}