import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api.js';

export default function ImportXml() {
    const [xml, setXml] = useState('');       // contenu XML (fichier ou texte collé)
    const [file, setFile] = useState(null);
    const [errors, setErrors] = useState([]); // erreurs à afficher
    const [importing, setImporting] = useState(false);
    const navigate = useNavigate();

    // Les fichiers XML sont lus comme du texte; PDF et DOCX sont envoyés au serveur.
    const handleFile = async (e) => {
        const selectedFile = e.target.files[0];
        setFile(selectedFile || null);
        setErrors([]);
        if (selectedFile?.name.toLowerCase().endsWith('.xml')) {
            setXml(await selectedFile.text());
        } else {
            setXml('');
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrors([]);

        if (file && !file.name.toLowerCase().endsWith('.xml')) {
            const formData = new FormData();
            formData.append('file', file);
            setImporting(true);
            try {
                const { data } = await api.post('/articles/import-file', formData);
                navigate(`/articles/${data._id}`);
            } catch (err) {
                setErrors([err.response?.data?.message || 'Erreur serveur']);
                setImporting(false);
            }
            return;
        }

        // Validation côté client : le texte doit au moins ressembler à du XML
        if (!xml.trim().startsWith('<')) {
            return setErrors(['Le contenu doit être un document XML']);
        }

        setImporting(true);
        try {
            // On envoie le texte brut, en précisant que c'est du XML
            const { data } = await api.post('/articles/import', xml, {
                headers: { 'Content-Type': 'application/xml' },
            });
            navigate(`/articles/${data._id}`); // on affiche l'article importé
        } catch (err) {
            const d = err.response?.data;
            setErrors(d?.errors ? d.errors.map((x) => x.message) : [d?.message || 'Erreur serveur']);
            setImporting(false);
        }
    };

    return (
        <form className="form-card import-form" onSubmit={handleSubmit}>
            <p className="eyebrow">AJOUTER À MINIBLOG</p>
            <h1>Importer un article</h1>
            <p className="form-intro">Transformez un document en article lisible et partageable. L’import crée un article et l’ouvre automatiquement après traitement.</p>
            <div className="format-list" aria-label="Formats acceptés">
                <span>PDF</span><span>Word · DOCX</span><span>XML</span>
            </div>
            <label className="field-label" htmlFor="article-file">Choisir un fichier</label>
            <input
                id="article-file"
                type="file"
                accept=".xml,application/xml,text/xml,.pdf,application/pdf,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={handleFile}
                aria-describedby="file-help"
            />
            <p className="field-help" id="file-help">PDF et DOCX : texte sélectionnable requis, taille maximale 5 Mo. Les fichiers .doc ne sont pas pris en charge.</p>
            {file && <p className="selected-file">Fichier sélectionné : <strong>{file.name}</strong></p>}
            <div className="input-divider"><span>ou coller le contenu XML</span></div>
            <textarea rows="9" aria-label="Contenu XML" placeholder="Collez votre article au format XML…" value={xml} onChange={(e) => { setXml(e.target.value); setFile(null); }} />
            {errors.map((m, i) => <p className="notice notice-error" role="alert" key={i}>{m}</p>)}
            <div className="form-footer">
                <span className="meta">Le XML est contrôlé avant import.</span>
                <button type="submit" disabled={importing || (!file && !xml.trim())}>{importing ? 'Import en cours…' : 'Importer et publier'}</button>
            </div>
        </form>
    );
}