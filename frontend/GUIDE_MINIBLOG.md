# MiniBlog — architecture et guide de prise en main

Ce document présente l’organisation de MiniBlog, le rôle de ses principaux fichiers et les étapes pour démarrer puis tester l’application, comme développeur ou comme utilisateur.

## 1. Vue d’ensemble

MiniBlog est une application de publication d’articles. L’interface est construite avec React et Vite, l’API avec Node.js et Express, et les comptes et articles sont stockés dans MongoDB.

```text
Navigateur (React)
      │ requêtes HTTP /api
      ▼
Vite (proxy de développement)
      │ redirige vers le port 5000
      ▼
API Express ─────── MongoDB
```

Une action dans l’interface (par exemple publier un article) est envoyée par `frontend/src/api.js` à l’API. Une route du backend vérifie les données et les droits, puis lit ou modifie les documents MongoDB. La réponse revient à l’interface, qui met à jour la page.

## 2. Architecture et fichiers importants

### Interface — `frontend/`

- `src/main.jsx` démarre React et installe le routeur ainsi que le contexte d’authentification autour de l’application.
- `src/App.jsx` associe les adresses de navigation aux pages et protège les pages réservées aux utilisateurs connectés.
- `src/AuthContext.jsx` conserve l’utilisateur connecté dans l’état React et la session dans le navigateur.
- `src/api.js` centralise les appels HTTP et ajoute le jeton d’authentification aux requêtes.
- `src/pages/Home.jsx` affiche les articles publics, la recherche et les filtres.
- `src/pages/Login.jsx` et `src/pages/Register.jsx` gèrent la connexion et la création de compte.
- `src/pages/ArticleForm.jsx` sert à créer ou modifier un article.
- `src/pages/ArticleDetail.jsx` affiche un article et ses actions (modification, suppression et téléchargements).
- `src/pages/ImportXml.jsx` gère l’import XML, PDF et DOCX.
- `src/components/ProtectedRoute.jsx` redirige vers la connexion si une page protégée est demandée sans session.
- `src/categories.js` contient les catégories proposées; `src/index.css` contient les styles.
- `vite.config.js` redirige les requêtes locales commençant par `/api` vers l’API sur le port 5000.

### Serveur — `backend/`

- `server.js` configure Express, relie MongoDB et monte les routes de l’API sous `/api`.
- `routes/auth.js` fournit l’inscription et la connexion.
- `routes/articles.js` fournit la consultation, la recherche, la gestion des articles, les imports et les exports.
- `middleware/auth.js` vérifie le jeton JWT des routes nécessitant une connexion; `middleware/validate.js` renvoie les erreurs de validation.
- `models/User.js` et `models/Article.js` décrivent les données MongoDB et leurs contraintes.
- `services/document.js` extrait du texte de fichiers PDF et DOCX.
- `services/xml.js` valide et convertit le XML; `schemas/blog.xsd` définit la structure XML acceptée.
- `tests/document.test.js` teste l’extraction PDF/DOCX; `scripts/smoke-test.js` vérifie plusieurs parcours de l’API en fonctionnement.

## 3. Fonctionnement des comptes et des articles

1. À l’inscription, l’API valide les champs et le modèle hache le mot de passe avant de le stocker.
2. À la connexion ou à l’inscription réussie, l’API renvoie un jeton JWT et les informations publiques du compte. L’interface les conserve dans le navigateur.
3. Pour une action protégée, le client envoie le jeton dans `Authorization: Bearer …`. Le middleware le vérifie et fournit l’identifiant du compte à la route.
4. Les articles sont publics en lecture. La création, la modification et la suppression nécessitent une connexion; seuls les auteurs peuvent modifier ou supprimer leurs propres articles.
5. Les validations des titres, catégories et tags sont appliquées côté interface et côté serveur. Le serveur reste la référence pour accepter ou refuser une opération.

## 4. Ce que vous pouvez faire comme utilisateur

- Parcourir les articles sans créer de compte.
- Rechercher par titre, contenu ou nom d’auteur, puis filtrer par catégorie ou par tag.
- Créer un compte, se connecter et se déconnecter.
- Publier un article avec un titre, un contenu, une catégorie et jusqu’à cinq tags.
- Modifier ou supprimer vos propres articles.
- Importer un article depuis un fichier XML, PDF ou Word au format `.docx`; un import crée un nouvel article.
- Télécharger un article en XML, PDF, Word (`.docx`), TXT, Markdown ou JSON depuis sa page de détail.

Les PDF et DOCX importés sont convertis en texte : la mise en page originale n’est pas reproduite. Le PDF doit contenir du texte sélectionnable; les PDF scannés sans couche texte ne sont pas pris en charge. L’ancien format Word `.doc` n’est pas pris en charge. La taille maximale d’un PDF/DOCX importé est de 5 Mo.

## 5. Démarrer l’application en local

Prérequis : Node.js compatible avec les dépendances du projet et une instance MongoDB accessible.

Le backend lit sa configuration dans `backend/.env`. Vérifiez que `MONGO_URI` pointe vers votre base MongoDB et que `JWT_SECRET` est défini. `PORT` est facultatif et vaut `5000` par défaut. Ne partagez pas les valeurs secrètes de ce fichier.

Dans un premier terminal, depuis la racine du projet :

```powershell
cd .\backend
npm install
npm run dev
```

Le serveur se met à écouter après une connexion réussie à MongoDB. Dans un second terminal :

```powershell
cd .\frontend
npm install
npm run dev
```

Ouvrez l’adresse locale affichée par Vite (habituellement `http://localhost:5173`). Pour vérifier que l’API répond, ouvrez `http://localhost:5000/api/health`; une réponse `{"status":"ok"}` indique que le serveur répond.

## 6. Parcours de test manuel conseillé

1. Créez un compte de test avec un nom d’au moins 3 caractères, une adresse e-mail valide et un mot de passe d’au moins 6 caractères.
2. Sur l’accueil, vérifiez que les articles se chargent; essayez une recherche et un filtre par catégorie. Un filtre par tag peut être testé en cliquant sur un tag d’article.
3. Connecté, publiez un article avec un titre de 3 à 120 caractères, du contenu, une catégorie et éventuellement un à cinq tags. Vérifiez qu’il apparaît sur l’accueil et ouvrez sa page.
4. Depuis cette page, modifiez l’article puis vérifiez les changements. Essayez ensuite sa suppression si vous souhaitez tester ce parcours.
5. Dans « Importer », sélectionnez un PDF contenant du texte, un `.docx` ou un fichier XML conforme. L’article importé doit s’ouvrir après le traitement.
6. Dans la page d’un article, téléchargez les différents formats et vérifiez que les fichiers peuvent être ouverts.
7. Pour vérifier les droits, connectez-vous avec un second compte : il peut lire l’article du premier compte, mais les actions « Modifier » et « Supprimer » ne doivent pas apparaître. Le smoke test API vérifie aussi le refus serveur (`403`) si un autre compte tente ces opérations.

Exemple minimal de XML compatible avec le schéma (les éléments `author` et `createdAt` sont requis par le XSD; l’auteur réellement associé à l’article importé est le compte connecté) :

```xml
<article id="test-1">
  <title>Un article XML de test</title>
  <content>Premier paragraphe.
Deuxième paragraphe.</content>
  <category>Technologie</category>
  <tags>
    <tag>test</tag>
    <tag>xml</tag>
  </tags>
  <author>compte-de-test</author>
  <createdAt>2026-01-15T10:00:00.000Z</createdAt>
</article>
```

## 7. Tests automatisés

Depuis `backend/`, `npm test` lance les tests d’extraction PDF/DOCX. Depuis `frontend/`, `npm run build` valide la compilation de production et `npm run lint` lance Oxlint.

Le smoke test API peut être lancé avec `npm run test:smoke` dans `backend/`, à condition que MongoDB et l’API soient démarrés. Il exerce l’authentification, les articles, les imports et les exports. Il crée des comptes et des articles de test dans la base configurée : utilisez une base de développement dédiée, et non une base contenant des données importantes.

## 8. Routes principales de l’API

| Méthode et route | Accès | Rôle |
| --- | --- | --- |
| `GET /api/health` | Public | Vérifier que l’API répond |
| `POST /api/auth/register` | Public | Créer un compte |
| `POST /api/auth/login` | Public | Ouvrir une session |
| `GET /api/articles` | Public | Lister, rechercher et filtrer les articles |
| `GET /api/articles/:id` | Public | Lire un article |
| `POST /api/articles` | Connecté | Publier un article |
| `PUT /api/articles/:id` | Auteur connecté | Modifier son article |
| `DELETE /api/articles/:id` | Auteur connecté | Supprimer son article |
| `POST /api/articles/import` | Connecté | Importer du XML validé par le XSD |
| `POST /api/articles/import-file` | Connecté | Importer un PDF ou DOCX (5 Mo maximum) |
| `GET /api/articles/:id/xml` | Public | Télécharger le XML |
| `GET /api/articles/:id/export/:format` | Public | Télécharger en `pdf`, `docx`, `txt`, `md` ou `json` |
