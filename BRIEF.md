# Pit Call : brief

**La question :** est-ce qu'on prend plaisir à *diriger* deux voitures qui roulent seules, avec une énergie partagée et des décisions d'un seul toucher (attaquer, défendre, économiser, passer au stand) ?

- Inspiration : une vidéo de jeu de course (« Tung racing ») ; demande d'Antonin : la voiture conduit seule, elle s'améliore, le joueur fait les choix stratégiques avec deux voitures par écurie.
- Durée : une course ≈ 95 s (5 tours), une saison = 5 courses, puis intersaison.
- Score : points d'écurie de la saison ; record et titres gardés en local (localStorage dans try/catch).
- Rejouer : « Nouvelle saison » en un toucher depuis l'accueil.
- Formats : portrait (iPhone) et 16:9 (portails).

## Ce que la simulation montre (node tools/simulate.js)
| Stratégie | Titres |
|---|---|
| Ne rien faire | 1–5 % |
| Bons pneus + 1 arrêt, sans ordres | ≈ 12 % |
| Pneus + attaques au contact | ≈ 30–60 % |
| Stratège (attaque, défense, éco, stand) | ≈ 35–45 % |
| Attaque en boucle | 0 % (le moteur casse) |
