import express, { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import { body } from 'express-validator';
import { create } from 'xmlbuilder2';
import PDFDocument from 'pdfkit';
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx';
import Article, { CATEGORIES } from '../models/Article.js';
import User from '../models/User.js';
import auth from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import { extractDocumentText } from '../services/document.js';
import { validateArticleXml, parseArticleXml } from '../services/xml.js';

const router = Router();

// ---------- Règles de validation (création et modification) ----------
const articleRules = [
    body('title').trim().isLength({ min: 3, max: 120 }).withMessage('Titre : entre 3 et 120 caractères'),
    body('content').trim().notEmpty().withMessage('Le contenu est obligatoire'),
    body('category').optional().isIn(CATEGORIES).withMessage('Catégorie invalide'),
    body('tags').optional().isArray({ max: 5 }).withMessage('5 tags maximum'),
    body('tags.*').trim().toLowerCase().isLength({ min: 2, max: 20 }).withMessage('Chaque tag : entre 2 et 20 caractères'),
];

// ---------- Petits outils ----------
// Supprime les doublons d'une liste de tags
const uniqueTags = (tags = []) => [...new Set(tags)];

// Lit le corps de la requête comme du TEXTE brut quand c'est du XML (max 1 Mo)
const xmlBody = express.text({ type: ['application/xml', 'text/xml'], limit: '1mb' });
const documentUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
}).single('file');

// Échappe les caractères spéciaux d'une expression régulière (recherche)
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Nom de fichier sûr : sans accents, espaces ni caractères spéciaux
const safeName = (t) =>
    t.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9]+/g, '_')
        .replace(/^_|_$/g, '') || 'article';

// ---------- LISTE + RECHERCHE + FILTRES (public) ----------
router.get('/', async (req, res) => {
    const search = String(req.query.search ?? '').trim().slice(0, 100);
    const filter = {};

    if (search) {
        const regex = new RegExp(escapeRegex(search), 'i');
        const users = await User.find({ username: regex }).select('_id');
        filter.$or = [
            { title: regex },
            { content: regex },
            { author: { $in: users.map((u) => u._id) } },
        ];
    }

    // Filtre par catégorie : ?category=Technologie
    const category = String(req.query.category ?? '');
    if (CATEGORIES.includes(category)) {
        filter.category = category === 'Autre' ? { $in: ['Autre', null] } : category;
    }

    // Filtre par tag : ?tag=docker
    const tag = String(req.query.tag ?? '').trim().toLowerCase().slice(0, 20);
    if (tag) filter.tags = tag;

    const articles = await Article.find(filter)
        .populate('author', 'username')
        .sort({ createdAt: -1 });
    res.json(articles);
});

// ---------- IMPORT XML (connecté) ----------
// Doit rester AVANT les routes avec /:id
router.post('/import', auth, xmlBody, async (req, res) => {
    if (typeof req.body !== 'string' || !req.body.trim()) {
        return res.status(400).json({ message: 'Envoyez un XML (Content-Type: application/xml)' });
    }

    const { valid, errors } = await validateArticleXml(req.body);
    if (!valid) {
        return res.status(400).json({
            message: 'XML non conforme au XSD',
            errors: errors.map((m) => ({ field: 'xml', message: m })),
        });
    }

    // L'auteur vient du TOKEN, jamais du XML
    const { title, content, category, tags } = parseArticleXml(req.body);
    const article = await Article.create({ title, content, category, tags, author: req.userId });
    res.status(201).json(article);
});

// ---------- IMPORT PDF / WORD (connecté, 5 Mo maximum) ----------
router.post('/import-file', auth, (req, res, next) => {
    documentUpload(req, res, (err) => {
        if (!err) return next();
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
            return res.status(413).json({ message: 'Le fichier ne doit pas dépasser 5 Mo' });
        }
        return res.status(400).json({ message: 'Fichier invalide' });
    });
}, async (req, res) => {
    if (!req.file) return res.status(400).json({ message: 'Sélectionnez un fichier PDF ou Word (.docx)' });

    let content;
    try {
        content = await extractDocumentText(req.file);
    } catch (err) {
        return res.status(400).json({ message: err.message });
    }

    const filename = path.basename(req.file.originalname || '');
    const title = filename
        .replace(/\.[^.]+$/, '')
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .trim()
        .slice(0, 120);
    const article = await Article.create({
        title: title.length >= 3 ? title : 'Document importé',
        content,
        author: req.userId,
    });
    res.status(201).json(article);
});

// ---------- UN ARTICLE (public) ----------
router.get('/:id', async (req, res) => {
    const article = await Article.findById(req.params.id).populate('author', 'username');
    if (!article) return res.status(404).json({ message: 'Article introuvable' });
    res.json(article);
});

// ---------- EXPORT XML (public) ----------
router.get('/:id/xml', async (req, res) => {
    const a = await Article.findById(req.params.id).populate('author', 'username');
    if (!a) return res.status(404).json({ message: 'Article introuvable' });

    const root = create({ version: '1.0', encoding: 'UTF-8' })
        .ele('article', { id: a._id.toString() });

    root.ele('title').txt(a.title);
    root.ele('content').txt(a.content);
    root.ele('category').txt(a.category);

    const tagsEl = root.ele('tags');
    a.tags.forEach((t) => tagsEl.ele('tag').txt(t));

    root.ele('author').txt(a.author?.username ?? 'inconnu');
    root.ele('createdAt').txt(a.createdAt.toISOString());

    res.setHeader('Content-Disposition', `attachment; filename="${safeName(a.title)}.xml"`);
    res.type('application/xml').send(root.end({ prettyPrint: true }));
});

// ---------- EXPORT MULTI-FORMATS (public) ----------
router.get('/:id/export/:format', async (req, res) => {
    const a = await Article.findById(req.params.id).populate('author', 'username');
    if (!a) return res.status(404).json({ message: 'Article introuvable' });

    const author = a.author?.username ?? 'inconnu';
    const meta = `par ${author} le ${a.createdAt.toLocaleDateString('fr-FR')}`;
    const tagsLine = a.tags.length ? a.tags.map((t) => `#${t}`).join(' ') : 'aucun tag';
    const info = `Catégorie : ${a.category} | Tags : ${tagsLine}`;
    const file = safeName(a.title);

    switch (req.params.format) {
        case 'pdf': {
            res.setHeader('Content-Type', 'application/pdf');
            res.setHeader('Content-Disposition', `attachment; filename="${file}.pdf"`);
            const doc = new PDFDocument({ margin: 50 });
            doc.pipe(res);
            doc.fontSize(22).text(a.title);
            doc.moveDown(0.5);
            doc.fontSize(10).fillColor('gray').text(meta);
            doc.text(info);
            doc.moveDown();
            doc.fontSize(12).fillColor('black').text(a.content);
            doc.end();
            return;
        }

        case 'docx': {
            const doc = new Document({
                sections: [{
                    children: [
                        new Paragraph({ text: a.title, heading: HeadingLevel.TITLE }),
                        new Paragraph({ children: [new TextRun({ text: meta, italics: true, color: '666666' })] }),
                        new Paragraph({ children: [new TextRun({ text: info, italics: true, color: '666666' })] }),
                        ...a.content.split('\n').map((line) => new Paragraph(line)),
                    ],
                }],
            });
            const buffer = await Packer.toBuffer(doc);
            res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
            res.setHeader('Content-Disposition', `attachment; filename="${file}.docx"`);
            return res.send(buffer);
        }

        case 'txt':
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            res.setHeader('Content-Disposition', `attachment; filename="${file}.txt"`);
            return res.send(`${a.title}\n${meta}\n${info}\n\n${a.content}`);

        case 'md':
            res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
            res.setHeader('Content-Disposition', `attachment; filename="${file}.md"`);
            return res.send(`# ${a.title}\n\n*${meta}*\n\n**Catégorie :** ${a.category}  \n**Tags :** ${tagsLine}\n\n${a.content}`);

        case 'json':
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.setHeader('Content-Disposition', `attachment; filename="${file}.json"`);
            return res.send(JSON.stringify({
                id: a._id, title: a.title, content: a.content,
                category: a.category, tags: a.tags, author, createdAt: a.createdAt,
            }, null, 2));

        default:
            return res.status(400).json({ message: 'Format non supporté (pdf, docx, txt, md, json)' });
    }
});

// ---------- CRÉER (connecté) ----------
router.post('/', auth, articleRules, validate, async (req, res) => {
    const article = await Article.create({
        title: req.body.title,
        content: req.body.content,
        category: req.body.category,
        tags: uniqueTags(req.body.tags),
        author: req.userId, // vient du token, pas du client
    });
    res.status(201).json(article);
});

// ---------- MODIFIER (auteur seulement) ----------
router.put('/:id', auth, articleRules, validate, async (req, res) => {
    const article = await Article.findById(req.params.id);
    if (!article) return res.status(404).json({ message: 'Article introuvable' });

    if (article.author.toString() !== req.userId) {
        return res.status(403).json({ message: "Vous n'êtes pas l'auteur de cet article" });
    }

    article.title = req.body.title;
    article.content = req.body.content;
    article.category = req.body.category ?? article.category;
    article.tags = req.body.tags ? uniqueTags(req.body.tags) : article.tags;
    await article.save();
    res.json(article);
});

// ---------- SUPPRIMER (auteur seulement) ----------
router.delete('/:id', auth, async (req, res) => {
    const article = await Article.findById(req.params.id);
    if (!article) return res.status(404).json({ message: 'Article introuvable' });

    if (article.author.toString() !== req.userId) {
        return res.status(403).json({ message: 'Interdit' });
    }

    await article.deleteOne();
    res.json({ message: 'Article supprimé' });
});

export default router;