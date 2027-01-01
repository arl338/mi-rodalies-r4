# Mi Rodalies Catalunya · V2.3.10

PWA gratuita para consultar horarios **programados** Renfe GTFS y contrastar observaciones operativas a través de Valfiguer y RadarDeTrenes. No confirma que un tren esté circulando.

## Precisión de datos

- Interpretación de `delay_s` en segundos y `delayMinutes` en minutos.
- Correspondencia `C4`/ `R4` y similares únicamente cuando consta el núcleo Catalunya o se consulta un panel de estación catalana.
- Avisos de otros núcleos (p.ej., Madrid) descartados; avisos de la línea elegida mostrados aunque no haya trenes en la franja.
- Transbordos afectados por retrasos etiquetados «Conexión en riesgo»; llegadas sin ETA comprobada siempre «programadas».
- Cambio de día, revalidación de catálogo, descarga del día de servicio anterior para horas GTFS mayores de 24 h, comprobación del mismo `batch_id` para catálogo y días.
- Conversión temporal según la regla oficial GTFS de mediodía menos doce horas, incluyendo cambios de horario.
- Auditoría de paradas GTFS original: `data/v2/source_audit.json`. Validación de salidas: `scripts/validate_generated.py`.

## Limitaciones demostradas de la fuente

El `stop_times.txt` de Renfe aporta **3.024 instancias R3 con solo dos paradas** durante el periodo auditado de 14 días. No se inventan estaciones ni horas intermedias. El GTFS incluye viajes etiquetados R2N/R2S y otras líneas sin sus correspondientes `stop_times` utilizables. La cobertura comercial completa de las 19 líneas no está garantizada; cada línea sin datos queda señalizada.

## Desarrollo y actualización

GitHub Actions ejecuta las pruebas JS y Python, audita el GTFS original, regenera los horarios y valida 15 ficheros diarios con una misma huella de lote.

- App: https://arl338.github.io/mi-rodalies-r4/
- CI: https://github.com/arl338/mi-rodalies-r4/actions/workflows/horario-renfe.yml

Datos: Renfe Data (CC BY 4.0), [Valfiguer](https://trenes.valfiguer.com/desarrolladores), [RadarDeTrenes](https://radardetrenes.com/docs) y referencia de líneas de [Generalitat de Catalunya](https://rodalies.gencat.cat/es/linies_estacions_i_trens/index.html). Información orientativa; consulta Renfe/Rodalies para decisiones de viaje.


## V2.1.0 · Inventario y PDF oficiales

- Se muestran 19 líneas y un inventario de referencia de 200 estaciones, cotejadas por identificador ADIF/GTFS cuando existe una equivalencia inequívoca. El catálogo generado puede contener estaciones adicionales GTFS; algunas entradas son referencia sin código ADIF verificado.
- Cada estación indica si dispone de alguna parada horaria GTFS. La pertenencia a la línea no implica trenes, circulación ni servicio vigente.
- Se enlaza el PDF oficial de cada línea desde el panel de auditoría y desde la búsqueda sin horarios GTFS. Estos documentos tienen calendarios y modificaciones; no se publican automáticamente como servicios estructurados.
- Los tableros operativos marcados `stale` no se consideran evidencia actual de estimación o cancelación.
- No se han generado horas ficticias ni reconstruido las 13 líneas con `stop_times` ausentes.


## V2.2.3 · Servicios R4 faltantes recuperados

La consulta por estación muestra las **horas programadas de paso por la estación de origen seleccionada**, no la hora de salida desde la cabecera ferroviaria. Para la R4 en sentido Manresa → Barcelona → Sant Vicenç se complementa el GTFS con el cuadro horario PDF oficial de Rodalies (laborables y fines de semana), extraído celda a celda y contrastado con horarios GTFS. Los servicios GTFS existentes no se eliminan, y los solapamientos se deduplican. Ejemplo validado para Terrassa Est → Plaça Catalunya, jueves 12/11/2026, 06:00–07:10: **06:03, 06:18, 06:33, 06:48, 06:55, 07:03**. Los tres nuevos servicios se presentan como horario programado hasta contar con observación operativa inequívoca. Para evitar asignaciones erróneas se impide vincular el tren R4 hacia Manresa de las 06:47 al R4 hacia Barcelona de las 06:48.

**Alcance:** la extracción PDF validada cubre el sentido indicado. El sentido contrario y las demás líneas siguen dependiendo de GTFS y de las alternativas ya integradas; no se certifica cobertura universal. Los cuadros publicados son teóricos, pueden variar por huelgas, obras y festivos, y su fuente/versión debe actualizarse cuando Rodalies publique cambios. Fuente: https://rodalies.gencat.cat/web/.content/02_Horaris/horaris/R4.pdf


## V2.3.1 — revisió de la R1 (12/11/2026)

La línia R1 s'ha contrastat amb les quatre taules del [quadre PDF oficial de Rodalies](https://rodalies.gencat.cat/web/.content/02_Horaris/horaris/R1.pdf): laborables i caps de setmana, en tots dos sentits. Les 328 circulacions de referència contenen **només hores de parada realment impreses**, sense interpolació. La quadrícula inclou **27 parades entre l'Hospitalet i Maçanet-Massanes**, no pas el tram Molins de Rei–l'Hospitalet, que figura a la descripció general de la R1 però no al quadre actual.

Les 123 circulacions GTFS de la instantània anterior van coincidir totes amb dues parades i hores del PDF. El GTFS renovat ja va aportar **190 circulacions laborables**, les mateixes 95 per sentit del PDF. El generador ara afegeix només els serveis PDF que faltin, i **mai elimina els trens GTFS existents**. Quan el GTFS torna a ser complet, n'afegeix zero i conserva els identificadors de tren, més útils per a les ETA.

L'usuari veu un avís específic si busca una de les quatre estacions sense horari R1 verificat en aquest quadre: Molins de Rei, Sant Feliu de Llobregat, Sant Joan Despí i Cornellà. L'absència de resultats no s'equipara a una cancel·lació.

**Validacions:** extracció de 95+95 serveis laborables i 69+69 de cap de setmana; 123/123 viatges GTFS verificats amb dues parades del PDF; reconstrucció de 190 serveis laborables sense duplicats; Chromium Android amb 42 sortides L'Hospitalet → Mataró entre les 06:00 i les 14:00 i identificació exacta dels 12 primers resultats. La informació és programada, no acredita la circulació real ni l'exactitud de les ETA. Els festius i les alteracions puntuals requereixen verificació addicional.


## V2.3.2 · RL3: Anglesola → Lleida i les nou parades oficials

La consulta **RL3, Anglesola → Lleida-Pirineus, 12/11/2026, 13:15–21:15** no mostrava cap tren tot i que les fonts publicades en confirmen dos de directes: **15:58→16:35 (15609)** i **19:31→20:08 (33541)**. Trenalia sí retornava dos horaris correctes, però l'aplicació depenia d'una resposta puntual de l'API per disposar de serveis RL3, perquè el GTFS Renfe actual no conté `stop_times` identificats com a RL3.

Aquesta versió incorpora al catàleg els **16 serveis RL3** del [PDF oficial de Rodalies vigent des del 6 de juliol de 2026](https://rodalies.gencat.cat/web/.content/02_Horaris/horaris/RL3RL4.pdf): 12 laborables (sis per sentit) i quatre de cap de setmana (dos per sentit). Es conserven els nou horaris de parada impresos, el número comercial de tren i el sentit. No s'afegeix cap recorregut RL4 a partir de les files RL3.

Les ETA continuen sent conservadores: per vincular una observació a un servei PDF, cal número, estació, línia i sentit coherent. Quan falta aquesta evidència, la sortida es manté com a **«Solo horario»**. Les alteracions, els dies festius i les vagues poden modificar els serveis efectius.

**Prova:** reconstrucció real amb GTFS auditat i Chromium Android amb les dues API externes simulades fora de servei: la consulta exacta d'Anglesola mostra **15:58 i 19:31** com a horari programat. La cobertura de la RL4 continua pendent de revisió específica, sense extreure conclusions de la RL3.


## V2.3.3 — corrections P0, 25/12/2026

- GTFS route IDs normalized; route_type 2=rail, 3=bus, unknown explicit. Replacement buses keep their timetable but never receive railway live evidence. Per-line mode counts are audited.
- R2 Nord/Sud recovered only by matching every published ordered station/time cell in the dated 22/12–06/01 official PDF to a unique rail GTFS trip (arrival or departure within 120s). Original identity and GTFS clocks retained; ambiguous or out-of-period rows keep generic R2.
- Shared official holiday templates for 1 and 6 January; dated Christmas R1 source and documented Dec25 exceptions; four exact R11 holiday rows; R7 bus suspension through Jan6. No assumed exact Dec31/Jan1 early/late suppression.
- All time data are planned. For holiday exceptional first/last trains or unclassified branch, consult operator/date-specific planner.

## V2.3.4 — fiabilidad, contraste y cobertura (25/12/2026)

- **Horario programado:** se cotejan los trayectos directos de los días civiles consultados, por código de estaciones, fecha, sentido, línea, número cuando está disponible y horas de salida/llegada. Se distingue coincidencia exacta/compatible, coincidencia por horas sin identidad acreditada, discrepancia, ambigüedad y fuente no disponible/parcial. La discrepancia no modifica automáticamente el horario oficial ni significa retraso, y un candidato ambiguo no se añade como tren confirmado. Los ramales R2 conservan la evidencia del cuadro fechado, no se asignan por inferencia geográfica.
- **Circulación/ETA:** requerimos identidad única, fecha, ruta y eventos coherentes, antigüedad comprobada y ausencia de marcas de dato obsoleto. Se mantienen separadas las predicciones de salida de las actualizaciones de llegada y las posiciones; se rechazan retrasos posteriores a la estación de embarque y cancelaciones sin fecha y evidencia actual. Los avisos de línea son informativos, no una cancelación individual.
- **Fuentes operativas:** Valfiguer y RadarDeTrenes (posibles fuentes originales compartidas); Renfe GTFS-Realtime directo en una captura diagnóstica del lote, con marcas de tiempo originales y expiración estricta (90 s posición, 180 s actualización/aviso). La API oficial no ofrece CORS para la PWA de GitHub Pages; el muestreo diario no es un servicio de tiempo real continuo y pasado ese límite no se usa como evidencia actual. Sin servidor ni proxy de terceros. La disponibilidad de la captura no acredita circulación.
- **Cobertura:** el workflow diario genera `data/v2/quality.json`, `schedule_comparison.json` y `realtime.json` del mismo lote; contrastes de PDF y GTFS en cada generación, muestra externa de origen/destino ambos sentidos en las 19 líneas (limitada en número y duración, rotada para evitar sesgos). El indicador de línea/estación/fecha civil contabiliza presencia de llamadas y distingue fuentes y modos; no mide puntualidad ni garantiza exhaustividad. Se incluyen estados de origen, ausencia y regresiones. No se convierte indisponibilidad de la API en ausencia de servicio, ni se afirma independencia entre publicadores que reutilizan Renfe.
- **Prueba reproducible del 25/12/2026** sobre el lote `8bc69f7914bf024e9005` para el día 28/12: 38 consultas direccionales representativas, 36 comparaciones utilizables y 2 vacías de R7 (suspendida). 740 servicios ferroviarios con número concordante y salida, llegada y número de paradas intermedias exactos; 29 filas corresponden a servicios no ferroviarios del GTFS. 557 filas impresas de cuadros revisados de Generalitat, 488 correspondencias únicas (hasta 120 s por parada), 69 pendientes: 29 con otro número pero mismas llamadas/horas, 13 con mismo número y distinto recorrido/horas/modo, 27 sin asociación única. No implica vigencia de plantillas antiguas, cobertura de todas las parejas ni independencia estadística. En el lote completo, 4.289 de 5.292 combinaciones de línea-estación-fecha con llamadas programadas; el 81,05% es cobertura, no fiabilidad del servicio. R7 permanece suspendida y su inventario no certifica circulación.

Ejecución manual de contraste con un catálogo válido (Madrid):

```sh
python scripts/compare_schedule_sources.py --data-dir data/v2 --date YYYY-MM-DD --out /tmp/rodalies-comparison.json --fetch-trenalia
python scripts/snapshot_realtime.py --data-dir data/v2 --output /tmp/rodalies-realtime.json
python -m unittest discover -s tests -p 'test_[!u]*.py' -q
node tests/test_reliability.cjs
node tests/test_realtime_evidence.cjs
node tests/test_alert_freshness.cjs
```


## V2.3.5 — Correcciones de cierre, 25/12/2026

- **RL4**: Renfe publica Manresa–Rajadell con etiqueta R4 y la continuación RL4 con el mismo número. Solo se unen franjas del mismo día, modo ferroviario, número y parada común exacta, cuando toda la secuencia y horas de salida coinciden con la fila del PDF oficial RL3/RL4. Se conserva el identificador original RL4, las horas GTFS y el identificador del fragmento como evidencia documental (no como identificador alternativo de circulación). Se recuperaron 61 llamadas de Manresa en el lote auditado.
- **R3 y R11**: los terminales fronterizos La Tor de Querol–Enveig (77310, R3) y Cerbère (79316, R11) se aceptan mediante correspondencias exactas de código/nombre/línea. La regla de exclusión geográfica se conserva para el resto. Se recuperaron 123 y 77 llamadas GTFS, respectivamente.
- Contraste local frente al lote 58ff01d43b9d4780edf4: 18.277 servicios programados, 19 líneas, 203 estaciones, 261 llamadas recuperadas y ninguna llamada anterior perdida. La cobertura de inventario pasó de 4.289 a 4.317 de 5.292 combinaciones línea-estación-fecha; es cobertura, no puntualidad. El 28/12/2026 Manresa–Lleida vuelve a mostrar 5 servicios; los trayectos habituales R4 no cambian.
- Pruebas de regresión: uniones ambiguas, fechas/números/modos incompatibles, diferenciales de tiempo y estaciones fronterizas fuera de la lista explícita nunca se completan por inferencia.


## V2.3.6 — Sincronización de publicación, 25/12/2026

Durante la verificación de V2.3.5 se observó en un navegador que GitHub Raw devolvía el catálogo anterior y los horarios del nuevo lote, mientras GitHub Pages ya disponía de la publicación completa. La app rechazó esa mezcla como era debido. Ahora coteja ambos catálogos, toma el más reciente verificable y prefiere su origen; los ficheros diarios, de calidad y de diagnóstico directo prueban el mismo identificador de lote incluso cuando se recuperan desde otro origen. Nunca se retrocede a un catálogo anterior en una sesión abierta. Si no puede obtenerse un lote coherente, se mantiene el error explícito; no se muestran datos mezclados.

## V2.3.7 — Normalización y control preventivo de fuentes

- Identificadores opacos para GTFS, códigos ADIF exactos y alias verificados. Los conflictos no se resuelven por similitud ni por disponibilidad.
- Tablas GTFS con encabezados mínimos, codificación UTF-8 estricta y distinción entre ausencia y formato inválido; fecha Madrid fijada para auditoría y generación.
- Excepciones de calendario contradictorias se excluyen y se registran; controles de cronología y duplicados incompatibles.
- Todos los adaptadores PDF aplican comprobación común de llamadas ordenadas. Coincidencias parciales o ambiguas no son pruebas de cobertura completa; se registran, sin duplicar ni inventar servicios.
- Referencias PDF inválidas se aíslan; conserva los servicios GTFS válidos. La desaparición masiva o total no explicada de una línea/fecha se bloquea, y los cambios de cobertura por estación, modo y sentido de circulación quedan en diagnóstico.
- Validación estricta de números, fechas y marcas temporales en fuentes operativas. Las muestras externas se prueban aparte de las regresiones reproducibles; no son prueba de circulación.
- La pantalla de calidad indica inconsistencias de normalización. Un aviso no demuestra cancelación. Las referencias sin vigencia confirmada siguen identificadas como tales.

## V2.3.8 — Vigencia documental y corroboración por fecha

- El lote de horarios vincula las huellas SHA-256 observadas de los PDF oficiales con la fecha Madrid; la ejecución de recuperación compara las huellas incluso si el GTFS es del día. Un cambio o una fuente no comprobable queda visible, no se promueve a referencia validada.
- Un tren exclusivo de PDF requiere huella revisada, vigente y verificación independiente de todas las paradas/horas para la **fecha concreta** en el planificador oficial (registro `pdf_dated_confirmations.json`). Las referencias históricas, compartidas o navideñas no acreditan automáticamente otra fecha ni otra línea. Los servicios no confirmados quedan en el diagnóstico, no como salidas activas ni cancelaciones. Los recorridos GTFS originales y la unión de fragmentos RL4 con identidad y relojes GTFS exactos permanecen intactos.
- El contraste Generalitat separa referencias de huella actual de plantillas pendientes; R2 conserva exclusivamente GTFS, con clasificación de ramas únicamente a partir del documento válido actualmente comprobado.
- El 29/12/2026 se detectaron cuatro URL habituales sustituidas por PDF de Navidad. Se documentan huellas y diferencias sin aprobar la importación de nuevos horarios.


## V2.3.9 — Prevención del proceso de actualización

- Cada intento de actualización descarga una vez el ZIP original de Renfe y verifica su SHA-256 antes de omitir una regeneración; también compara huellas PDF. El segundo intento diario deja de asumir que el GTFS no ha cambiado.
- Las fuentes temporales se monitorizan solo durante su vigencia declarada. Se documenta el vencimiento y se exige revisar el sucesor; la auditoría R2 no descarga un cuadro histórico como vigente.
- Las descargas de PDFs se reintentan de forma limitada y paralela; los cambios reales no se silencian: revisión nueva, revisión pendiente conocida y fallo técnico continúan siendo estados distintos.
- La validación estricta de producción exige auditoría original, fechas, ámbito y huella PDF coherentes y prueba R2 por fecha. Debe conservarse la evidencia, incluidos resultados no disponibles.
- Una coincidencia con una plantilla histórica se identifica como tal; la unión estructural RL4 de fragmentos GTFS no constituye prueba de vigencia de un PDF. Se preservan horarios, estaciones, identidad y cronología.


## V2.3.10 — Aviso temporal R3

- Del 1 al 3 de enero de 2027, un aviso oficial limita los desplazamientos locales La Garriga–Vic–Ripoll–Puigcerdà a trenes de 06:00 a 21:00 (hora peninsular). GTFS aún clasifica como bus la salida del 2 de enero La Garriga 07:45–Vic 08:39, cuyas horas también aparecen en el planificador oficial.
- Se muestra una advertencia en la consulta y en las tarjetas de autobús afectadas, sin eliminar horarios, atribuir cancelaciones ni extender la alerta a servicios fuera de esa franja, fecha o tramo. Fuente: https://rodalies.gencat.cat/ca/detalls/article/12_31_Reajust_R3.
