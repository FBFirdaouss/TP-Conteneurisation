import 'dotenv/config';            // charge le fichier .env (PORT, MONGO_URI, JWT_SECRET)
import express from 'express';
import mongoose from 'mongoose';
import authRoutes from './routes/auth.js';
import articleRoutes from './routes/articles.js';

const app = express();

app.use(express.json()); // permet de lire le JSON envoyé par le client

// Route pour  vérifier que l'API répond
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// Branchement des routes : chaque fichier reçoit un préfixe
app.use('/api/auth', authRoutes);          // /api/auth/register, /api/auth/login
app.use('/api/articles', articleRoutes);   // /api/articles, /api/articles/:id ...

// ----- Gestionnaire d'erreurs central (toujours placé en dernier) -----
app.use((err, req, res, next) => {
    // Identifiant MongoDB mal formé (ex: /api/articles/abc)
    if (err.name === 'CastError') {
        return res.status(400).json({ message: 'Identifiant invalide' });
    }
    // Données refusées par les règles du schéma Mongoose
    if (err.name === 'ValidationError') {
        return res.status(400).json({
            message: 'Données invalides',
            errors: Object.values(err.errors).map((e) => ({ field: e.path, message: e.message })),
        });
    }
    // Code 11000 = doublon sur un champ "unique" (email ou username)
    if (err.code === 11000) {
        return res.status(409).json({ message: "Email ou nom d'utilisateur déjà utilisé" });
    }
    // JSON mal formé envoyé par le client
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ message: 'JSON invalide' });
    }
    console.error(err);
    res.status(500).json({ message: 'Erreur interne du serveur' });
});

const PORT = process.env.PORT || 5000;

// On se connecte à MongoDB, et ON NE DÉMARRE le serveur qu'ensuite
mongoose
    .connect(process.env.MONGO_URI)
    .then(() => {
        console.log('MongoDB connecté');
        app.listen(PORT, () => console.log(`API sur http://localhost:${PORT}`));
    })
    .catch((err) => {
        console.error('Connexion MongoDB impossible :', err.message);
        process.exit(1);
    });