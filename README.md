# Dreamworld

Site public de Dreamworld (hôtel + parc aquatique, Melbou, Béjaïa). Une seule base de code Next.js qui accueillera plus tard l’app client et l’admin.

**Stack :** Next.js (App Router) · TypeScript strict · Tailwind CSS v4 · Neon (Postgres) · Drizzle ORM · Zod · Vercel.

## Démarrage

```bash
npm install
cp .env.example .env.local   # puis renseigner DATABASE_URL
npm run db:migrate           # applique la migration sur Neon
npm run dev                  # http://localhost:3000
```

La page s’affiche sans base de données ; seul l’envoi du formulaire de réservation en a besoin.

### Variables d’environnement

| Variable               | Obligatoire   | Rôle                                                                                            |
| ---------------------- | ------------- | ----------------------------------------------------------------------------------------------- |
| `DATABASE_URL`         | pour le form. | Chaîne de connexion Neon (« pooled »).                                                          |
| `NEXT_PUBLIC_SITE_URL` | en production | URL publique (metadata, sitemap, Open Graph, JSON-LD). Repli : `VERCEL_PROJECT_PRODUCTION_URL`. |
| `SHOW_SAMPLE_REVIEWS`  | non           | `true` pour afficher les avis d’exemple ; sinon visibles en dev seulement.                      |
| `IP_HASH_SALT`         | recommandé    | Sel du hash SHA-256 de l’IP (limitation de débit). Jamais l’IP brute.                           |

### Scripts

`dev`, `build`, `start`, `lint`, `typecheck`, `format`, `db:generate` (nouvelle migration après un changement de `lib/db/schema/`), `db:migrate`.

## Structure

```
app/(site)/     accueil, /billets (demande de billets), /mentions-legales, /confidentialite
app/(guest)/    app client : /sejour (recherche), /sejour/[token], /billet/[token] (voir GUEST.md)
app/admin/      réservé à l’admin (vide)
components/ui/        briques (Button, ImageSlot, Logo, Stepper…)
components/sections/  sections de la page
content/        tout le texte et les données (typés, prêts à passer en base)
lib/db/         schéma Drizzle + client Neon
lib/validation/ schémas Zod partagés client/serveur
lib/actions/    Server Action de demande de réservation
lib/notify.ts   stub de notification de l’hôtel (à brancher)
drizzle/        migrations versionnées
```

## Changer le logo, les photos, les contenus

- **Logo :** déposer `logo.svg` (ou `.png` / `.webp`) dans `public/brand/`. Sans fichier, le mot-symbole texte « Dreamworld » s’affiche. Le seul fichier concerné est `components/ui/Logo.tsx`.
- **Photos :** mettre l’image dans `public/images/…` et renseigner son chemin dans `content/` (`image` pour les chambres et services, `src` pour la galerie), ou passer `src` à `<ImageSlot />` pour le hero, le parc et la carte. Les ratios sont fixes : rien ne bouge à l’arrivée des photos.
- **Faits de l’hôtel (adresse, téléphone, e-mail, coordonnées, horaires, réseaux, tarifs, équipements du parc) :** uniquement `content/site.ts`, valeurs à confirmer marquées `// VERIFY`. `npm run build` échoue tant qu’elles contiennent « example » ou « 00 00 00 » (`scripts/check-site.mjs`). Les autres textes sont dans `content/*.ts`.
- **Avis :** `content/reviews.ts`. Les avis d’exemple portent `sample: true` et un badge « Avis d’exemple » visible ; remplacer le tableau par de vrais avis (sans `sample`) ou le vider pour masquer la section (et son lien de menu). Les avis d’exemple ne s’affichent jamais en production sauf `SHOW_SAMPLE_REVIEWS=true`.
- **Couleurs et polices :** jetons dans `app/globals.css` (`@theme`) ; polices dans `app/layout.tsx` (Fraunces + Figtree via `next/font`).

## Réservation

Page `/reservation` (calendrier interactif, la barre du hero y envoie les dates en paramètres d’URL) → Server Action `lib/actions/booking.ts` → table `reservations` (statut `pending`). Validation Zod identique côté client et serveur, anti-spam par champ piège et limite de 5 demandes par heure et par IP (hash stocké dans `ip_hash`). Les dates bloquées par l’hôtel (table `blocked_dates`) sont grisées dans le calendrier et revérifiées côté serveur. Pour en ajouter : `node scripts/block-dates.mjs add 2026-08-10 2026-08-16 "Fermeture"` (aussi `list` et `remove <id>`); la page se met à jour sous 5 minutes. Aucun e-mail n’est envoyé : brancher `notify()` dans `lib/notify.ts`.

## Données, authentification et réservations (back-end)

### Démarrer en local

```bash
npm install
cp .env.example .env.local     # DATABASE_URL, BETTER_AUTH_SECRET, BETTER_AUTH_URL, SEED_OWNER_*
npm run db:migrate             # applique drizzle/ (active btree_gist)
npm run db:seed                # types de chambres, chambres (fictives), réglages, compte propriétaire
npm run dev                    # /admin/login
```

Le seed est idempotent et n’écrase jamais ce qui existe déjà. Il refuse de tourner sur une base non locale sans `SEED_OWNER_EMAIL` / `SEED_OWNER_PASSWORD` (12 caractères minimum). Les chambres du seed sont des **placeholders `// VERIFY`** dans `lib/db/seed.ts`.

### Modèle de données

```mermaid
erDiagram
  user ||--o{ session : has
  user ||--o{ account : has
  room_types ||--o{ rooms : contains
  room_types ||--o{ reservations : requested
  reservations ||--o{ reservation_rooms : holds
  rooms ||--o{ reservation_rooms : held
  reservations ||--o{ reservation_events : audit
  user ||--o{ reservations : handled_by
  user ||--o{ day_pass_requests : handled_by
  user { text id PK
    enum role "owner | receptionist"
    bool is_active }
  room_types { uuid id PK
    text slug UK
    int base_price_dzd
    text[] amenities }
  rooms { uuid id PK
    text number UK
    int floor
    enum status "available | occupied | cleaning | maintenance" }
  reservations { uuid id PK
    text reference UK "AQH-YYYY-NNNN"
    enum status
    date check_in
    date check_out
    int rooms_count
    int quoted_total_dzd }
  reservation_rooms { uuid id PK
    daterange stay
    bool active "EXCLUDE gist (room_id =, stay &&) WHERE active" }
  reservation_events { uuid id PK
    text type
    text from_status
    text to_status "append-only" }
  day_pass_requests { uuid id PK
    text reference UK "AQP-YYYY-NNNN"
    enum status
    date visit_date
    int estimated_total_dzd }
  hotel_settings { text key PK
    jsonb value "Zod schema par clé" }
```

Montants en DZD entiers. Dates de séjour : `date` Postgres, dates locales (Africa/Algiers). Horodatages : `timestamptz`. `reference_counters` génère les références sans doublon. Le schéma est dans `lib/db/schema/`. La migration `0002` est écrite à la main (renommage de `booking_requests`, reprise des lignes, contrainte `EXCLUDE`) ; son snapshot garde `drizzle-kit generate` cohérent.

### Machine d’états des réservations

```mermaid
stateDiagram-v2
  [*] --> pending
  pending --> confirmed
  pending --> declined
  pending --> cancelled
  confirmed --> checked_in
  confirmed --> cancelled
  confirmed --> no_show
  checked_in --> checked_out
```

Un seul point d’entrée : `transitionReservation(id, to, actor, note, options)` (`lib/domain/reservations.ts`). Toute autre transition lève `INVALID_TRANSITION`; chaque changement écrit une ligne `reservation_events`. **Confirmer** verrouille la ligne du type de chambre, revérifie la disponibilité (séjours semi-ouverts `[arrivée, départ)` : rotation le jour même autorisée ; chambres en maintenance exclues ; les demandes `pending` ne bloquent pas, elles sont comptées à titre d’information), fige le devis et peut attribuer des chambres. Une réservation confirmée sans chambre attribuée réserve quand même une unité. L’arrivée exige `rooms_count` chambres attribuées ; annuler, refuser ou « no-show » libère les chambres. Même en cas de bug, Postgres refuse deux séjours qui se chevauchent sur une chambre.

Billets journée : `pending → confirmed | declined | cancelled`, `confirmed → used | cancelled`. Confirmer vérifie la saison (`park.season`, dates récurrentes MM-JJ) et `park.daily_capacity`; tarif famille = exactement 2 adultes + 2 enfants, sinon par personne.

### Permissions

| Action                                                                                          | Propriétaire | Réceptionniste |
| ----------------------------------------------------------------------------------------------- | :----------: | :------------: |
| Voir et traiter réservations et billets (confirmer, refuser, annuler, chambres, arrivée/départ) |      ✅      |       ✅       |
| Changer le statut d’une chambre, ajouter une note interne                                       |      ✅      |       ✅       |
| Types de chambres, chambres, tarifs, réglages                                                   |      ✅      |       ❌       |
| Créer / désactiver des comptes                                                                  |      ✅      |       ❌       |

Rien n’est supprimé définitivement : on annule ou on désactive. `proxy.ts` ne fait que rediriger vers la connexion. Les vraies vérifications sont dans chaque server action via `requireRole()` / `requirePermission()` (`lib/authz.ts`, matrice dans `PERMISSIONS`), qui relit la session en base et refuse les comptes désactivés. Actions : `lib/actions/admin/`.

### Créer une réceptionniste

Connecté en propriétaire, appeler `createReceptionistAction({ name, email, password })` (`lib/actions/admin/users.ts`; mot de passe de 12 caractères minimum). L’interface arrive avec le prompt 03. L’inscription publique est désactivée dans Better Auth. Désactiver un compte : `setUserActiveAction` (ses sessions sont fermées).

### Tests

```bash
npm test                    # unitaires + intégration (l’intégration est ignorée sans DATABASE_URL_TEST)
npm run test:unit
npm run test:integration    # nécessite DATABASE_URL_TEST
```

`DATABASE_URL_TEST` doit pointer vers une **branche Neon dédiée** (jamais la vraie base : les tests appliquent les migrations et vident toutes les tables). Mettez-la dans `.env.test.local` ou exportez-la. Les tests d’intégration couvrent les confirmations concurrentes de la dernière chambre (une seule réussit), la contrainte d’exclusion, la capacité du parc et les références uniques.

## Déploiement Vercel

1. Créer un projet Neon, copier la chaîne « pooled » dans `DATABASE_URL` (variables d’environnement Vercel).
2. Définir `NEXT_PUBLIC_SITE_URL` et `IP_HASH_SALT`.
3. Définir `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, puis appliquer `npm run db:migrate` et `npm run db:seed` (avec `SEED_OWNER_*`) contre la base de production.
4. Déployer le dépôt sur Vercel (aucune configuration spéciale).
