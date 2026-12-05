# Vocabulario de Aprender → Herramientas

Catálogo completo del snapshot local `www/data/tools/vocabs.json`: **12 grupos,
32 temas y 690 entradas**. El archivo coincide byte a byte con
`../../../content/data/vocabs.json` en la fecha de preparación. La huella del
snapshot está registrada en `catalog.json`.

El componente `www/js/pages/reference.js`, método `renderVocabsToolHtml`, muestra
imágenes **por palabra**, no portadas por tema. Este catálogo prepara las imágenes
para esos espacios reales de la app.

- 406 entradas tienen una URL de imagen de stock. Se inventaría la URL; no se ha
  comprobado que todas respondan ni se ha descargado la colección remota.
- 264 entradas no tienen imagen ni muestra de color.
- 20 entradas son colores que ya se representan con muestras de color. Se propone
  conservarlas: un generador no es adecuado para enseñar colores exactos.
- 670 entradas son candidatas a ilustración local. Solo se generan **10 muestras**
  en esta fase, todas pendientes de aprobación.

## Archivos

- `catalog-review.html`: catálogo buscable por palabra, significado y tema.
- `catalog.json`: IDs originales, etiquetas originales, significado propuesto,
  URL anterior, escena, prompt completo y advertencias por entrada.
- `catalog.csv`: la misma planificación editorial en formato tabular.
- `sample-plan.json`: comandos exactos de las diez muestras.
- `outputs/sample-02/index.html`: galería de las diez muestras seleccionadas;
  combina ocho originales de `sample-01` con dos variantes de `sample-02`.
- `outputs/sample-02/contact-sheet.jpg`: comparativa visual de esa selección.
- `outputs/sample-01/`: diez originales, conservados sin sustituir sus PNG.
- `visual-review.json`: observaciones visuales de las diez muestras. La doctora
  (encuadre con paciente recortado) y la tos (mano junto a la boca, no el codo
  solicitado) quedan expresamente pendientes de otra variante antes de publicar.
- `sample-02-plan.json`: comandos de las dos variantes, doctora y tos, para
  eliminar los auriculares heredados de la referencia y mejorar el gesto.
- `outputs/sample-01/*.run.json`: parámetros, versión del modelo y referencia,
  tiempos, estado de ejecución y huella de cada PNG. Estos registros reflejan la
  ejecución; `generation_status` del catálogo representa el plan inicial.

## Decisiones editoriales

Se conservan los IDs, los nombres originales y las traducciones originales. Las
18 propuestas editoriales están separadas; **no cambian el contenido ni los audios
de la app**. Destacan `steel → acero`, `bedside table → mesita de noche`,
`crayfish → cangrejo de río` y la distinción entre pan de trigo y pan integral.
También se propone corregir erratas como `cinammon`, `tumeric`, `refridgerator`
y `photogragh`.

Hay cinco entradas cuyo sentido debe resolverse antes de producir en serie
(`production_gate: resolve-meaning-first`): alligator, steel, cable car/funicular,
crayfish y wheat bread. Las restantes correcciones también necesitan revisión
editorial; no se aplican automáticamente.

Las escenas separan animales vivos de carne como alimento, buceo con tubo de
submarinismo y salto de trampolín, estómago interno de barriga externa, e instrumentos
o utensilios de forma parecida. No se reutiliza una imagen solo por coincidir el
nombre inglés: `rabbit` en carne y `rabbit` en animales tienen sentidos distintos.

Se señalan las especies botánicas y marinas, anatomía, estructura de instrumentos,
materiales, bebidas alcohólicas y salud para revisión específica. Las enfermedades
sin aspecto externo inequívoco reciben una escena sanitaria contextual y la marca
`sin-representación-visual-específica`; esa escena no define ni identifica una
enfermedad. Las palabras siguen necesitando su texto. Las ilustraciones de salud
y anatomía requieren revisión antes de su uso didáctico.

## Estilo y ejecución local

Se reutilizan sin modificar `../style-lock.json`, `../reference-512.png`, el mismo
snapshot de FLUX.2 Klein 4B y el entorno MFLUX/MLX ya instalado. Cuantización de
4 bits, float16, 512 × 512, 4 pasos, semilla 42 y modo low-RAM. El prompt conserva
el estilo 3D redondeado, el fondo blanco y la iluminación de las imágenes aprobadas;
se aclara que los colores naturales de animales, plantas y alimentos prevalecen
sobre los acentos azules y naranjas.

Desde la raíz de `speakapp`:

```sh
local-illustrations/.venv/bin/python local-illustrations/vocabulary/build_catalog.py
local-illustrations/.venv/bin/python local-illustrations/vocabulary/generate_samples.py --plan
local-illustrations/.venv/bin/python local-illustrations/vocabulary/generate_samples.py --run sample-03
```

La generación utiliza Metal en este Mac y los pesos ya descargados, con
`HF_HUB_OFFLINE=1`. No envía las imágenes ni los prompts a un servicio remoto.
Se ejecuta un proceso por imagen y se conserva la trazabilidad. Los archivos
completos se omiten al reanudar únicamente si su prompt y huella coinciden. Para
variantes usar un nombre de ejecución nuevo; no sobrescribir los originales.
Se puede limitar a muestras concretas con `--ids 307 590`. Las galerías de variantes
reutilizan las imágenes originales de `sample-01` para los IDs no regenerados y
muestran el prompt real guardado junto a cada imagen, no un prompt posterior.

Esta carpeta no cambia recursos de `www`, versiones nativas, el dashboard de
revisión ni el servidor. Las 12 imágenes previamente aprobadas y la colección de
159 palabras quedan intactas. Tras revisar estas muestras, habrá que resolver
las ambigüedades, elegir qué imágenes producir y preparar la revisión de la colección.

## Prueba de transparencia

`outputs/transparency-01/index.html` compara queso, roble y bicicleta sobre
cuadrícula, fondo claro, oscuro y azul o un color personalizado. Permite mostrar
el original, el recorte sin sombra, el recorte con sombra y las máscaras, con
ampliación de hasta el 400 %. `comparison.jpg` muestra la comparativa general y
`edge-details.jpg` los bordes ampliados sin interpolación.

La prueba se realiza enteramente en este Mac: `extract_foreground.swift` usa el
modelo de segmentación de Apple Vision incluido en macOS, y
`prepare_transparency.py` refina la máscara, descontamina los bordes del blanco y
estima una sombra neutra semitransparente a partir del fondo original. No se
regenera ni se envía la ilustración a un servicio remoto. Los PNG originales se
conservan; `manifest.json` registra sus huellas y las de los nuevos recortes.

Apple Vision conserva el plato blanco, pero rellena los interiores de las ruedas
de la bicicleta. Esta prueba incluye un ajuste específico para quitar el blanco
en las ruedas y conservar los radios. **Ese ajuste no está generalizado ni validado
para las otras 670 imágenes.** Las sombras son una estimación a partir del fondo
claro, no una recuperación exacta de la iluminación original. Los recortes quedan
pendientes de revisión; en particular, revisar los radios al ampliar y evitar
aplicar un umbral de blanco indiscriminado a objetos blancos o transparentes.

Se exportan PNG RGBA y WebP sin pérdida con el mismo canal alfa y los mismos
colores en los píxeles visibles. Hay variantes `-transparent` y `-soft-shadow`.
El fondo de cuadrícula pertenece a la previsualización, no al archivo recortado.

Para repetir la prueba desde la raíz de `speakapp`, compilar el extractor con
`swiftc`, ejecutar el binario con cada PNG original y su destino `-mask.png`, y
ejecutar `prepare_transparency.py` con el Python del entorno existente. Apple
Vision requiere acceso al motor neuronal del Mac; un entorno restringido puede
impedir que se cargue el modelo. No se han instalado nuevos modelos ni dependencias.

La segunda prueba, `outputs/transparency-02`, contiene las diez muestras. Conserva
la primera prueba y los originales. Se ha añadido un tratamiento separado para
los radios grises finos de la bicicleta, evitando tomar su color de los bordes
azules o naranjas, y se ha protegido la almohada blanca de la cama con una región
de máscara específica. Las sombras se suavizan para reducir discontinuidades del
fondo original. Estos ajustes son específicos de las muestras y requieren revisión.

`content/scripts/prepare-vocabulary-image-review.py` importa la selección a una
colección independiente del dashboard, **Vocabulario · 10 muestras transparentes**.
Incluye original, recorte sin sombra y sombra suave; los estados y comentarios
están separados de las 159 imágenes anteriores. La doctora y la tos conservan sus
advertencias y no se han regenerado como parte de esta prueba de transparencia.

## Corrección de doctora y tos

`selection-current.json` es la selección vigente y conserva los paths anteriores.
La doctora procede de `outputs/sample-04`: una sola figura completa, manos vacías,
bata blanca y estetoscopio. La tos procede de `outputs/sample-05`: se añade la guía
local `cough-pose-guide.png` como segunda referencia de postura, manteniendo la
referencia de estilo original. El registro `.run.json` incluye el prompt exacto y
la huella de esa guía. Los intentos anteriores se conservan para trazabilidad.

`outputs/transparency-03` contiene los recortes corregidos. Las otras ocho muestras
se copian sin alterar sus bytes desde `transparency-02`. El recorte de la doctora
preserva la bata blanca y abre el pequeño hueco entre las piernas. El importador
del dashboard utiliza ahora esta ejecución; las nuevas versiones quedan pendientes
de aprobación humana. Las observaciones anteriores están en
`visual-review.before-corrections.json`.

La revisión humana detectó brazos invertidos en la tos de `sample-05`. Se conserva
el intento y se descarta para publicación. La selección vigente usa `sample-10`,
con la silueta de dos brazos continuos de `sample-08` y una corrección local y
enmascarada de la boca a partir de `sample-09`. No se reutiliza la mano adicional
que apareció en ese intento. El `.run.json` registra ambas fuentes, huellas,
región y máscara del retoque. `anatomy-correction-audit.json` resume los descartes.

`transparency-04` vuelve a recortar solo la tos y copia las otras nueve imágenes,
incluida la doctora corregida, sin modificar sus bytes desde `transparency-03`.
El importador del dashboard utiliza esta selección y mantiene la nueva tos
pendiente de revisión humana.

La revisora también descartó los brazos de `sample-08` y `sample-10`, que no
llegaron al dashboard. La nueva propuesta es frontal: `sample-13`, basada en la
generación frontal `sample-11` y una corrección local del color de la mano. Se
simplifica a toser cubriéndose la boca con una mano; no se presenta como tos en
el codo. Ambos hombros y los dos brazos quedan visibles. `transparency-05`
recorta solo esta imagen y conserva las otras nueve desde `transparency-03`.
El importador rechaza candidatas marcadas como descartadas por la revisora y
recortes que no correspondan a la selección vigente.

`transparency-06` corrige solo el ojo: la esclerótica y los reflejos internos se
conservan opacos con los colores y el sombreado del original. Se rellenan los
huecos interiores de su máscara sin eliminar la transparencia exterior. Se ha
verificado alfa 255 en 10.412 píxeles de esclerótica y reflejos, y se conservan
sin cambios los medios de las otras nueve muestras desde `transparency-05`.

## Colección completa: 660 nuevas y 10 conservadas

`full-scenes.txt` contiene una descripción concreta para cada una de las 660
entradas pendientes: formas, colores naturales, anatomía y sentido contextual.
Se mantienen las 20 muestras de color sin generación. Las cinco propuestas con
ambigüedad semántica se generan con el significado preferido del catálogo y se
marcan expresamente para revisión; no se cambian datos ni audios de la app.

La ejecución vigente es `outputs/full-02`. Su `generation-plan.json` conserva
prompts completos, hashes de catálogo, escenas, referencia, modelo y parámetros.
`preserved-samples.json` fija las huellas de las 10 muestras actuales y de todas
sus variantes en el dashboard, incluida la tos frontal y la esclerótica opaca.
Se excluyen esos diez IDs de la generación. `full-01` conserva un ensayo inicial
descartado porque las instrucciones genéricas confundían algunos mariscos con peces.

Desde la raíz de `speakapp`, ejecutar en dos terminales:

```sh
local-illustrations/.venv/bin/python local-illustrations/vocabulary/generate_full.py --cli-only
local-illustrations/.venv/bin/python local-illustrations/vocabulary/prepare_full_transparency.py --watch
```

La generación utiliza un proceso aislado de MFLUX por imagen para contener la
memoria en este Mac, con los mismos pesos locales, referencia, cuantización de
4 bits, float16, 512 × 512, cuatro pasos y semilla 42. El modo sin red está
activado. Un proceso temporal `caffeinate` evita el reposo por inactividad mientras
dura la generación. Las imágenes terminadas solo se reutilizan si coinciden
prompt y hash; cada original conserva su `.run.json` y registro de generación.

El recorte local usa Apple Vision, protección de superficies blancas y tratamiento
de espacios entre piezas finas. Conserva el original y exporta PNG y WebP RGBA con
y sin sombra. Si Vision no encuentra objeto, se registra el recorte de respaldo
con prioridad de revisión. Un fallo de imagen o recorte queda registrado y debe
repararse antes de preparar la colección completa. Los recortes y controles están
en `outputs/full-02/transparent`, con hojas de contacto por tema.

`full-visual-review.json` recoge observaciones concretas de la inspección visual.
La generación no garantiza identificación de especies, anatomía ni detalles de
instrumentos; esos casos se marcan para revisión. El importador del dashboard
exige las 660 salidas y valida las huellas de las muestras conservadas. No se
incorporan recursos a `www` ni a las versiones nativas como parte de esta fase.
