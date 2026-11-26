import { readFileSync } from 'node:fs';
import { validateXML } from 'xmllint-wasm';
import { convert } from 'xmlbuilder2';

// On lit le XSD une seule fois, au démarrage du serveur.
// import.meta.url = l'adresse de CE fichier ; on en déduit celle du XSD.
const xsd = readFileSync(new URL('../schemas/blog.xsd', import.meta.url), 'utf-8');

// Vérifie qu'un texte XML respecte le XSD.
// Retourne { valid: true/false, errors: [messages] }
export async function validateArticleXml(xmlString) {
    try {
        const result = await validateXML({
            xml: [{ fileName: 'article.xml', contents: xmlString }],
            schema: [{ fileName: 'blog.xsd', contents: xsd }],
        });
        return {
            valid: result.valid,
            errors: (result.errors || []).map((e) => e.rawMessage || e.message || String(e)),
        };
    } catch (err) {
        // XML mal formé (balise non fermée, etc.)
        return { valid: false, errors: [err.message] };
    }
}

// Transforme le XML (déjà validé) en objet JavaScript : { title, content }
// Transforme le XML (déjà validé) en objet JavaScript
export function parseArticleXml(xmlString) {
    const obj = convert({ skipWhitespaceOnlyText: true }, xmlString, { format: 'object' });
    const a = obj.article;

    // <tags> peut être absent, vide, contenir un seul <tag> ou plusieurs.
    // Dans les trois cas on obtient un tableau de textes.
    const rawTags = a.tags && typeof a.tags === 'object' ? a.tags.tag : undefined;
    const tags = rawTags === undefined ? [] : [].concat(rawTags).map((t) => String(t).trim().toLowerCase());

    return {
        title: String(a.title).trim(),
        content: String(a.content),
        category: a.category ? String(a.category) : 'Autre',
        tags: [...new Set(tags)], // supprime les doublons
    };
}