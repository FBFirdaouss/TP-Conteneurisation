import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../api.js';
import { CATEGORIES } from '../categories.js';

export default function ArticleForm() {
    const { id } = useParams();
    // tagsText = les tags tapés sous forme de texte : "docker, node, xml"
    const [form, setForm] = useState({ title: '', content: '', category: 'Autre', tagsText: '' });
    const [errors, setErrors] = useState([]);
    const [saving, setSaving] = useState(false);
    const navigate = useNavigate();

    // En mode édition, on charge l'article existant
    useEffect(() => {
        if (id) {
            api.get(`/articles/${id}`).then((res) =>
                setForm({
                    title: res.data.title,
                    content: res.data.content,
                    category: res.data.category || 'Autre',
                    tagsText: (res.data.tags || []).join(', '),
                })
            );
        }
    }, [id]);

    const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

    const handleSubmit = async (e) => {
        e.preventDefault();

        // "Docker, node ,, XML" -> ['docker', 'node', 'xml'] (sans vides ni doublons)
        const tags = [...new Set(
            form.tagsText.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean)
        )];

        // Validation côté client
        const errs = [];
        if (form.title.trim().length < 3 || form.title.trim().length > 120) errs.push('Titre : entre 3 et 120 caractères');
        if (!form.content.trim()) errs.push('Le contenu est obligatoire');
        if (tags.length > 5) errs.push('5 tags maximum');
        if (tags.some((t) => t.length < 2 || t.length > 20)) errs.push('Chaque tag : entre 2 et 20 caractères');
        if (errs.length) return setErrors(errs);

        const payload = { title: form.title, content: form.content, category: form.category, tags };

        setSaving(true);
        setErrors([]);
        try {
            if (id) await api.put(`/articles/${id}`, payload);
            else await api.post('/articles', payload);
            navigate('/');
        } catch (err) {
            const d = err.response?.data;
            setErrors(d?.errors ? d.errors.map((x) => x.message) : [d?.message || 'Erreur serveur']);
            setSaving(false);
        }
    };

    return (
        <form className="form-card article-editor" onSubmit={handleSubmit}>
            <p className="eyebrow">VOTRE ESPACE D’ÉCRITURE</p>
            <h1>{id ? "Modifier l'article" : 'Rédiger un article'}</h1>
            <p className="form-intro">Donnez un titre à votre idée, choisissez une catégorie et partagez-la avec la communauté.</p>
            {errors.map((m, i) => <p className="notice notice-error" role="alert" key={i}>{m}</p>)}

            <label className="field-label" htmlFor="article-title">Titre de l’article</label>
            <input id="article-title" name="title" maxLength="120" placeholder="Ex. Une idée qui mérite d’être partagée" value={form.title} onChange={handleChange} required />

            <div className="form-columns">
                <div className="form-field">
                    <label className="field-label" htmlFor="article-category">Catégorie</label>
                    <select id="article-category" name="category" value={form.category} onChange={handleChange}>
                        {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                </div>
                <div className="form-field">
                    <label className="field-label" htmlFor="article-tags">Tags <span className="muted">(facultatif, 5 maximum)</span></label>
                    <input
                        id="article-tags"
                        name="tagsText"
                        placeholder="lecture, idées, culture"
                        value={form.tagsText}
                        onChange={handleChange}
                    />
                </div>
            </div>

            <label className="field-label" htmlFor="article-content">Votre article</label>
            <textarea id="article-content" name="content" rows="16" placeholder="Commencez à écrire ici…" value={form.content} onChange={handleChange} required />
            <div className="form-footer">
                <span className="meta">Votre article sera publié sur MiniBlog.</span>
                <button type="submit" disabled={saving}>{saving ? 'Publication…' : id ? 'Enregistrer les modifications' : 'Publier l’article'}</button>
            </div>
        </form>
    );
}