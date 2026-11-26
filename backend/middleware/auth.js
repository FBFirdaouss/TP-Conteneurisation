import jwt from 'jsonwebtoken';

export default function auth(req, res, next) {
    // Le client envoie un en-tête : Authorization: Bearer <token>
    const header = req.headers.authorization || '';
    const [type, token] = header.split(' ');

    // Pas de token, ou format incorrect : on bloque
    if (type !== 'Bearer' || !token) {
        return res.status(401).json({ message: 'Token manquant' });
    }

    try {
        // Vérifie la signature et la date d'expiration du token
        const payload = jwt.verify(token, process.env.JWT_SECRET);
        req.userId = payload.id; // on garde l'id de l'utilisateur pour la suite
        next();                  // tout est bon : on passe à la route
    } catch {
        return res.status(401).json({ message: 'Token invalide ou expiré' });
    }
}