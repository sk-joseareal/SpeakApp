# Prueba local de ilustraciones con MFLUX

Entorno aislado para evaluar FLUX.2 Klein 4B en el MacBook Pro M1 Pro de 16 GB.
La generación usa la GPU Metal local. Solo la instalación y la descarga inicial
de los pesos requieren red; la imagen de referencia no se envía a un generador remoto.

## Catálogo completo preparado

Abrir `catalog-review.html` para revisar las **159 palabras**, sus traducciones,
notas de sentido, contexto de sesiones y descripciones visuales. Permite buscar por
palabra o sesión y filtrar pendientes, aprobadas, ajustes y apoyo textual.
La revisión conserva las 12 imágenes aprobadas y deja **147 pendientes**.

- `editorial-specs.txt`: decisiones editoriales; seis campos separados por `|`:
  palabra, significado, categoría, claridad, escena, nota. `-` en escena reutiliza
  las instrucciones exactas de una imagen aprobada.
- `catalog.json`: catálogo compilado, con contextos y prompts completos por palabra.
- `meaning-review.json`: 12 ajustes preparados y grupos de palabras confundibles.
- `style-lock.json`: referencia y muestras con SHA-256, versión del modelo y parámetros.
- `generation-plan.json`: los 147 comandos preparados, sin ejecutar generación.
- `generation-batches.json`: ocho lotes de hasta 24 imágenes, primero claridad alta,
  después media y finalmente las propuestas con apoyo textual.

Hay cuatro correcciones de traducción en contexto (`CAN`, `EAT`, `EXPLAIN`, `PLAY`),
dos normalizaciones gramaticales (`THANK`, `WANT`), tres precisiones o elecciones de
sentido (`ABOUT`, `GOING`, `OVER`) y tres ampliaciones (`THE`, `THESE`, `THEY`).
Las elecciones de sentido y los casos polisémicos se explican en cada entrada;
una frase que no contiene la palabra objetivo no se trata como prueba de su acepción.
Los cambios están preparados en el catálogo local; **no se han aplicado a los datos
de entrenamiento ni a sus audios**.

Las 147 pendientes se reparten en 56 de claridad alta, 62 de claridad media y
29 que necesitan apoyo textual. También se conserva la advertencia sobre `CAN`,
ya aprobada visualmente. Se preparan ilustraciones para todas, pero una imagen
de un concepto gramatical o abstracto no debe convertirse automáticamente en una
respuesta sin texto: por ejemplo, tener, mi, el/la, cómo, ayer o junio.

Desde esta carpeta, reconstruir el catálogo y comprobar el lote sin generar:

```sh
.venv/bin/python build_catalog.py
.venv/bin/python generate.py --catalog catalog.json --pending-only --run full-01 --plan generation-plan.json
```

Para iniciar las 147 pendientes (aproximadamente 62–63 minutos de cálculo,
antes de revisión y variantes):

```sh
.venv/bin/python generate.py --catalog catalog.json --pending-only --run full-01
```

O ejecutar solo un lote de hasta 24, con el mismo directorio para reanudar:

```sh
.venv/bin/python generate.py --catalog catalog.json --pending-only --batch batch-01 --run full-01
```

El catálogo completo usa **el snapshot local exacto del modelo** con modo sin red,
misma referencia, 4 bits, `float16`, 512 × 512, 4 pasos y semilla 42. Antes de
ejecutar se comprueban referencia, muestras, fuente de entrenamiento y versiones
de MFLUX/MLX. Se conservan los prompts exactos de las 12 aprobadas; las nuevas
escenas con el personaje incluyen sus colores y rasgos comunes.
La identidad exacta del personaje sigue necesitando revisión visual.

Una imagen existente solo se omite si su registro está completo y el prompt
coincide. Si cambian las instrucciones, usar otro nombre `--run`; no se sobrescribe
el resultado anterior. La galería reúne los nuevos resultados y las 12 aprobadas:

```sh
.venv/bin/python generate.py --catalog catalog.json --run full-01 --gallery-only
open outputs/full-01/index.html
```

El estado de la ejecución se conserva en los archivos `outputs/full-01/*.run.json`.
La generación no modifica las 12 muestras aprobadas ni los recursos de la app.

## Preparar la revisión de la colección generada

La ejecución `full-01` ha completado **147 imágenes nuevas**, conservando las **12
aprobadas**: 159 en total. Las nuevas suman 3.802,72 segundos de ejecución
(unos 63,4 minutos), con una mediana de 25,64 segundos por imagen.

- Galería completa: `outputs/full-01/index.html`.
- Revisión interactiva: `outputs/full-01/revision-companera/index.html`.
- Paquete para compartir manualmente: `outputs/full-01/revision-companera.zip`.
- Resumen y huellas de los archivos: `outputs/full-01/completion-summary.json`.

La preselección distingue 51 casos de prioridad alta: 30 conceptos con apoyo textual
recomendado (incluido `CAN`, cuya imagen ya estaba aprobada) y 21 casos adicionales
con observaciones visuales. Otros 49 tienen revisión semántica de prioridad media.
El filtro inicial «Dudosas» reúne ambos grupos, 100 imágenes. Esto no significa que
todas deban repetirse: la revisora decide aprobar, repetir o usar apoyo textual.
Las 147 nuevas comienzan con decisión pendiente. El catálogo original permanece
como registro de la cola preparada; el estado final está en el resumen de ejecución.

```sh
.venv/bin/python prepare_review.py --run full-01
```

Este comando verifica los PNG de 512 × 512, los prompts y la referencia de cada
imagen, y las huellas de las 12 aprobadas. Requiere que estén completas las 147 nuevas.
Produce hojas de contacto para inspección, un resumen de ejecución y el paquete
`outputs/full-01/revision-companera.zip` para compartir manualmente.

El paquete se descomprime y se abre mediante su `index.html`. Funciona sin conexión,
incluye toda la colección y permite filtrar las dudosas, añadir comentarios y exportar
o importar decisiones en JSON. Las 12 previamente aprobadas mantienen bloqueada su
selección; se les pueden añadir comentarios. Los archivos importados deben corresponder
al mismo catálogo y a las mismas imágenes. No se envía el paquete a ninguna persona
ni se aplican sus decisiones a la app automáticamente.

`visual-review.json` recoge las observaciones visuales de esta primera inspección.
Se combina con la revisión semántica del catálogo para priorizar dudas. Las imágenes
nuevas siguen pendientes de revisión humana, aunque no tengan una duda concreta marcada.

Durante la generación se pueden actualizar solo las hojas de contacto:

```sh
.venv/bin/python prepare_review.py --run full-01 --partial
```

## Preparar y ejecutar

Desde `speakapp/local-illustrations`:

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python generate.py --dry-run
.venv/bin/python generate.py --words pencil
.venv/bin/python generate.py
open outputs/trial-01/index.html
```

Requiere Apple Silicon y una sesión de macOS con acceso a Metal. Un proceso
restringido sin acceso a la GPU puede fallar con `No Metal device available`.
La instalación inicial en este Mac utiliza Python 3.13.7 y macOS 26.5.
Las versiones completas instaladas se guardan en `requirements.lock.txt`.

## Configuración

- Modelo: `black-forest-labs/FLUX.2-klein-4B`, licencia Apache 2.0.
- Cuantización: 4 bits; cálculo `float16` para la familia M1.
- Resolución: 512 × 512; 4 pasos; semilla 42; modo `--low-ram`.
- Referencia: `../sentence-images/1.png`, reducida a `reference-512.png`.
- Muestra: 12 palabras en `samples.json`, con significado y descripción visual.
- Las instrucciones compartidas de estilo están en `generate.py` (`STYLE`).

Se ejecuta una imagen cada vez, liberando el proceso entre palabras para limitar
la memoria. Los pesos y cachés quedan en `.cache/`; ocupan varios GB. La primera
ejecución incluye descarga y preparación: su tiempo no representa el de las siguientes.
Se desactiva la transferencia Xet (`HF_HUB_DISABLE_XET=1`) porque en esta conexión
la descarga convencional por HTTPS ha resultado más estable.

## Resultados y revisión

Cada palabra produce un original PNG, un WebP para previsualizar, las instrucciones
y parámetros (`.run.json`), metadatos de MFLUX y un registro `.log` con las estadísticas
de memoria que proporciona MFLUX. La galería `outputs/trial-01/index.html` compara
la muestra con los SVG actuales. Las imágenes existentes se omiten al reanudar.
Para variantes, usar un nombre nuevo: `--run trial-02`.

```sh
.venv/bin/python generate.py --words pencil happy rabbit --run trial-02
.venv/bin/python generate.py --gallery-only
```

Revisar: significado inequívoco, parecido con el estilo de las sesiones, lectura
a tamaño de tarjeta, márgenes y ausencia de texto o accesorios irrelevantes.
Una semilla fija ayuda a repetir cada prueba, pero no garantiza coherencia entre palabras
ni resultados idénticos entre versiones de MLX/MFLUX.

`catalog-audit.json` inventaría las palabras del archivo real de entrenamiento y los
SVG disponibles. El inventario inicial encuentra 159 palabras, 86 con SVG y 73 sin SVG.

Hay dos discrepancias detectadas en la muestra:

- `CAN` figura como «lata», pero la frase de la sesión 9 es “Can I go to school in the car?”.
  La prueba explora «poder» y requiere revisar la representación de ese concepto abstracto.
- `EAT` figura como «comida». La prueba representa la acción «comer».

Estas discrepancias se señalan en la galería y en los registros. No se modifica el
contenido de entrenamiento como parte de la prueba visual.

Los resultados aún no se incorporan a `www/assets/pictograms` ni se publican.
Tras la selección visual habrá que adaptar la resolución de imágenes de la app,
que actualmente solicita `.svg`, y conservar una alternativa textual adecuada
para los conceptos que no se reconozcan con claridad mediante una imagen.

## Resultado medido en este Mac

La primera imagen completó la descarga de pesos y la generación en unos 11,5 minutos
(tras un intento anterior de transferencia Xet interrumpido). Con los pesos ya
descargados, cada imagen de la muestra tardó aproximadamente 25–26 segundos,
incluyendo arranque y carga del modelo. MFLUX informó de un pico de 3,45 GB de
memoria MLX durante la generación; esta cifra no es la RAM total del proceso
ni incluye necesariamente el máximo de la preparación inicial.

Se generaron 12 imágenes iniciales (`outputs/trial-01`), cuatro variantes de
acciones y símbolos (`outputs/trial-02`) y una variante adicional de `eat`
(`outputs/trial-03`). La selección para comparar está en `outputs/review/index.html`,
con una hoja de contacto en `outputs/review/contact-sheet.jpg`. `selection.json`
identifica de qué prueba procede cada imagen.

La revisión visual detectó que la primera puerta de `open` estaba casi cerrada,
la primera flecha de `again` parecía un anillo y el gesto inicial de `listen`
podía parecer taparse los oídos. Las variantes seleccionadas mejoran esas lecturas.
Los objetos y animales resultan más directos que conceptos abstractos como `can`:
el personaje levantando una pesa también podría interpretarse como «fuerte».
El parecido estilístico con la referencia es útil, pero los rasgos del personaje
varían y no hay garantía de identidad exacta.

## Integración provisional en la app

La colección completa se ha copiado a `www/assets/pictograms/*.webp`. Las tarjetas
de Práctica rápida y del reto diario usan el manifiesto generado
`www/js/data/pictogram-images.js`, que incluye una versión por contenido para evitar
que futuras correcciones de imágenes queden en caché. Los textos alternativos en
español utilizan el significado revisado de cada entrada.

```sh
npm run sync:pictogram-images
node --test test/pictogram_images.test.js
npx --no-install cap copy
```

Ejecutar desde `speakapp`. El script copia la colección seleccionada y actualiza
el manifiesto y su importación versionada. Los SVG anteriores quedan como alternativa
de carga; si tampoco están disponibles se muestra el significado en texto.

La integración es provisional: no cambia las decisiones guardadas en el dashboard
ni convierte las imágenes pendientes en aprobadas. Los recursos de iOS y Android
se incluyen en la siguiente compilación nativa; actualizar la web no modifica los
binarios ya instalados.

La web servida por PM2 necesita el tipo `image/webp` para los nuevos recursos.
`docs/pictograms-apache.conf` contiene la corrección limitada a
`/assets/pictograms/*.webp`, incluida únicamente en el VirtualHost HTTPS de
`speakapp.curso-ingles.com`. Debe validarse con `apache2ctl configtest` antes de
recargar Apache. El código y los estilos de arranque se han actualizado a la
versión de recursos 17 para renovar la caché del navegador.

## Documentación técnica

- https://github.com/mflux-community/mflux
- https://github.com/mflux-community/mflux/blob/main/src/mflux/models/flux2/README.md
- https://huggingface.co/black-forest-labs/FLUX.2-klein-4B
