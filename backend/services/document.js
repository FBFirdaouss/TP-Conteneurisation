import path from 'node:path';
import { createRequire } from 'node:module';
import mammoth from 'mammoth';

const require = createRequire(import.meta.url);
const pdfParse = require('pdf-parse');

const MAX_CONTENT_LENGTH = 100_000;

// Extrait uniquement le texte lisible du fichier; l'import ne conserve pas sa mise en page.
export async function extractDocumentText(file) {
    if (!file?.buffer?.length) throw new Error('Le fichier est vide');

    const extension = path.extname(file.originalname || '').toLowerCase();
    let text;

    if (extension === '.pdf') {
        if (file.buffer.subarray(0, 5).toString() !== '%PDF-') {
            throw new Error('PDF invalide');
        }

        try {
            ({ text } = await pdfParse(file.buffer));
        } catch {
            throw new Error('Impossible de lire ce PDF');
        }
    } else if (extension === '.docx') {
        if (file.buffer.subarray(0, 4).toString() !== 'PK\u0003\u0004') {
            throw new Error('Document Word invalide');
        }

        try {
            ({ value: text } = await mammoth.extractRawText({ buffer: file.buffer }));
        } catch {
            throw new Error('Impossible de lire ce document Word');
        }
    } else {
        throw new Error('Format non pris en charge. Utilisez un fichier PDF ou Word (.docx)');
    }

    // Uniformise les fins de ligne et refuse les documents sans texte sélectionnable.
    text = text.replace(/\r\n?/g, '\n').trim();
    if (!text) throw new Error('Aucun texte lisible dans ce document');
    if (text.length > MAX_CONTENT_LENGTH) {
        throw new Error('Le texte extrait dépasse la limite de 100 000 caractères');
    }

    return text;
}