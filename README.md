# Aquahotel

Site public d’Aquahotel (hôtel + parc aquatique, Melbou, Béjaïa). Une seule base de code Next.js qui accueillera plus tard l’app client et l’admin.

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

| Variable               | Obligatoire   | Rôle                                                                  |
| ---------------------- | ------------- | --------------------------------------------------------------------- |
| `DATABASE_URL`         | pour le form. | Chaîne de connexion Neon (« pooled »).                                |
| `NEXT_PUBLIC_SITE_URL` | en production | URL publique (metadata, sitemap, Open Graph, JSON-LD).                |
| `IP_HASH_SALT`         | recommandé    | Sel du hash SHA-256 de l’IP (limitation de débit). Jamais l’IP brute. |

### Scripts

`dev`, `build`, `start`, `lint`, `typecheck`, `format`, `db:generate` (nouvelle migration après un changement de `lib/db/schema.ts`), `db:migrate`.

## Structure

```
app/(site)/     accueil, /billets (stub), /mentions-legales, /confidentialite
app/(guest)/    réservé à l’app client (vide)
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

- **Logo :** déposer `logo.svg` (ou `.png` / `.webp`) dans `public/brand/`. Sans fichier, le mot-symbole texte « Aquahotel » s’affiche. Le seul fichier concerné est `components/ui/Logo.tsx`.
- **Photos :** mettre l’image dans `public/images/…` et renseigner son chemin dans `content/` (`image` pour les chambres et services, `src` pour la galerie), ou passer `src` à `<ImageSlot />` pour le hero, le parc et la carte. Les ratios sont fixes : rien ne bouge à l’arrivée des photos.
- **Textes, tarifs, adresse :** `content/*.ts`. Tout ce qui est factice est marqué `TODO`.
- **Avis :** `content/reviews.ts`. Les avis d’exemple portent `sample: true` et un badge « Avis d’exemple » visible ; remplacer le tableau par de vrais avis (sans `sample`) ou le vider pour masquer la section.
- **Couleurs et polices :** jetons dans `app/globals.css` (`@theme`) ; polices dans `app/layout.tsx` (Fraunces + Figtree via `next/font`).

## Réservation

Page `/reservation` (calendrier interactif, la barre du hero y envoie les dates en paramètres d’URL) → Server Action `lib/actions/booking.ts` → table `booking_requests` (statut `pending`). Validation Zod identique côté client et serveur, anti-spam par champ piège et limite de 5 demandes par heure et par IP (hash stocké dans `ip_hash`). Les dates bloquées par l’hôtel (table `blocked_dates`) sont grisées dans le calendrier et revérifiées côté serveur. Pour en ajouter : `node scripts/block-dates.mjs add 2026-08-10 2026-08-16 "Fermeture"` (aussi `list` et `remove <id>`); la page se met à jour sous 5 minutes. Aucun e-mail n’est envoyé : brancher `notify()` dans `lib/notify.ts`.

## Déploiement Vercel

1. Créer un projet Neon, copier la chaîne « pooled » dans `DATABASE_URL` (variables d’environnement Vercel).
2. Définir `NEXT_PUBLIC_SITE_URL` et `IP_HASH_SALT`.
3. Appliquer la migration une fois : `npm run db:migrate` avec `DATABASE_URL` de production.
4. Déployer le dépôt sur Vercel (aucune configuration spéciale).
