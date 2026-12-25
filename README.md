[English version](README.en.md)

# Globe de la surmortalité Covid-19

Globe et planisphère interactifs, réalisés pour le Club DataTech (ISSEA, Yaoundé), séance « Statistiques spatiales ».

**Voir la page : <https://youms77.github.io/globe-surmortalite-covid/>**

Pour 164 pays, la page montre :
- la surmortalité estimée pour 100 000 habitants ;
- le rapport entre surmortalité estimée et décès Covid déclarés ;
- les cas déclarés pour 100 000 habitants (cumul au 31/08/2022).

On peut choisir la matrice de voisinage (contiguïté, k plus proches voisins, distance, liaisons aériennes directes, déplacements estimés), lire l'indice de Moran global correspondant, et passer du globe au planisphère. Un clic sur un pays affiche sa fiche et ses voisins.

## Sources

| Donnée | Source |
|---|---|
| Cas déclarés | Google COVID-19 Open Data, <https://health.google.com/covid-19/open-data/> |
| Surmortalité estimée | The Economist, modèle global de surmortalité |
| Liaisons aériennes directes | OpenFlights, <https://github.com/jpatokal/openflights>, licence ODbL |
| Déplacements estimés | Global Transnational Mobility Dataset (GTMD 2.0), millésime 2019, DOI 10.5281/zenodo.18496028 |
| Photos des capitales | Wikimédia Commons ; auteur et licence de chaque photo dans `photos/credits.csv` et dans la fiche du pays |
| Bibliothèques | globe.gl 2.45.3, d3 7.9.0 |

Les déplacements estimés sont des estimations et non un comptage de passagers. La surmortalité est une estimation de modèle, avec un intervalle à 95 % affiché dans chaque fiche. L'indice de Moran mesure une ressemblance entre voisins, pas une cause.

Les données restent la propriété de leurs producteurs et sont soumises à leurs licences respectives.
