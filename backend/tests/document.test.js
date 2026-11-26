import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import PDFDocument from 'pdfkit';
import { Document, Packer, Paragraph } from 'docx';
import { extractDocumentText } from '../services/document.js';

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

test('extrait le texte des fichiers PDF et DOCX', async () => {
    const pdf = await createPdf('Texte PDF à importer');
    const docx = await createDocx('Texte Word à importer');

    assert.match(await extractDocumentText({ originalname: 'article.pdf', buffer: pdf }), /Texte PDF à importer/);
    assert.match(await extractDocumentText({ originalname: 'article.docx', buffer: docx }), /Texte Word à importer/);
});

test('refuse les formats non pris en charge et les fichiers invalides', async () => {
    await assert.rejects(
        extractDocumentText({ originalname: 'article.doc', buffer: Buffer.from('document') }),
        /Format non pris en charge/
    );
    await assert.rejects(
        extractDocumentText({ originalname: 'article.pdf', buffer: Buffer.from('pas un PDF') }),
        /PDF invalide/
    );
});