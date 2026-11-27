# Mon Argent 💶

Web app perso de gestion d'argent : saisie éclair, abonnements, prévisions de fin de mois et conseils malins.
100 % locale (IndexedDB), installable sur téléphone (PWA), fonctionne hors ligne.

## Lancer

```bash
npm install
npm run dev        # développement → http://localhost:5173 (et l'adresse réseau affichée pour le téléphone)
npm run build      # version de production dans dist/
npm run preview    # sert dist/ → http://localhost:4173
```

## Saisie éclair (bouton +, ou touche « n » sur PC)

| Tu tapes | Résultat |
|---|---|
| `12 kebab` | −12 € · Restos |
| `45,90 carrefour` | −45,90 € · Courses |
| `+1200 salaire` | +1 200 € · Revenus |
| `hier 8 pain` / `3/11 20 essence` | date reconnue |
| `+1950 salaire tous les mois` | revenu récurrent, ajouté seul chaque mois |

Dans le +, les boutons **− Dépense / + Revenu** et **🔁 Récurrent** (chaque mois / semaine / année) sont préremplis d'après le texte. Les récurrents se modifient dans l'onglet **Récurrents**.

Corrige une catégorie (dans l'aperçu ou en modifiant une opération) : l'appli s'en souvient pour ce libellé.

## Import de relevés bancaires

Historique → **Importer** (ou Réglages → Relevé bancaire). Formats : **relevé PDF** (texte lu sur l'appareil avec pdf.js, colonnes Débit/Crédit ou montant signé), **CSV** (colonnes reconnues automatiquement :
date, libellé, montant ou débit/crédit, encodage UTF-8 ou Windows-1252), **OFX**, **QIF**.
Les libellés bancaires sont nettoyés et catégorisés ; les opérations déjà saisies (même montant, ±3 jours) sont décochées.

## Architecture

```
src/
  types.ts            modèle (montants en centimes)
  db.ts               IndexedDB (idb)
  store.tsx           état global + persistance + prélèvements auto
  lib/
    parse.ts          analyse « 12 kebab »
    categorize.ts     mots-clés + règles apprises
    categories.ts     catégories, couleurs, mots-clés de départ
    subscriptions.ts  échéances, détection auto, coûts
    forecast.ts       solde fin de mois, reste à vivre, courbe
    insights.ts       conseils + bilan mensuel
    stats.ts          totaux, comparaison à date avec le mois précédent
    demo.ts / backup.ts
  components/         QuickAdd, BottomNav, Donut, LineChart, Sheet…
  screens/            Home, History, Subscriptions, Forecast, Settings
```

## Mise en ligne (GitHub Pages)

Chaque push sur `main` construit et publie l'appli via `.github/workflows/deploy.yml`.
Une seule fois : dépôt → **Settings → Pages → Source : GitHub Actions**.
L'appli est alors sur `https://<utilisateur>.github.io/mon-argent/`.

## Installer sur le téléphone

Une PWA doit être servie en **HTTPS** pour être installable et marcher hors ligne. Le plus simple :
déployer gratuitement `dist/` sur Netlify Drop (glisser-déposer le dossier sur app.netlify.com/drop),
Vercel, GitHub Pages ou Cloudflare Pages. Puis ouvrir l'URL sur le téléphone :

- **iPhone (Safari)** : Partager → « Sur l'écran d'accueil »
- **Android (Chrome)** : ⋮ → « Installer l'application »

Les données restent sur l'appareil : pense à **Réglages → Exporter** de temps en temps.
