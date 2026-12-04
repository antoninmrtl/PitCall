# Pit Call : direction artistique

- **Ton** : habillage de course télévisée, pas d'appli générique. Boutons en parallélogramme penché (`slant`), cartes aux coins coupés avec une ombre dure décalée, bandeau de titre coupé en biais avec une bande jaune, titres en italique, pas de libellés en majuscules. Aucun emoji.
- **Visuel « fin de journée »** (v0.10, inspiré d'un jeu de course GT vu de dessus) : interface sombre (fond #0e0f12, cartes #1b1d22, texte #f2f3f5, accents jaunes #ffd23f), circuit au coucher du soleil (herbe sombre texturée, asphalte granuleux, gomme et traces de freinage, vibreurs en blocs, murs de pneus, rails, paddock avec camions), voitures GT (vitrages, phares, aileron), faisceaux des phares et feux arrière lumineux (mélange additif), bords de l'image assombris. Code : src/scenes/artReal.js. L'ancien visuel TV clair reste dans art.js (drawTrack, makeCarTextures) et dans le commentaire de UI.
- **Couleurs** : fond #e6ebf2, encre #1d2230, gris #737b8c, jaune signal #ffd23f, asphalte #2a2f3c. Police Barlow Semi Condensed 600 copiée dans le jeu.
- **Circuits** (4) : Val d'Ombre, Port-Azur et Anneau Nord (vibreurs bleu et jaune), Les Crêtes (herbe olive). Rayon de virage minimal imposé (plus de pointes). Tribune sur la ligne droite la plus dégagée, spectateurs derrière les barrières, arbres, bacs à sable, gomme sur la trajectoire, grille et damier.
- **Stands** : voie couleur asphalte qui rejoint la piste, muret, bâtiment des garages aux portes de la couleur des écuries, emplacements peints.
- **Décor vivant** : postes de commissaires (drapeau jaune près d'un accident ou pendant la voiture de sécurité, vert ensuite), voiture de sécurité avec gyrophare.
- **Voitures** : monoplaces détaillées (pneus, fond plat, pontons, ailerons, casque). Toi orange à flèche noire, Azur bleu à bande blanche et nez rouge, Prune violet à chevrons jaunes.
- **Caméras** : TV, vue d'ensemble, suivi A, suivi B, poursuite, tête de course, bagarre, bord de piste, hélico, réalisateur (change de plan toutes les 5 s).
- **Fêtes** : podium, confettis, fanfare ; médailles ; coupe or, argent ou bronze en fin de saison.
