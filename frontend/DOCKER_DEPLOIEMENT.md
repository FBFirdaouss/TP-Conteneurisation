# MiniBlog — conteneurisation et déploiement avec Docker

Ce guide décrit comment exécuter MiniBlog dans **trois conteneurs** : un pour l’interface, un pour l’API et un pour MongoDB. Il présente le rôle des fichiers à créer, explique pourquoi chaque étape est nécessaire et donne les commandes de démarrage et de vérification.

## 1. Pourquoi utiliser Docker ?

Docker emballe une application avec son environnement d’exécution dans une image. On peut ainsi lancer le même environnement sur un ordinateur de développement, un serveur ou une plateforme cloud, sans installer Node.js et MongoDB directement sur chaque machine.

Docker Compose décrit et démarre plusieurs conteneurs ensemble. Pour MiniBlog, il permet notamment de :

- démarrer l’interface, l’API et MongoDB avec une seule commande;
- fournir au backend une adresse MongoDB stable grâce au nom du service `mongodb`;
- isoler les dépendances de chaque partie de l’application;
- conserver les données MongoDB dans un volume même si le conteneur est recréé;
- reconstruire et mettre à jour les composants de façon reproductible.

Un conteneur n’est pas une sauvegarde : les données de la base doivent aussi être sauvegardées séparément.

## 2. Architecture proposée

```text
Navigateur
    │ http://localhost:8080
    ▼
Conteneur frontend : Nginx sert le build React et relaie /api
    │ réseau privé Docker : backend:5000
    ▼
Conteneur backend : Node.js / Express
    │ réseau privé Docker : mongodb:27017
    ▼
Conteneur mongodb : MongoDB ── volume persistant mongodb_data
```

Les trois conteneurs communiquent sur le réseau créé automatiquement par Compose. Dans les conteneurs, `localhost` désigne le conteneur lui-même : le backend doit donc utiliser `mongodb` comme nom d’hôte MongoDB, et Nginx doit utiliser `backend` pour joindre l’API.

Seul le port HTTP du frontend est publié sur la machine (`8080`). Les ports de l’API et de MongoDB restent privés sur le réseau Docker. Nginx transmet les chemins `/api/...` au backend; le frontend conserve ainsi son URL relative `/api`, déjà utilisée dans `frontend/src/api.js`. Le proxy Vite de `frontend/vite.config.js` sert uniquement au développement local et ne remplace pas ce proxy de production.

## 3. Fichiers à ajouter

À la racine du projet, créez `compose.yaml`. Ajoutez ensuite les fichiers suivants dans les dossiers concernés :

```text
miniblog/
├── compose.yaml
├── .env                         # secrets locaux, ne pas versionner
├── backend/
│   ├── Dockerfile
│   └── .dockerignore
└── frontend/
    ├── Dockerfile
    ├── .dockerignore
    └── nginx.conf
```

Les fichiers ci-dessous sont des exemples à copier dans les emplacements indiqués. Le présent guide explique la configuration; il ne crée pas lui-même les images ni les conteneurs.

## 4. Construire l’image du backend

Créez `backend/Dockerfile` :

```dockerfile
FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

EXPOSE 5000
CMD ["npm", "start"]
```

Pourquoi ces instructions ?

- `node:22-alpine` fournit Node.js dans une image légère; Node 22 répond aux besoins des dépendances Vite/Node actuelles du projet.
- `npm ci --omit=dev` installe les dépendances de production de façon reproductible à partir de `package-lock.json`, sans embarquer `nodemon`.
- la copie des fichiers de dépendances avant le code permet à Docker de réutiliser cette couche lors des reconstructions si seul le code change.
- `npm start` exécute la commande déjà définie par `backend/package.json`.
- `EXPOSE 5000` documente le port utilisé dans le réseau Docker. Cela ne publie pas à lui seul ce port sur Internet ni sur la machine hôte.

Créez aussi `backend/.dockerignore` pour ne pas envoyer des fichiers inutiles ou confidentiels au moteur Docker :

```text
node_modules
npm-debug.log
.env
.env.*
```

Le backend charge `MONGO_URI`, `JWT_SECRET` et éventuellement `PORT`. Compose les lui fournira comme variables d’environnement; le fichier `.env` de développement ne doit pas être copié dans l’image.

## 5. Construire l’image du frontend

Créez `frontend/Dockerfile` :

```dockerfile
FROM node:22-alpine AS build

WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
```

Cette construction en deux étapes utilise Node uniquement pour compiler React/Vite. L’image finale ne contient que les fichiers statiques et Nginx, ce qui réduit sa taille et évite d’y installer les outils de développement.

Créez `frontend/nginx.conf` :

```nginx
server {
    listen 80;
    server_name _;
    root /usr/share/nginx/html;
    index index.html;

    location /api/ {
        proxy_pass http://backend:5000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

La première règle transmet les appels API au conteneur `backend`. La seconde renvoie `index.html` pour les routes de React Router, par exemple `/articles/123`, afin qu’un rafraîchissement de page fonctionne aussi.

Créez `frontend/.dockerignore` :

```text
node_modules
dist
npm-debug.log
```

## 6. Configurer les trois services avec Compose

Créez `compose.yaml` à la racine :

```yaml
services:
  mongodb:
    image: mongo:8
    restart: unless-stopped
    environment:
      MONGO_INITDB_ROOT_USERNAME: ${MONGO_ROOT_USER:?Définissez MONGO_ROOT_USER dans .env}
      MONGO_INITDB_ROOT_PASSWORD: ${MONGO_ROOT_PASSWORD:?Définissez MONGO_ROOT_PASSWORD dans .env}
    volumes:
      - mongodb_data:/data/db
    healthcheck:
      test: ["CMD", "mongosh", "--quiet", "--eval", "db.adminCommand('ping').ok"]
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 10s

  backend:
    build:
      context: ./backend
    restart: unless-stopped
    environment:
      NODE_ENV: production
      PORT: 5000
      MONGO_URI: mongodb://${MONGO_ROOT_USER}:${MONGO_ROOT_PASSWORD}@mongodb:27017/miniblog?authSource=admin
      JWT_SECRET: ${JWT_SECRET:?Définissez JWT_SECRET dans .env}
    depends_on:
      mongodb:
        condition: service_healthy
    healthcheck:
      test: ["CMD", "node", "-e", "fetch('http://127.0.0.1:5000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
      interval: 15s
      timeout: 5s
      retries: 5
      start_period: 10s

  frontend:
    build:
      context: ./frontend
    restart: unless-stopped
    ports:
      - "8080:80"
    depends_on:
      backend:
        condition: service_healthy

volumes:
  mongodb_data:
```

Points importants :

- `mongodb_data` stocke la base en dehors du cycle de vie du conteneur MongoDB.
- `depends_on` avec un contrôle de santé évite de démarrer le backend avant que MongoDB accepte les connexions. C’est important, car `backend/server.js` quitte si la connexion à MongoDB échoue.
- `MONGO_URI` utilise `mongodb`, le nom du service Compose, pas `localhost`.
- aucun port n’est publié pour MongoDB ou le backend; le navigateur passe par Nginx.
- les variables `MONGO_INITDB_ROOT_*` créent un compte d’administration MongoDB lors de l’initialisation d’un volume vide. Pour un vrai déploiement, préférez un compte MongoDB dédié à l’application avec les droits minimaux plutôt que d’utiliser le compte root.

## 7. Créer les secrets

À la racine, créez un fichier `.env` (ne le placez ni dans les images ni dans un dépôt public) :

```dotenv
MONGO_ROOT_USER=miniblog_admin
MONGO_ROOT_PASSWORD=remplacez_par_un_mot_de_passe_aleatoire
JWT_SECRET=remplacez_par_une_cle_aleatoire_longue
```

Remplacez les deux valeurs d’exemple par des secrets aléatoires. Le secret JWT doit être long et privé. Comme le mot de passe MongoDB est inclus dans une URI, utilisez pour cet exemple un mot de passe alphanumérique; les caractères spéciaux d’une URI doivent être encodés correctement.

Vérifiez que `.env` est ignoré par le contrôle de version avant d’y mettre des secrets. En production, utilisez le mécanisme de secrets de votre hébergeur ou de votre plateforme; ne publiez jamais `JWT_SECRET` ni les identifiants MongoDB dans le code ou les journaux.

## 8. Construire et démarrer MiniBlog

Prérequis : Docker Desktop (Windows/macOS) ou Docker Engine avec le plugin Docker Compose (Linux). Depuis PowerShell, placez-vous dans le dossier racine du projet, là où se trouve `compose.yaml`, puis exécutez :

```powershell
docker compose up --build -d
```

`--build` construit les deux images de l’application; `-d` les laisse fonctionner en arrière-plan. MongoDB utilise directement son image officielle. Au premier démarrage, l’image crée la base et le compte MongoDB, puis Compose démarre l’API et l’interface lorsqu’elles sont prêtes.

Ouvrez ensuite `http://localhost:8080` dans le navigateur. Pour vérifier l’état des services et la réponse de l’API :

```powershell
docker compose ps
Invoke-RestMethod http://localhost:8080/api/health
```

La réponse attendue de l’API est `status : ok`. Pour examiner les journaux en cas de problème :

```powershell
docker compose logs backend
docker compose logs mongodb
docker compose logs frontend
```

## 9. Arrêter, redémarrer et conserver les données

- `docker compose stop` arrête les conteneurs sans les supprimer.
- `docker compose start` redémarre les conteneurs déjà créés.
- `docker compose down` arrête et supprime les conteneurs et le réseau; le volume MongoDB nommé reste conservé.
- `docker compose up --build -d` reconstruit les images applicatives puis relance l’ensemble après une modification.

**Attention :** `docker compose down -v` supprime aussi `mongodb_data`, donc les données de la base. N’utilisez pas cette commande si vous voulez conserver les comptes et articles. Prévoyez des sauvegardes de MongoDB pour un déploiement réel.

## 10. Vérifications et dépannage

- Si l’API ne démarre pas, consultez `docker compose logs backend` et vérifiez `MONGO_URI`, les identifiants et l’état de santé de MongoDB.
- Si l’interface s’affiche mais que les appels API échouent, vérifiez `docker compose logs frontend` et `docker compose logs backend`; Nginx doit pouvoir résoudre le nom de service `backend`.
- Si les routes React fonctionnent depuis l’accueil mais pas après actualisation, vérifiez la règle `try_files ... /index.html` de `frontend/nginx.conf`.
- Si le port `8080` est déjà pris, remplacez la partie gauche de `"8080:80"` par un autre port libre, par exemple `"8081:80"`, puis ouvrez le nouveau port dans le navigateur.
- Les identifiants `MONGO_INITDB_ROOT_USERNAME` et `MONGO_INITDB_ROOT_PASSWORD` ne réinitialisent pas un compte dans un volume déjà initialisé. Pour conserver les données, ne supprimez pas le volume; modifiez les identifiants avec une procédure MongoDB appropriée.

## 11. Avant une mise en production publique

Cette configuration est une base de déploiement sur un seul hôte. Avant de l’exposer à Internet :

- placez un reverse proxy HTTPS (TLS) devant le frontend et configurez le nom de domaine;
- conservez MongoDB et le backend sans ports publics, comme dans l’exemple;
- remplacez le compte MongoDB root utilisé pour l’application par un compte à privilèges minimaux;
- stockez les secrets dans le gestionnaire de secrets de l’hébergeur et protégez les sauvegardes;
- épinglez et mettez à jour les versions d’images de base, surveillez les journaux et appliquez les mises à jour de sécurité;
- vérifiez les limites de taille des requêtes d’import et configurez les ressources et sauvegardes selon votre hébergeur.

Docker Compose convient au développement, à la démonstration et à un déploiement simple sur une machine. Pour une infrastructure répartie ou une orchestration à grande échelle, il faudra évaluer une solution d’orchestration adaptée.