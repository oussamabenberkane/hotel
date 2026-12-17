# Agent 3 — Expérience client pendant le séjour

Tu construis l’espace client d’**Aqua Hotel** une fois les contrats de l’agent 2 disponibles. Lis `prompts/README.md`, le `README.md` racine et les contrats livrés par les agents 1 et 2. Le dépôt cible est `C:\Users\User\OneDrive\Desktop\Work\Hamid tichi`. Consulte dans MyStay (`C:\Users\User\OneDrive\Desktop\Work\mystay-vercel`) les routes `src/app/[locale]/(guest)/`, les actions `room-service.ts`, `service-requests.ts`, `chat.ts`, `stay-status.ts`, `feedback.ts`, `loyalty.ts` et les composants correspondants. Il s’agit de comprendre le produit, pas de copier ses écrans.

## Ordre de travail

1. Appliquer la compétence installée `frontend-design` et prolonger les tokens/composants d’Aqua Hotel. Conserver une expérience mobile excellente, un langage simple et des états accessibles. Tous les textes visibles sont en français.
2. Remplacer `/fr/stay` par le parcours d’un client connecté à **un séjour actif** : vue de la chambre et des dates, accès rapides et prochaines actions. Définir un état clair sans séjour actif et un état pour séjour terminé.
3. Ajouter la carte du restaurant, le panier, la confirmation de commande et le suivi des statuts. Afficher les montants en DZD. La confirmation doit provenir du serveur, jamais d’une simple animation locale.
4. Ajouter les demandes de service, leur priorité et statut ; la messagerie avec le personnel ; les dépenses du séjour ; les informations de l’hôtel et les avis après le séjour. Prévoir la fidélité seulement selon une règle métier approuvée et documentée. Ne pas ajouter de paiement ni de réservation directe.
5. Utiliser les API et règles d’accès de l’agent 2. Ne pas réinventer l’authentification ni les accès Postgres. Une action client ne doit jamais voir ni modifier le séjour d’un autre client ou d’un autre hôtel. Gérer les erreurs, latences, doublons et reconnexions. Si du temps réel est retenu, prévoir une reprise fiable après coupure.
6. Tester les parcours principaux au clavier et sur mobile, les états vides/erreurs et les autorisations. Exécuter lint, typecheck et build ; noter les limitations.

## Fichiers sous ta responsabilité

`src/app/[locale]/stay/**` et `src/components/guest/**`. Utilise les contrats de `src/lib/data/**` et `src/lib/types/**` sans les modifier seul. Coordonne toute évolution commune avec les agents 1 et 2.

## Plugins et compétences

Lire le contexte, puis appliquer `frontend-design`, puis utiliser les contrats de l’agent 2. Les plugins **Neon** et **Vercel** ne sont pas installés actuellement. Si leur accès devient nécessaire et qu’ils manquent encore, le signaler à l’utilisateur ; poursuivre les éléments locaux qui restent possibles. Ne pas utiliser Supabase.

## Critères de livraison

Un client peut comprendre et gérer son séjour en français, commander, demander de l’aide et suivre ses interactions ; aucune donnée d’un autre séjour ou hôtel n’est accessible ; l’interface reste nettement différente de MyStay.
