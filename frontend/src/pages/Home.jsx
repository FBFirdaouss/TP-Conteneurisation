import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { CATEGORIES } from '../categories.js';

export default function Home() {
    const [articles, setArticles] = useState([]);
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState(''); // '' = toutes
    const [tag, setTag] = useState('');           // '' = aucun filtre
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const { user } = useAuth();

    // Recharge les articles après un court délai de saisie et ignore les réponses devenues obsolètes.
    useEffect(() => {
        let cancelled = false;
        const timer = setTimeout(() => {
            api.get('/articles', { params: { search, category, tag } })
                .then((res) => {
                    if (!cancelled) {
                        setArticles(res.data);
                        setError('');
                    }
                })
                .catch(() => {
                    if (!cancelled) setError('Impossible de charger les articles. Vérifiez votre connexion et réessayez.');
                })
                .finally(() => {
                    if (!cancelled) setLoading(false);
                });
        }, 300);
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [search, category, tag]);

    const hasFilter = Boolean(search.trim() || category || tag);

    const reset = () => {
        setLoading(true);
        setError('');
        setSearch('');
        setCategory('');
        setTag('');
    };

    return (
        <div className="home-page">
            <section className="home-hero">
                <p className="eyebrow">DES IDÉES À PARTAGER</p>
                <h1>Un espace simple pour vos histoires.</h1>
                <p className="hero-copy">Lisez, publiez et partagez vos articles dans un espace clair et accueillant.</p>
                <div className="hero-actions">
                    {user ? (
                        <>
                            <Link to="/new" className="btn">Écrire un article</Link>
                            <Link to="/import" className="btn btn-outline">Importer un document</Link>
                        </>
                    ) : (
                        <>
                            <Link to="/register" className="btn">Rejoindre MiniBlog</Link>
                            <Link to="/login" className="btn btn-outline">Se connecter</Link>
                        </>
                    )}
                </div>
            </section>

            <section className="feed-section" aria-labelledby="feed-title">
                <div className="section-heading">
                    <div>
                        <p className="eyebrow">À DÉCOUVRIR</p>
                        <h2 id="feed-title">Les derniers articles</h2>
                    </div>
                    <span className="meta">{articles.length} article{articles.length === 1 ? '' : 's'}</span>
                </div>

                <div className="search-row">
                    <label className="search-field">
                        <span aria-hidden="true">⌕</span>
                        <input
                            type="search"
                            className="search"
                            aria-label="Rechercher un article"
                            placeholder="Rechercher par titre, contenu ou auteur…"
                            value={search}
                            onChange={(e) => {
                                setLoading(true);
                                setError('');
                                setSearch(e.target.value);
                            }}
                        />
                    </label>
                    <div className="filters">
                        <select aria-label="Filtrer par catégorie" value={category} onChange={(e) => {
                            setLoading(true);
                            setError('');
                            setCategory(e.target.value);
                        }}>
                            <option value="">Toutes les catégories</option>
                            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                        {tag && (
                            <button type="button" className="chip" onClick={() => {
                                setLoading(true);
                                setError('');
                                setTag('');
                            }}>#{tag} ×</button>
                        )}
                        {hasFilter && (
                            <button type="button" className="btn btn-outline" onClick={reset}>Effacer les filtres</button>
                        )}
                    </div>
                </div>

                {error && <p className="notice notice-error" role="alert">{error}</p>}
                {loading && <p className="empty">Chargement des articles…</p>}
                {!loading && !error && articles.length === 0 && (
                    <div className="empty-state">
                        <span className="empty-icon" aria-hidden="true">✎</span>
                        <h3>{hasFilter ? 'Aucun résultat trouvé' : 'Votre prochaine lecture commence ici'}</h3>
                        <p>{hasFilter ? 'Essayez de modifier votre recherche ou vos filtres.' : 'Il n’y a pas encore d’article. Revenez bientôt ou publiez le premier.'}</p>
                        {user && !hasFilter && <Link to="/new" className="btn">Publier le premier article</Link>}
                    </div>
                )}

                <div className="article-grid">
                    {articles.map((a) => {
                        const excerpt = a.content.replace(/\s+/g, ' ').trim();
                        return (
                            <article key={a._id} className="card article-card">
                                <span className="badge">{a.category || 'Autre'}</span>
                                <h3><Link to={`/articles/${a._id}`}>{a.title}</Link></h3>
                                <p className="meta article-byline">
                                    Par {a.author?.username || 'inconnu'} · {new Date(a.createdAt).toLocaleDateString('fr-FR')}
                                </p>
                                <p className="article-excerpt">{excerpt.length > 190 ? `${excerpt.slice(0, 190)}…` : excerpt}</p>
                                {a.tags?.length > 0 && (
                                    <div className="tags">
                                        {a.tags.map((t) => (
                                            <button key={t} type="button" className="chip" onClick={() => {
                                                setLoading(true);
                                                setError('');
                                                setTag(t);
                                            }}>#{t}</button>
                                        ))}
                                    </div>
                                )}
                                <Link className="read-more" to={`/articles/${a._id}`}>Lire l’article <span aria-hidden="true">→</span></Link>
                            </article>
                        );
                    })}
                </div>
            </section>
        </div>
    );
}