import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api.js';
import { useAuth } from '../AuthContext.jsx';

export default function Register() {
    const [form, setForm] = useState({ username: '', email: '', password: '' });
    const [errors, setErrors] = useState([]);
    const { saveSession } = useAuth();
    const navigate = useNavigate();

    // Met à jour le bon champ : e.target.name vaut "username", "email" ou "password"
    const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

    // Validation côté client : retourne la liste des problèmes trouvés
    const validate = () => {
        const errs = [];
        if (form.username.trim().length < 3) errs.push("Nom d'utilisateur : 3 caractères minimum");
        if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.push('Email invalide');
        if (form.password.length < 6) errs.push('Mot de passe : 6 caractères minimum');
        return errs;
    };

    const handleSubmit = async (e) => {
        e.preventDefault(); // empêche le rechargement de la page
        const errs = validate();
        if (errs.length) return setErrors(errs); // on s'arrête : rien n'est envoyé

        try {
            const { data } = await api.post('/auth/register', form);
            saveSession(data); // sauvegarde le token et l'utilisateur
            navigate('/');     // retour à l'accueil
        } catch (err) {
            // On affiche les erreurs renvoyées par le serveur
            const d = err.response?.data;
            setErrors(d?.errors ? d.errors.map((x) => x.message) : [d?.message || 'Erreur serveur']);
        }
    };

    return (
        <form className="form-card auth-form" onSubmit={handleSubmit}>
            <p className="eyebrow">REJOIGNEZ LA COMMUNAUTÉ</p>
            <h1>Créer un compte</h1>
            <p className="form-intro">Publiez vos articles et découvrez les idées partagées sur MiniBlog.</p>
            {errors.map((m, i) => <p className="notice notice-error" role="alert" key={i}>{m}</p>)}
            <label className="field-label" htmlFor="register-username">Nom d’utilisateur</label>
            <input id="register-username" name="username" autoComplete="username" placeholder="Votre nom" value={form.username} onChange={handleChange} required />
            <label className="field-label" htmlFor="register-email">Adresse e-mail</label>
            <input id="register-email" name="email" type="email" autoComplete="email" placeholder="vous@exemple.com" value={form.email} onChange={handleChange} required />
            <label className="field-label" htmlFor="register-password">Mot de passe</label>
            <input id="register-password" name="password" type="password" autoComplete="new-password" placeholder="6 caractères minimum" value={form.password} onChange={handleChange} required />
            <button type="submit">Créer mon compte</button>
        </form>
    );
}