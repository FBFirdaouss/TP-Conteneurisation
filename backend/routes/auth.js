import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { body } from 'express-validator';
import User from '../models/User.js';
import validate from '../middleware/validate.js';

const router = Router();

// Crée un token valable 1 heure, contenant l'id de l'utilisateur
const createToken = (user) =>
    jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '1h' });

// Ce qu'on renvoie au client (jamais le mot de passe)
const publicUser = (u) => ({ id: u._id, username: u.username, email: u.email });

// ---------- INSCRIPTION ----------
router.post(
    '/register',
    [
        body('username').trim().isLength({ min: 3 }).withMessage("Nom d'utilisateur : 3 caractères minimum"),
        body('email').isEmail().withMessage('Email invalide'),
        body('password').isLength({ min: 6 }).withMessage('Mot de passe : 6 caractères minimum'),
    ],
    validate,
    async (req, res) => {
        const { username, email, password } = req.body;

        // Un utilisateur avec ce même email OU ce même nom existe déjà ?
        const exists = await User.findOne({ $or: [{ email }, { username }] });
        if (exists) {
            return res.status(409).json({ message: "Email ou nom d'utilisateur déjà utilisé" });
        }

        // Création (le mot de passe est hashé automatiquement par le hook du modèle)
        const user = await User.create({ username, email, password });
        res.status(201).json({ token: createToken(user), user: publicUser(user) });
    }
);

// ---------- CONNEXION ----------
router.post(
    '/login',
    [body('email').isEmail(), body('password').notEmpty()],
    validate,
    async (req, res) => {
        const { email, password } = req.body;

        const user = await User.findOne({ email });
        if (!user || !(await user.comparePassword(password))) {
            // Même message dans les deux cas : on ne révèle pas si l'email existe
            return res.status(401).json({ message: 'Email ou mot de passe incorrect' });
        }

        res.json({ token: createToken(user), user: publicUser(user) });
    }
);

export default router;