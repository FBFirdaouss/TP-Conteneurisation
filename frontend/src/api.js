import axios from 'axios';

// Toutes les requêtes commenceront par /api
const api = axios.create({ baseURL: '/api' });

// AVANT chaque requête : on ajoute le token s'il existe
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

// APRÈS chaque réponse : si le serveur répond 401 (token expiré ou invalide),
// on déconnecte proprement l'utilisateur.
api.interceptors.response.use(
    (res) => res,
    (err) => {
        // Un mauvais mot de passe renvoie aussi 401 : on l'exclut
        const isAuthRoute = err.config?.url?.includes('/auth/');
        if (err.response?.status === 401 && localStorage.getItem('token') && !isAuthRoute) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = '/login'; // recharge la page : l'état React est remis à zéro
        }
        return Promise.reject(err);
    }
);

export default api;