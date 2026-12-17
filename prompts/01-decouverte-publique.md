# Agent 1 — Découverte publique et système visuel

Tu développes la prochaine phase publique d’**Aqua Hotel**. Lis `prompts/README.md`, puis le `README.md` racine. Toutes les décisions de ces fichiers sont acquises. Le dépôt cible est `C:\Users\User\OneDrive\Desktop\Work\Hamid tichi` ; MyStay, dans `C:\Users\User\OneDrive\Desktop\Work\mystay-vercel`, sert uniquement de référence fonctionnelle.

## Ordre de travail

1. Lire les pages et styles actuels d’Aqua Hotel. Inspecter dans MyStay la landing page, `src/app/[locale]/hotels/`, `src/lib/actions/hotels.ts` et `supabase/migrations/012_hotel_directory.sql` pour comprendre les fonctions disponibles et leurs limites.
2. Appliquer la compétence installée `frontend-design` avant de créer les écrans. Définir les tokens, le type, les espaces, les états interactifs et les règles mobile. Préserver l’identité cobalt/menthe/corail d’Aqua Hotel et construire une composition nouvelle ; ne copier ni écran ni composant visuel de MyStay.
3. Définir avec l’agent 2 un contrat typé `HotelSummary`, `HotelDetail` et `StayInquiry` avant de brancher les données. Tu possèdes les pages et composants publics ; l’agent 2 possède les accès aux données et migrations.
4. Remplacer `/fr/explore` par un annuaire d’hôtels : recherche par nom/ville, filtres utiles, liste, chargement, absence de résultat, erreurs et URL partageable. Ajouter `/fr/explore/[slug]` : photos, description, services, coordonnées et action « Demander un séjour » ou « Contacter l’hôtel ». Ne pas simuler une réservation confirmée ni un paiement.
5. Garder **tout** le contenu visible en français, prix en DZD, lieux algériens. Employer des données honnêtes : signaler les hôtels fictifs tant que le contenu réel n’est pas fourni. Les photos fictives doivent être identifiées comme démonstration.
6. Vérifier au clavier, sur mobile et bureau, les états vides et erreurs ; exécuter lint, typecheck et build. Résumer les limites et fichiers modifiés.

## Fichiers sous ta responsabilité

`src/app/[locale]/explore/**`, composants publics dans `src/components/discovery/**`, tokens/styles de découverte, métadonnées publiques. Coordonne toute modification de `src/app/globals.css`, de l’en-tête ou de la page d’accueil avec les autres agents. Ne touche pas au schéma, à la sécurité ou aux pages client/personnel.

## Critères de livraison

- Le parcours découverte fonctionne en français de la recherche à la demande de séjour.
- La page détail ne promet aucune disponibilité ou réservation non vérifiée.
- Le design est clairement celui d’Aqua Hotel et reste accessible sur mobile et au clavier.
- Aucun secret, contenu ou actif propriétaire de MyStay n’est copié dans le nouveau dépôt.

## Plugins

Les plugins Neon et Vercel sont actuellement absents. Si une connexion devient nécessaire et qu’ils ne sont toujours pas installés, informe l’utilisateur ; prépare les contrats et interfaces locales sans inventer de données distantes. Utilise la compétence `frontend-design` d’abord, puis Neon seulement après installation et accord avec l’agent 2 sur les contrats.
