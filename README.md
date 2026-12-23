# Ping évolution

60 petits réseaux de neurones apprennent à renvoyer une balle de ping-pong,
sans exemple et sans règle programmée : seulement par sélection et mutation.

![Le champion en bleu ciel, 7 autres IA, et une case par IA en haut](capture.png)

**Démo : https://clemdmdr.github.io/ping-evolution/**

JavaScript pur, sans bibliothèque. Pour lancer en local, ouvrir `index.html`.

## Comment ça marche

1. Les 60 IA reçoivent les 6 mêmes balles. Chacune contrôle sa raquette avec un
   réseau de neurones : 7 entrées (position et vitesse de la balle, état de la
   raquette), 10 neurones cachés, 3 sorties (avancer, monter, incliner).
2. Chaque balle rapporte des points : peu si la raquette passe près, plus si elle
   touche, le maximum si la balle retombe de l'autre côté du filet.
3. Les 5 meilleures passent telles quelles à la génération suivante. Les autres
   sont remplacées par des enfants : parents choisis par tournoi, croisement une
   fois sur deux, puis mutation d'environ 4 % des poids.

Pour rester lisible, la table ne montre que le champion et 7 autres IA. Les 60
jouent quand même : chacune a sa case en haut de la page.

## Organisation

| Fichier | Rôle |
|---|---|
| `js/physics.js` | balle, table, filet, raquette |
| `js/network.js` | réseau de neurones |
| `js/evolution.js` | algorithme génétique |
| `js/render.js` | dessin sur canvas |
| `js/main.js` | boucle d'animation et boutons |

## Tests

```sh
node tests/test.js
```

Six évolutions de 60 générations sont lancées avec des graines fixes, puis leurs
élites jouent 300 balles inédites. Dans 5 cas sur 6, la meilleure en réussit
plus de 90 %.

## Limites

- L'évolution reste parfois bloquée sur une stratégie médiocre (le sixième cas
  plafonne vers 30 %). Le bouton « Repartir de zéro » relance une population.
- La physique est simplifiée : ni effet, ni frottement de l'air.
