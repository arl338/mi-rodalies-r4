# Auditoría automática de horarios, líneas y estaciones

**Generado:** 2026-12-29T13:40:15.158007+01:00  
**Lote:** \`0d7eaba4c2c8eb5a062e\`  
**Días publicados:** 15; 2026-12-28 a 2027-01-11  
**Instancias de tren:** 18836

La presencia de una parada no acredita servicio comercial ni cobertura íntegra.
Las horas son programadas; no se usan feeds de terceros en este informe.

| Línea | Est. inventario | Con horarios | Sin horarios | Tren | Bus | Modo no confirmado | Servicios con 2 paradas |
|---|---:|---:|---:|---:|---:|---:|---:|
| R1 | 31 | 27 | 4 | 2324 | 0 | 0 | 0 |
| R2 | 14 | 14 | 0 | 1308 | 0 | 0 | 0 |
| R2N | 22 | 22 | 0 | 728 | 0 | 0 | 0 |
| R2S | 17 | 17 | 0 | 1342 | 0 | 0 | 0 |
| R3 | 35 | 29 | 6 | 510 | 6645 | 0 | 3240 |
| R4 | 40 | 40 | 0 | 2076 | 9 | 0 | 24 |
| R7 | 7 | 5 | 2 | 261 | 0 | 0 | 0 |
| R8 | 9 | 9 | 0 | 483 | 0 | 0 | 0 |
| RG1 | 44 | 18 | 26 | 153 | 0 | 0 | 0 |
| RT1 | 6 | 6 | 0 | 144 | 0 | 0 | 0 |
| RT2 | 7 | 2 | 5 | 240 | 0 | 0 | 240 |
| RL3 | 9 | 9 | 0 | 132 | 0 | 0 | 0 |
| RL4 | 18 | 16 | 2 | 150 | 0 | 0 | 0 |
| R11 | 28 | 28 | 0 | 625 | 0 | 0 | 0 |
| R13 | 21 | 21 | 0 | 283 | 360 | 0 | 0 |
| R14 | 23 | 12 | 11 | 78 | 0 | 0 | 0 |
| R15 | 20 | 20 | 0 | 535 | 0 | 0 | 0 |
| R16 | 18 | 18 | 0 | 360 | 0 | 0 | 15 |
| R17 | 9 | 9 | 0 | 90 | 0 | 0 | 0 |

## Estaciones sin horarios estructurados

**R1**: Cornellà, Molins de Rei, Sant Feliu de Llobregat, Sant Joan Despí

**R3**: Barcelona Arc de Triomf, Barcelona La Sagrera-Meridiana, Barcelona Torre Baró-Vallbona, Barcelona-Plaça de Catalunya, Barcelona-Sants, L'Hospitalet de Llobregat

**R7**: Barcelona Torre Baró-Vallbona, Barcelona-Fabra i Puig

**RG1**: Arenys de Mar, Badalona, Barcelona Arc de Triomf, Barcelona El Clot, Barcelona-Plaça de Catalunya, Barcelona-Sants, Blanes, Cabrera de Mar-Vilassar de Mar, Caldes d'Estrac, Calella, Canet de Mar, El Masnou, L'Hospitalet de Llobregat, Malgrat de Mar, Mataró, Montgat, Montgat-Nord, Ocata, Pineda de Mar, Premià de Mar, Sant Adrià de Besòs, Sant Andreu de Llavaneres, Sant Pol de Mar, Santa Susanna, Tordera, Vilassar de Mar

**RT2**: Altafulla-Tamarit, El Vendrell, L'Arboç, Sant Vicenç de Calders, Torredembarra

**RL4**: Sant Vicenç de Castellet, Terrassa Estació del Nord

**R14**: Juneda, L'Espluga de Francolí, La Floresta, La Riba, Les Borges Blanques, Lleida-Pirineus, Montblanc, Puigverd de Lleida-Artesa de Lleida, Vilaverd, Vimbodí i Poblet, Vinaixa

## Horarios fuera del inventario comercial

**R2**: Sant Vicenç de Calders (71600), Calafell (71601), Segur de Calafell (71602), Cunit (71603), Cubelles (71604), Vilanova i la Geltrú (71700), Sitges (71701), Garraf (71703), Platja de Castelldefels (71704), Aeroport (72400), Cardedeu (79101), Llinars del Vallès (79102), Palautordera (79103), Sant Celoni (79104), Gualba (79105), Riells i Viabrea-Breda (79106), Hostalric (79107), Les Franqueses-Granollers Nord (79109), Maçanet-Massanes (79200), Barcelona-Estació de França (79400)

**R4**: Rajadell (78506)

**R15**: Fabara (71206), Nonaspe (71207), Faió-La Pobla de Massaluca (71208)

## Interpretación

El CSV incluye cada combinación línea-estación y sus recuentos, incluso cuando son cero.
El JSON incluye el detalle por fecha, fuente y estación.
No deducir horario, cancelación ni retraso a partir de una estación sin datos.
