# Auditoría automática de horarios, líneas y estaciones

**Generado:** 2026-12-25T19:55:23.353164+01:00  
**Lote:** \`58ff01d43b9d4780edf4\`  
**Días publicados:** 15; 2026-12-24 a 2027-01-07  
**Instancias de tren:** 18277

La presencia de una parada no acredita servicio comercial ni cobertura íntegra.
Las horas son programadas; no se usan feeds de terceros en este informe.

| Línea | Est. inventario | Con horarios | Sin horarios | Tren | Bus | Modo no confirmado | Servicios con 2 paradas |
|---|---:|---:|---:|---:|---:|---:|---:|
| R1 | 31 | 27 | 4 | 2191 | 0 | 0 | 0 |
| R2 | 14 | 14 | 0 | 381 | 0 | 0 | 0 |
| R2N | 22 | 22 | 0 | 1005 | 0 | 0 | 0 |
| R2S | 17 | 17 | 0 | 1865 | 0 | 0 | 0 |
| R3 | 35 | 28 | 7 | 526 | 6645 | 0 | 3255 |
| R4 | 40 | 40 | 0 | 2041 | 8 | 0 | 28 |
| R7 | 7 | 5 | 2 | 65 | 0 | 0 | 0 |
| R8 | 9 | 9 | 0 | 481 | 0 | 0 | 0 |
| RG1 | 44 | 18 | 26 | 136 | 0 | 0 | 0 |
| RT1 | 6 | 6 | 0 | 143 | 0 | 0 | 0 |
| RT2 | 7 | 2 | 5 | 240 | 0 | 0 | 240 |
| RL3 | 9 | 9 | 0 | 124 | 0 | 0 | 0 |
| RL4 | 18 | 16 | 2 | 150 | 0 | 0 | 0 |
| R11 | 28 | 27 | 1 | 614 | 0 | 0 | 0 |
| R13 | 21 | 21 | 0 | 271 | 336 | 0 | 0 |
| R14 | 23 | 23 | 0 | 76 | 0 | 0 | 0 |
| R15 | 20 | 20 | 0 | 530 | 0 | 0 | 0 |
| R16 | 18 | 18 | 0 | 359 | 0 | 0 | 15 |
| R17 | 9 | 9 | 0 | 90 | 0 | 0 | 0 |

## Estaciones sin horarios estructurados

**R1**: Cornellà, Molins de Rei, Sant Feliu de Llobregat, Sant Joan Despí

**R3**: Barcelona Arc de Triomf, Barcelona La Sagrera-Meridiana, Barcelona Torre Baró-Vallbona, Barcelona-Plaça de Catalunya, Barcelona-Sants, L'Hospitalet de Llobregat, La Tor de Querol-Enveig

**R7**: Barcelona Torre Baró-Vallbona, Barcelona-Fabra i Puig

**RG1**: Arenys de Mar, Badalona, Barcelona Arc de Triomf, Barcelona El Clot, Barcelona-Plaça de Catalunya, Barcelona-Sants, Blanes, Cabrera de Mar-Vilassar de Mar, Caldes d'Estrac, Calella, Canet de Mar, El Masnou, L'Hospitalet de Llobregat, Malgrat de Mar, Mataró, Montgat, Montgat-Nord, Ocata, Pineda de Mar, Premià de Mar, Sant Adrià de Besòs, Sant Andreu de Llavaneres, Sant Pol de Mar, Santa Susanna, Tordera, Vilassar de Mar

**RT2**: Altafulla-Tamarit, El Vendrell, L'Arboç, Sant Vicenç de Calders, Torredembarra

**RL4**: Sant Vicenç de Castellet, Terrassa Estació del Nord

**R11**: Cerbère

## Horarios fuera del inventario comercial

**R2**: Sant Vicenç de Calders (71600), Calafell (71601), Segur de Calafell (71602), Cunit (71603), Cubelles (71604), Vilanova i la Geltrú (71700), Sitges (71701), Garraf (71703), Platja de Castelldefels (71704), Aeroport (72400), Cardedeu (79101), Llinars del Vallès (79102), Palautordera (79103), Sant Celoni (79104), Gualba (79105), Riells i Viabrea-Breda (79106), Hostalric (79107), Les Franqueses-Granollers Nord (79109), Maçanet-Massanes (79200), Barcelona-Estació de França (79400)

**R4**: Rajadell (78506)

**R15**: Fabara (71206), Nonaspe (71207), Faió-La Pobla de Massaluca (71208)

## Interpretación

El CSV incluye cada combinación línea-estación y sus recuentos, incluso cuando son cero.
El JSON incluye el detalle por fecha, fuente y estación.
No deducir horario, cancelación ni retraso a partir de una estación sin datos.
