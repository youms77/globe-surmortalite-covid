[English version](README.en.md)

# Globe de la surmortalité liée au Covid-19

## Présentation

Cette application représente, pour 164 pays, la surmortalité estimée pour 100 000 habitants, son rapport aux décès déclarés et le cumul des cas déclarés au 31 août 2022. Elle a été réalisée pour une séance du Club DataTech consacrée à la statistique spatiale.

L'utilisateur choisit la matrice de voisinage et lit l'indice de Moran correspondant, ce qui montre l'influence de la définition du voisinage sur la mesure de l'autocorrélation spatiale.

## Contenu

- Globe et planisphère interactifs
- Choix du voisinage : contiguïté, plus proches voisins, distance, liaisons aériennes ou déplacements estimés
- Indice de Moran global
- Fiche de chaque pays et de ses voisins

## Consultation

- [Ouvrir l'application](https://youms77.github.io/globe-surmortalite-covid/)

## Sources

| Donnée | Source |
|---|---|
| Cas déclarés | Google COVID-19 Open Data, <https://health.google.com/covid-19/open-data/> |
| Surmortalité estimée | The Economist, modèle global de surmortalité |
| Liaisons aériennes directes | OpenFlights, <https://github.com/jpatokal/openflights>, licence ODbL |
| Déplacements estimés | Global Transnational Mobility Dataset (GTMD 2.0), millésime 2019, DOI 10.5281/zenodo.18496028 |
| Photos des capitales | Wikimédia Commons ; auteur et licence de chaque photo dans `photos/credits.csv` et dans la fiche du pays |
| Bibliothèques | globe.gl 2.45.3, d3 7.9.0 |

La surmortalité est estimée par un modèle ; la fiche de chaque pays en donne l'intervalle à 95 %. Les déplacements sont également des estimations et non un décompte de passagers.

Les données restent la propriété de leurs producteurs et sont soumises à leurs licences respectives.

## Auteur

YOUMBI BILLONG Joël, Club DataTech, ISSEA (Yaoundé).
