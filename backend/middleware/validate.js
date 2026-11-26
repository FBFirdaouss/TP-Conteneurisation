import { validationResult } from 'express-validator';

export default function validate(req, res, next) {
    // Récupère les erreurs trouvées par les règles déclarées dans les routes
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        return res.status(400).json({
            errors: errors.array().map((e) => ({ field: e.path, message: e.msg })),
        });
    }
    next(); // aucune erreur : on continue
}