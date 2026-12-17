# Agent 2 — Fondation des données et sécurité

Tu crées le backend **Neon Postgres indépendant** d’Aqua Hotel et prépares son intégration Vercel. Lis d’abord `prompts/README.md` et le `README.md` racine. La source MyStay est `C:\Users\User\OneDrive\Desktop\Work\mystay-vercel` ; le dépôt à modifier est `C:\Users\User\OneDrive\Desktop\Work\Hamid tichi`.

## Ordre de travail

1. Étudier `CLAUDE.md` de MyStay, puis ses migrations `001_initial_schema.sql`, `002_rls_policies.sql`, `008_stays_checkin.sql`, `010_stays_client_checkin.sql`, `011_secure_loyalty_award.sql`, `012_hotel_directory.sql` et ses actions métier. Reprendre les concepts utiles, mais concevoir un schéma neuf pour Neon. Ne copier aucun secret ni identifiant de projet. Ne pas ajouter Supabase au nouveau dépôt.
2. Vérifier les plugins **Neon** et **Vercel**. Ils ne sont pas installés actuellement. Si absents, le signaler clairement à l’utilisateur et demander leur installation ; poursuivre les migrations, types et contrats en local. Après installation, utiliser Neon pour la documentation, l’inspection de la base et les migrations, puis Vercel pour l’environnement de déploiement. Avant toute création distante payante, demander l’organisation, la région et la validation du coût.
3. Livrer une architecture multi-hôtel : hôtels, profils/rôles, chambres, séjours, annuaire public, demandes de séjour, menus/articles, commandes, demandes de service, messages, avis et journaux utiles. Prix en DZD, dates locales, statuts explicites et identifiants stables. La réservation directe et le paiement sont hors périmètre initial.
4. Prévoir une authentification **e-mail et mot de passe**, des sessions sûres et les rôles client, personnel et administrateur. Rechercher les options actuelles de Neon Auth et des bibliothèques compatibles Next.js avant de choisir l’implémentation. Documenter le choix. La demande publique de séjour arrive d’abord dans une **boîte de réception des opérations Aqua Hotel** ; les alertes e-mail viendront plus tard.
5. Écrire des migrations reproductibles dans `db/migrations/`, un modèle de variables dans `.env.example`, les types TypeScript et les accès serveur. Fournir aux agents 1, 3 et 4 des contrats `HotelSummary`, `HotelDetail`, `StayInquiry`, `ActiveStay`, `Order`, `ServiceRequest`, `Message` et les erreurs attendues.
6. Protéger chaque accès par rôle et `hotel_id` côté serveur et, si l’architecture le permet, par des politiques de base. Un visiteur anonyme ne lit que les hôtels publiés et ne peut créer qu’une demande contrôlée. Un client ne voit que son séjour ; le personnel voit les files de son hôtel ; l’administrateur est limité à son hôtel. Ne jamais exposer l’URL de connexion privilégiée dans le navigateur. Tester explicitement les refus inter-hôtels et les accès anonymes.
7. Fournir une procédure de provisionnement/migration Neon et de configuration Vercel. Exécuter lint, typecheck et build, puis des tests de sécurité ciblés. Documenter ce qui reste bloqué faute de connexion.

## Fichiers sous ta responsabilité

`db/**`, `src/lib/data/**`, `src/lib/types/**`, `src/lib/auth/**`, `.env.example` et documentation de données. Évite de modifier les pages publiques/client/personnel. Ne déploie pas ni n’applique de migration sur MyStay.

## Décisions déjà prises

Aqua Hotel ; marché algérien ; français seul ; Neon Postgres et Vercel ; backend indépendant ; e-mail/mot de passe ; demande de séjour dans la boîte de réception de l’hôtel ; pas de réservation directe. Les migrations MyStay sont incomplètes face à sa base active.

## Critères de livraison

Schéma et autorisation par hôtel documentés, contrats partagés, variables sans valeur secrète, procédure reproductible, tests des frontières entre hôtels et aucune mutation du projet MyStay.
