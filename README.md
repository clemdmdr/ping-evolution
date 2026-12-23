# Ping évolution

Le projet simule 60 IA qui apprennent à jouer au ping-pong, c'est-à-dire à renvoyer
une balle. Personne ne leur dit comment faire : elles partent de zéro.

![Le champion en bleu ciel, 7 autres IA, et une case par IA en haut](capture.png)

**Démo : https://clemdmdr.github.io/ping-evolution/**

JavaScript pur, sans bibliothèque. Pour lancer en local, ouvrir `index.html`.
Le mode Turbo permet de sauter vite à la génération 50.

## Comment elles apprennent

Chaque IA a 113 réglages, tirés au hasard au départ, qui décident comment elle
bouge sa raquette.

1. **Noter.** Les 60 IA jouent les 6 mêmes balles et reçoivent des points.
2. **Trier.** Les 5 meilleures sont gardées telles quelles. Les autres sont
   remplacées par des copies de bonnes IA, parfois un mélange de deux.
3. **Modifier.** Dans chaque copie, environ 4 % des réglages changent un peu, au
   hasard. C'est de là que viennent les nouvelles façons de jouer.
4. **Recommencer** avec cette nouvelle génération.

Une IA ne progresse donc jamais toute seule : c'est le groupe qui s'améliore.
Le hasard propose, la note choisit.

### Pourquoi donner des points à celles qui ratent ?

Si on ne comptait que les balles réussies, rien n'évoluerait : au début, presque
personne ne touche la balle, sauf chance extrême. Tout le monde aurait 0 et on ne
saurait pas qui garder.

| Résultat | Points |
|---|---|
| Balle ratée | jusqu'à 0,5, selon la distance à la raquette |
| Balle touchée avant le rebond (faute) | 0,5 |
| Balle touchée, mais dehors ou dans le filet | de 1 à 2 |
| Balle renvoyée sur la table | 3 |

### Ce que voit et décide une IA

Les réglages sont les poids d'un petit réseau de neurones : 7 entrées (position et
vitesse de la balle, état de la raquette), 10 neurones cachés et 3 sorties
(avancer, monter, incliner).

## Ce qu'on voit à l'écran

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

Projet d'initiation aux réseaux de neurones - Réalisé avec l'aide d'assistants IA
