import { once } from 'node:events';
import PDFDocument from 'pdfkit';
import { Document, Packer, Paragraph } from 'docx';

// Adresse de l'API (modifiable avec la variable BASE)
const BASE = process.env.BASE || 'http://localhost:5000/api';

let ok = 0;
let ko = 0;

// Affiche ✅ ou ❌ pour chaque vérification
function check(name, condition) {
    console.log(`${condition ? '✅' : '❌'} ${name}`);
    condition ? ok++ : ko++;
}

// Petite fonction pour appeler l'API
// Petite fonction pour appeler l'API (avec un délai maximum de 10 s)
async function call(method, path, { token, body, type = 'application/json' } = {}) {
    try {
        const res = await fetch(BASE + path, {
            method,
            headers: {
                ...(type !== 'multipart/form-data' && { 'Content-Type': type }),
                ...(token && { Authorization: `Bearer ${token}` }),
            },
            body: body === undefined ? undefined : type === 'application/json' ? JSON.stringify(body) : body,
            signal: AbortSignal.timeout(10000), // abandonne après 10 secondes
        });
        const text = await res.text();
        let data;
        try { data = JSON.parse(text); } catch { data = text; } // JSON ou texte (XML)
        return { status: res.status, data, headers: res.headers };
    } catch (err) {
        console.log(`⏱️  Pas de réponse pour ${method} ${path} (${err.name})`);
        process.exit(1);
    }
}

async function createPdf(text) {
    const pdf = new PDFDocument();
    const chunks = [];
    pdf.on('data', (chunk) => chunks.push(chunk));
    const finished = once(pdf, 'end');
    pdf.text(text);
    pdf.end();
    await finished;
    return Buffer.concat(chunks);
}

async function createDocx(text) {
    const document = new Document({
        sections: [{ children: [new Paragraph(text)] }],
    });
    return Packer.toBuffer(document);
}

const id = Date.now(); // pour avoir des noms uniques à chaque exécution
const alice = { username: `alice${id}`, email: `alice${id}@t.com`, password: '123456' };
const bob = { username: `bob${id}`, email: `bob${id}@t.com`, password: '123456' };

// --- Authentification ---
let r = await call('POST', '/auth/register', { body: alice });
check('Inscription valide -> 201', r.status === 201);
const tokenA = r.data.token;

r = await call('POST', '/auth/register', { body: alice });
check('Inscription en double -> 409', r.status === 409);

r = await call('POST', '/auth/register', { body: { username: 'x', email: 'pas-un-email', password: '1' } });
check('Inscription invalide -> 400', r.status === 400);

r = await call('POST', '/auth/login', { body: { email: alice.email, password: 'mauvais' } });
check('Mauvais mot de passe -> 401', r.status === 401);

r = await call('POST', '/auth/login', { body: { email: alice.email, password: alice.password } });
check('Connexion valide -> 200 + token', r.status === 200 && !!r.data.token);

r = await call('POST', '/auth/register', { body: bob });
const tokenB = r.data.token;

// --- Articles ---
r = await call('POST', '/articles', { body: { title: 'Hello', content: 'Texte' } });
check('Créer sans token -> 401', r.status === 401);

r = await call('POST', '/articles', { token: tokenA, body: { title: 'Hello', content: 'Texte' } });
check('Créer avec token -> 201', r.status === 201);
const articleId = r.data._id;

r = await call('POST', '/articles', { token: tokenA, body: { title: 'ab', content: 'x' } });
check('Titre trop court -> 400', r.status === 400);

r = await call('GET', '/articles');
check('Lister (public) -> 200', r.status === 200 && Array.isArray(r.data));

r = await call('PUT', `/articles/${articleId}`, { token: tokenB, body: { title: 'Piraté', content: 'x' } });
check("Modifier l'article d'un autre -> 403", r.status === 403);

r = await call('PUT', `/articles/${articleId}`, { token: tokenA, body: { title: 'Titre modifié', content: 'Nouveau' } });
check('Modifier son article -> 200', r.status === 200);

// --- XML : export puis ré-import (aller-retour) ---
r = await call('GET', `/articles/${articleId}/xml`);
check('Export XML -> 200', r.status === 200 && String(r.data).includes('<title>'));
const xmlExporte = r.data;

r = await call('POST', '/articles/import', { token: tokenA, body: xmlExporte, type: 'application/xml' });
check('Import du XML exporté (conforme au XSD) -> 201', r.status === 201);

r = await call('POST', '/articles/import', {
    token: tokenA,
    body: '<article id="1"><title>ab</title></article>',
    type: 'application/xml',
});
check('Import XML non conforme -> 400', r.status === 400);

// --- Import PDF / Word ---
r = await call('POST', '/articles/import-file', { body: new FormData(), type: 'multipart/form-data' });
check('Import de document sans connexion -> 401', r.status === 401);

const pdfForm = new FormData();
pdfForm.append('file', new Blob([new Uint8Array(await createPdf('Contenu PDF importe'))], { type: 'application/pdf' }), `import-pdf-${id}.pdf`);
r = await call('POST', '/articles/import-file', { token: tokenA, body: pdfForm, type: 'multipart/form-data' });
check('Import PDF -> article créé avec son texte', r.status === 201 && r.data.title === `import-pdf-${id}` && r.data.content.includes('Contenu PDF importe'));

const wordForm = new FormData();
wordForm.append('file', new Blob([new Uint8Array(await createDocx('Contenu Word importe'))], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }), `import-word-${id}.docx`);
r = await call('POST', '/articles/import-file', { token: tokenA, body: wordForm, type: 'multipart/form-data' });
check('Import Word DOCX -> article créé avec son texte', r.status === 201 && r.data.title === `import-word-${id}` && r.data.content.includes('Contenu Word importe'));

// --- Recherche ---
const search = async (q) => {
    const res = await call('GET', `/articles?search=${encodeURIComponent(q)}`);
    return res;
};

r = await search('Titre modifié');
check('Recherche par titre', r.status === 200 && r.data.some((a) => a._id === articleId));

r = await search('NOUVEAU');
check('Recherche par contenu (sans tenir compte des majuscules)', r.status === 200 && r.data.some((a) => a._id === articleId));

r = await search(alice.username);
check('Recherche par auteur', r.status === 200 && r.data.some((a) => a._id === articleId));

r = await search(`introuvable${id}`);
check('Recherche sans résultat -> liste vide', r.status === 200 && r.data.length === 0);

r = await search('((([*');
check('Caractères spéciaux sans erreur -> 200', r.status === 200);

// --- Catégories et tags ---
r = await call('POST', '/articles', {
    token: tokenA,
    body: { title: 'Article tagué', content: 'Contenu', category: 'Technologie', tags: ['Docker', 'XML'] },
});
check('Créer avec catégorie et tags -> 201', r.status === 201 && r.data.category === 'Technologie' && r.data.tags.join() === 'docker,xml');
const taggedId = r.data._id;

r = await call('POST', '/articles', { token: tokenA, body: { title: 'Titre ok', content: 'x', category: 'Inconnue' } });
check('Catégorie invalide -> 400', r.status === 400);

r = await call('POST', '/articles', {
    token: tokenA,
    body: { title: 'Trop de tags', content: 'x', tags: ['aa', 'bb', 'cc', 'dd', 'ee', 'ff'] },
});
check('Plus de 5 tags -> 400', r.status === 400);

r = await call('GET', '/articles?category=Technologie');
check('Filtre par catégorie', r.status === 200 && r.data.some((a) => a._id === taggedId) && r.data.every((a) => a.category === 'Technologie'));

r = await call('GET', '/articles?tag=docker');
check('Filtre par tag', r.status === 200 && r.data.some((a) => a._id === taggedId));

r = await call('GET', `/articles/${taggedId}/xml`);
check('Export XML avec téléchargement, catégorie et tags', r.status === 200 && r.data.includes('<category>Technologie</category>') && r.data.includes('<tag>docker</tag>') && r.headers.get('content-disposition')?.includes('attachment'));
const xmlTagged = r.data;

r = await call('POST', '/articles/import', { token: tokenA, body: xmlTagged, type: 'application/xml' });
check('Import XML avec catégorie et tags -> 201', r.status === 201 && r.data.category === 'Technologie' && r.data.tags.includes('docker'));

r = await call('POST', '/articles/import', {
    token: tokenA,
    body: '<article id="1"><title>Titre valide</title><content>x</content><category>Inconnue</category><author>a</author><createdAt>2026-11-25T10:00:00.000Z</createdAt></article>',
    type: 'application/xml',
});
check('Import XML avec catégorie hors liste -> 400', r.status === 400);

// --- Exports multi-formats ---
const formats = [
    ['pdf', 'application/pdf'],
    ['docx', 'wordprocessingml'],
    ['txt', 'text/plain'],
    ['md', 'text/markdown'],
    ['json', 'application/json'],
];
for (const [fmt, type] of formats) {
    const res = await fetch(`${BASE}/articles/${articleId}/export/${fmt}`);
    const buf = Buffer.from(await res.arrayBuffer());
    const typeOk = (res.headers.get('content-type') || '').includes(type);
    const downloadOk = (res.headers.get('content-disposition') || '').includes('attachment');
    check(`Export ${fmt} -> 200, bon type, téléchargement`, res.status === 200 && typeOk && downloadOk && buf.length > 0);
    if (fmt === 'pdf') check('Le PDF commence par %PDF', buf.subarray(0, 4).toString() === '%PDF');
    if (fmt === 'docx') check('Le Word est une archive valide (PK)', buf.subarray(0, 2).toString() === 'PK');
}

r = await call('GET', `/articles/${articleId}/export/exe`);
check('Format non supporté -> 400', r.status === 400);

r = await call('GET', '/articles/000000000000000000000000/export/pdf');
check("Export d'un article inexistant -> 404", r.status === 404);
// --- Suppression ---
r = await call('DELETE', `/articles/${articleId}`, { token: tokenB });
check("Supprimer l'article d'un autre -> 403", r.status === 403);

r = await call('DELETE', `/articles/${articleId}`, { token: tokenA });
check('Supprimer son article -> 200', r.status === 200);

console.log(`\nRésultat : ${ok} réussis, ${ko} échoués`);
process.exit(ko ? 1 : 0);