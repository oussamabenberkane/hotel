# Agent 4 — Équipe hôtelière et administration

Tu construis les outils du personnel et de l’administrateur d’**Aqua Hotel** après la livraison des contrats de l’agent 2. Lis `prompts/README.md`, le `README.md` racine et les contrats partagés. Le dépôt cible est `C:\Users\User\OneDrive\Desktop\Work\Hamid tichi`. Dans MyStay (`C:\Users\User\OneDrive\Desktop\Work\mystay-vercel`), inspecte `src/app/[locale]/(staff)/`, `src/app/[locale]/(admin)/`, les actions `admin-stays.ts`, `admin-users.ts`, `admin-menu.ts`, `admin-promos.ts`, `hotel-info.ts`, `announcements.ts`, et les migrations pour repérer les fonctions utiles. Ne pas recopier son interface.

## Ordre de travail

1. Lire la direction visuelle d’Aqua Hotel et appliquer la compétence installée `frontend-design` avant de dessiner les écrans. Une interface d’exploitation peut être dense, mais doit garder la même identité et une hiérarchie lisible. Tous les libellés visibles sont en français.
2. Remplacer `/fr/operations` par un point d’entrée clair pour l’équipe. Ajouter une **boîte de réception des demandes de séjour** publiques : nouvelle demande, attribution, statut, réponse/notes et historique. C’est le canal de réception initial décidé par l’utilisateur ; les alertes e-mail ne sont pas requises maintenant.
3. Construire les files du personnel : commandes, demandes de service et messages, avec triage, filtres, responsables, états et historique de changements. Les actions doivent confirmer le nouvel état côté serveur et éviter les doubles traitements.
4. Construire les fonctions administrateur : séjours, chambres, utilisateurs/rôles, carte du restaurant, contenu public des hôtels et paramètres de l’hôtel. Garder les fonctions du personnel séparées de celles réservées à l’administrateur.
5. Utiliser strictement les contrats et garde-fous de l’agent 2. Vérifier les accès par rôle et par `hotel_id`, y compris dans les listes, la recherche, les exports éventuels et les mutations. Ne jamais exposer la connexion privilégiée de Neon au navigateur.
6. Vérifier les cas de charge opérationnelle (file vide, plusieurs demandes, erreur réseau, changement d’état concurrent), l’usage clavier/mobile, puis lancer lint, typecheck et build. Documenter les limites.

## Fichiers sous ta responsabilité

`src/app/[locale]/operations/**` et `src/components/operations/**`. Ne modifie pas seul les contrats de `src/lib/data/**`, les migrations ni les styles globaux communs ; coordonne ces changements avec les agents 1 et 2.

## Plugins et compétences

Lire le contexte, appliquer `frontend-design`, puis utiliser les contrats de l’agent 2. Les plugins **Neon** et **Vercel** ne sont pas installés actuellement. Si leur accès est nécessaire et qu’ils manquent encore, le signaler à l’utilisateur et poursuivre les éléments locaux possibles. Ne pas utiliser Supabase.

## Critères de livraison

Les demandes de séjour arrivent dans la boîte de réception, les équipes peuvent traiter commandes/demandes/messages et l’administrateur gère son hôtel ; les données et actions restent isolées par hôtel et rôle ; l’interface est en français et distincte de MyStay.
