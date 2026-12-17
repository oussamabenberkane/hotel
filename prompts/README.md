# Plan des agents pour Aqua Hotel

## Décision

**Quatre agents** couvrent les quatre domaines qui demandent des compétences et des zones de code distinctes : découverte publique, fondation des données, expérience client, opérations hôtelières. Le dépôt actuel reste volontairement un socle : page d’accueil et pages d’attente uniquement.

| Ordre | Agent | Mission | Dépendance |
| --- | --- | --- | --- |
| 1 | [Découverte publique](01-decouverte-publique.md) | Identité UI partagée, annuaire, fiches et demande de séjour | Socle actuel |
| 2 | [Données et sécurité](02-donnees-securite.md) | Base Neon indépendante, schéma, contrôle d’accès, authentification et contrats | Peut commencer avec l’agent 1 après accord sur les contrats |
| 3 | [Expérience client](03-experience-client.md) | Séjour actif, restauration, demandes, messages, dépenses et fidélité | Contrats de l’agent 2 et composants de l’agent 1 |
| 4 | [Équipe et administration](04-equipe-administration.md) | Files du personnel et gestion de l’hôtel | Contrats de l’agent 2 ; peut avancer en parallèle de l’agent 3 |

Les agents 1 et 2 peuvent travailler en parallèle après avoir fixé les noms des types et les limites des dossiers. Les agents 3 et 4 commencent après la livraison des contrats de l’agent 2. Chaque agent doit vérifier les modifications des autres avant intégration et éviter d’écraser leurs fichiers.

## Décisions utilisateur déjà prises

- Nom : **Aqua Hotel**.
- Marché : **Algérie** ; devise d’affichage : **DZD**.
- Langue : **français uniquement**. Ne pas ajouter de sélecteur ni de traduction anglaise/arabe.
- Première livraison déjà réalisée : **page d’accueil et pages d’attente seulement**. Les briefs ci-dessous décrivent les phases suivantes ; ne pas les présenter comme déjà implémentées.
- Backend futur : **Neon Postgres indépendant de MyStay**, avec migrations propres ; hébergement **Vercel**.
- Parcours public : **contact ou demande de séjour d’abord** ; aucune réservation directe à ce stade.
- Connexion future : **e-mail et mot de passe** avec rôles client, personnel et administrateur.
- Réception des demandes de séjour : **boîte de réception des opérations Aqua Hotel** ; e-mail plus tard.
- Interface : **entièrement différente de MyStay**.

## Sources et état du projet

- Dépôt Aqua Hotel : `C:\Users\User\OneDrive\Desktop\Work\Hamid tichi`.
- Référence MyStay : `C:\Users\User\OneDrive\Desktop\Work\mystay-vercel`.
- Lire d’abord `README.md` d’Aqua Hotel et les fichiers `src/app/[locale]/page.tsx`, `src/app/globals.css`, `src/lib/i18n.ts`.
- Dans MyStay, lire `CLAUDE.md`, `src/app/[locale]/landing/`, `src/app/[locale]/(guest)/`, `src/app/[locale]/(staff)/`, `src/app/[locale]/(admin)/`, `supabase/migrations/001_initial_schema.sql`, `002_rls_policies.sql`, `012_hotel_directory.sql`. Utiliser ces fichiers pour comprendre les fonctions et les risques, jamais comme modèle visuel ou code à recopier aveuglément.
- La migration MyStay n’est pas totalement fidèle à sa base active ; vérifier chaque hypothèse avant d’en dépendre. Ne jamais lire, copier ni afficher les secrets de `.env.local`.
- Stack du socle : Next.js 16 App Router, React 19, TypeScript strict, CSS natif, Lucide. La route `/` redirige vers `/fr`. Pages : `/fr`, `/fr/explore`, `/fr/stay`, `/fr/operations`.
- Palette actuelle : encre `#132747`, cobalt `#3156e8`, menthe `#b8f4dc`, corail `#ff8a63`, fond `#f7f9fd`. Éviter le blason, le bleu marine/or/crème et les titres à empattements de MyStay.

## Ordre des compétences et plugins

1. Lire le contexte du dépôt et les décisions ci-dessus avant tout changement.
2. Pour chaque écran, appliquer la compétence locale `frontend-design` **avant** de concevoir ou coder ; contrôler ensuite la cohérence, l’accessibilité clavier, le mobile et les animations réduites.
3. Pour le backend et le déploiement, chercher les plugins **Neon** et **Vercel**. Ils **ne sont pas installés actuellement**. Si absents au moment de l’exécution, le signaler à l’utilisateur et demander leur installation ; continuer les fichiers locaux indépendants des connexions. Une fois disponibles, utiliser Neon pour la documentation, le schéma et les migrations et Vercel pour préparer le déploiement. Ne créer ni modifier un projet distant avant les décisions nécessaires sur le compte et les coûts.
4. Ne proposer d’autres compétences ou plugins que si leur capacité est réellement nécessaire. Si une compétence/plugin requis manque, donner son nom exact à l’utilisateur pour installation. Ne prétendre à aucune connexion externe non vérifiée.
5. Avant livraison : `npm run lint`, `npm run typecheck`, `npm run build`, puis des essais ciblés sur les vrais parcours modifiés. Documenter les résultats et les limites.

## Questions à poser seulement si elles deviennent bloquantes

- Identifiants, organisation et région du **nouveau** projet Neon et du projet Vercel ; demander une validation des coûts avant toute création payante.
- Règles précises de fidélité, paiements et notifications si ces capacités entrent dans une livraison.
- Hôtels réels, photos et contenu éditorial avant publication ; les exemples actuels sont fictifs.

Ne redemandez pas les décisions déjà consignées ci-dessus.
