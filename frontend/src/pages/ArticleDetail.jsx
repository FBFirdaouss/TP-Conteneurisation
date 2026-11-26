import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../api.js';
import { useAuth } from '../AuthContext.jsx';

const exportFormats = [
    { format: 'pdf', label: 'Télécharger en PDF' },
    { format: 'docx', label: 'Télécharger en Word' },
    { format: 'txt', label: 'Télécharger en TXT' },
    { format: 'md', label: 'Télécharger en Markdown' },
    { format: 'json', label: 'Télécharger en JSON' },
];

export default function ArticleDetail() {
    const { id } = useParams();
    const { user } = useAuth();
    const navigate = useNavigate();
    const [article, setArticle] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [deleting, setDeleting] = useState(false);

    useEffect(() => {
        let cancelled = false;

        api.get(`/articles/${id}`)
            .then(({ data }) => {
                if (!cancelled) setArticle(data);
            })
            .catch((err) => {
                if (!cancelled) setError(err.response?.data?.message || 'Impossible de charger cet article.');
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [id]);

    // Ce contrôle masque les actions dans l'interface; l'API revérifie aussi la propriété de l'article.
    const isAuthor = article?.author?._id && user?.id
        && String(article.author._id) === String(user.id);

    const handleDelete = async () => {
        if (!window.confirm('Supprimer cet article ?')) return;

        setDeleting(true);
        setError('');
        try {
            await api.delete(`/articles/${id}`);
            navigate('/', { replace: true });
        } catch (err) {
            setError(err.response?.data?.message || 'Impossible de supprimer cet article.');
            setDeleting(false);
        }
    };

    if (loading) return <p className="empty">Chargement de l’article…</p>;
    if (error && !article) {
        return (
            <div>
                <p className="empty">{error}</p>
                <Link to="/">Retour aux articles</Link>
            </div>
        );
    }
    if (!article) return null;

    const paragraphs = article.content.split(/\n\s*\n/).map((paragraph) => paragraph.trim()).filter(Boolean);

    return (
        <article className="card article-view">
            {error && <p className="notice notice-error" role="alert">{error}</p>}
            <p className="eyebrow">{article.category || 'Article'}</p>
            <h1>{article.title}</h1>
            <p className="meta article-byline">
                Par {article.author?.username || 'inconnu'} ·{' '}
                {new Date(article.createdAt).toLocaleDateString('fr-FR')}
            </p>

            <div className="tags">
                <span className="badge">{article.category || 'Autre'}</span>
                {article.tags?.map((tag) => (
                    <span key={tag} className="chip">#{tag}</span>
                ))}
            </div>

            <div className="article-content">
                {paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
            </div>

            <div className="actions">
                <Link to="/" className="btn btn-outline">Retour aux articles</Link>
                {isAuthor && (
                    <>
                        <Link to={`/edit/${id}`} className="btn">Modifier</Link>
                        <button type="button" className="btn-danger" onClick={handleDelete} disabled={deleting}>
                            {deleting ? 'Suppression…' : 'Supprimer'}
                        </button>
                    </>
                )}
            </div>

            <div className="exports">
                <div className="export-heading">
                    <h2>Télécharger cet article</h2>
                    <p className="meta">Choisissez le format qui vous convient.</p>
                </div>
                <div className="export-links">
                    {exportFormats.map(({ format, label }) => (
                    <a key={format} className="export-link" href={`/api/articles/${id}/export/${format}`}>
                        <span aria-hidden="true">↓</span> {label}
                    </a>
                    ))}
                    <a className="export-link" href={`/api/articles/${id}/xml`}><span aria-hidden="true">↓</span> Télécharger en XML</a>
                </div>
            </div>
        </article>
    );
}