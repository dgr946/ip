# Réception véhicule PRO — PWA autonome iPhone

Cette version est une application web installable sur iPhone, sans serveur obligatoire après installation.

## Contenu
- `index.html`
- `style.css`
- `app.js`
- `manifest.json`
- `service-worker.js`
- icônes

## Fonctions
- Clients et véhicules
- Création d'état des lieux
- Schéma véhicule tactile
- Impacts par zone
- Photos depuis l'iPhone
- Signature client au doigt
- Stockage local sur l'iPhone
- Export / import JSON
- Impression / PDF via Safari

## Installation simple
1. Envoyer le dossier sur un hébergement local ou web HTTPS.
2. Ouvrir `index.html` dans Safari.
3. Partager → Ajouter à l'écran d'accueil.

## Installation locale pour tester sur PC
Depuis le dossier :
```bash
python -m http.server 8080
```

Puis ouvrir :
```text
http://localhost:8080
```

Sur iPhone, ouvrir l'adresse IP du PC sur le même Wi-Fi :
```text
http://ADRESSE_IP_DU_PC:8080
```

Ensuite : Partager → Ajouter à l'écran d'accueil.

## PDF sur iPhone
Dans une réception :
1. bouton "Générer PDF / Imprimer"
2. Safari ouvre l'impression
3. agrandir l'aperçu avec deux doigts ou choisir Partager
4. Enregistrer dans Fichiers / Envoyer par mail
