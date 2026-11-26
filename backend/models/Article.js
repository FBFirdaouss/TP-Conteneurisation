import mongoose from 'mongoose';

// Liste des catégories autorisées (la même que dans le XSD)
export const CATEGORIES = ['Technologie', 'Études', 'Vie quotidienne', 'Actualités', 'Autre'];

const articleSchema = new mongoose.Schema(
    {
        title: { type: String, required: true, trim: true, minlength: 3, maxlength: 120 },
        content: { type: String, required: true },
        category: { type: String, enum: CATEGORIES, default: 'Autre' },
        tags: {
            // Tableau de textes : chaque tag est nettoyé, en minuscules, de 2 à 20 caractères
            type: [{ type: String, trim: true, lowercase: true, minlength: 2, maxlength: 20 }],
            default: [],
            validate: { validator: (arr) => arr.length <= 5, message: '5 tags maximum' },
        },
        author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    },
    { timestamps: true }
);

export default mongoose.model('Article', articleSchema);