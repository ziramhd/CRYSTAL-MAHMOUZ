# CRYSTAL MAHMOUZ — Showroom de Prestige & Administration Éditoriale

Portail d'administration prestige et catalogue de luminaires haut de gamme pour **Crystal Mahmouz - Agadir**, avec synchronisation dynamique et bidirectionnelle sans serveur via l'API GitHub.

## 🚀 Pourquoi le site ne fonctionnait pas sur GitHub ?

Il y avait deux raisons techniques principales :
1. **Multi-Pages non compilé par Vite :** Par défaut, Vite compile uniquement `index.html`. Les pages `categorie.html`, `produit.html` et `admin.html` n'étaient pas générées dans le dossier `/dist`, provoquant des erreurs 404 lors des clics sur GitHub Pages. Nous avons résolu cela en configurant le Rollup input de Vite.
2. **Double-clic local (CORS) :** Ouvrir les fichiers directement depuis votre explorateur de fichiers (`file://`) bloque les modules JavaScript (`type="module"`). Le site doit être hébergé sur un serveur web local ou en ligne (comme GitHub Pages) pour fonctionner.

---

## 🛠️ Déploiement en 3 étapes simples sur GitHub Pages

### Étape 1 : Activer GitHub Actions pour les Pages
1. Rendez-vous sur votre dépôt GitHub.
2. Cliquez sur l'onglet **Settings** (Paramètres).
3. Dans la barre latérale gauche, cliquez sur **Pages**.
4. Sous la section **Build and deployment**, dans l'option **Source**, sélectionnez **GitHub Actions** (à la place de *Deploy from a branch*).

### Étape 2 : Pousser vos modifications
Poussez ce projet sur votre branche `main`. Grâce au workflow automatisé situé dans `.github/workflows/deploy.yml`, votre site sera compilé et mis en ligne automatiquement de façon optimale.

### Étape 3 : Configurer l'Administration Connectée
1. Rendez-vous sur votre page d'administration sur `https://<votre-id-github>.github.io/<votre-depot>/admin.html`.
2. Saisissez la clé d'administration : `mahmouz2026`.
3. Allez dans l'onglet **Connexion GitHub** et saisissez :
   - Votre nom d'utilisateur GitHub.
   - Le nom de votre dépôt de code.
   - Votre **Personal Access Token (PAT classic)** (créé depuis GitHub *Settings > Developer settings > Personal access tokens* avec la permission `repo`).
4. Cliquez sur **Link & Sync**. Tout est prêt ! Vous pouvez ajouter, modifier ou supprimer des produits; l'admin commitera et poussera automatiquement le fichier `products.json` mis à jour directement sur votre site en direct !

---

## 💎 Fonctionnalités et structure stylistique

- **Design Prestige Émeraude & Or :** Esthétique d'orfèvrerie inspirée des salons royaux marocains, contrastes soignés, polices d'affichage de luxe (`Playfair Display`, `Cormorant Garamond`).
- **Suppression intelligente des filtres :** Lorsque vous cliquez sur une catégorie spécifique, le bouton "Changer de Collection" se masque automatiquement pour laisser place directement à sa vitrine épurée, comme vous l'avez demandé.
- **Optimisation des performances :** Mise en cache automatique `localStorage` pour économiser vos requêtes et parer aux limites de l'API GitHub, avec rafraîchissement au clic pour les administrateurs.
