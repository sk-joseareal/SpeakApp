# Generar imágenes fotográficas desde un prompt

El script `scripts/generate-photographic-image.py` usa FLUX.2 Klein 4B con
MLX/MFLUX en la GPU del Mac. Añade automáticamente el estilo fotográfico de la
colección de vocabulario: proporciones naturales, materiales reales, iluminación
suave y colores neutros. No utiliza una API de imágenes ni envía el prompt a un
generador remoto.

## Uso

Desde la carpeta `speakapp`, para un objeto con fondo transparente:

```sh
python3 scripts/generate-photographic-image.py \
  --prompt "One real ripe green pear with a short brown stem, whole fruit, natural skin texture. No cut fruit." \
  --transparent --output "$HOME/Pictures/generadas/pera.webp"
```

Para conservar el fondo blanco de estudio, omitir `--transparent`. Para una
escena con fondo natural:

```sh
python3 scripts/generate-photographic-image.py \
  --prompt "A real quiet public library with wooden bookshelves and a reading table, no people." \
  --scene --output biblioteca.jpg
```

Describir el contenido y su significado con precisión; el estilo se añade solo.
Se pueden escribir prompts en español, aunque los prompts de la colección se
prepararon en inglés. Para un texto largo, usar `--prompt-file ruta/prompt.txt`
(UTF-8) en lugar de `--prompt`.

Opciones adicionales:

- `--seed 43`: generar otra variante; por defecto, 42.
- `--size 1024`: resolución cuadrada de 512, 768 o 1024 píxeles; por defecto, 768.
- `--dry-run`: mostrar el prompt completo y los parámetros sin generar ni escribir.
- `--output pera.webp`: obligatorio; nombre del archivo final con extensión
  `.png`, `.webp`, `.jpg` o `.jpeg`. Si solo se indica el nombre, se guarda en la
  carpeta desde la que se ejecuta. También admite rutas relativas, absolutas,
  `~` y URLs locales como `file:///Users/usuario/Pictures/pera.png`.
  Las URLs remotas (`https://`, S3…) no son destinos de subida.
- `--solid`: junto a `--transparent`, proteger zonas blancas interiores en objetos
  opacos sin huecos. No usarlo en radios de bicicletas, asas ni otros huecos reales.

`--scene` y `--transparent` son incompatibles. Para repetir los parámetros de una
imagen, consultar su `metadata.json`; conservar también las versiones del modelo
y las bibliotecas. La semilla por sí sola no garantiza resultados idénticos entre
versiones diferentes.

## Resultados

La imagen final se guarda con el nombre y en la ruta exactos de `--output`.
Los directorios padre se crean si faltan; pueden contener otras imágenes.
No se sobrescriben archivos existentes. PNG y WebP conservan la transparencia;
JPEG requiere omitir `--transparent`. WebP se guarda sin pérdida y JPEG con
calidad 95.

El original y los datos auxiliares se guardan en una carpeta junto a la imagen:
por ejemplo, `pera.webp.generation/` para `pera.webp`. Si esa carpeta ya existe,
se requiere otro nombre de salida para conservar la generación anterior.
`--name` solo añade un nombre descriptivo a los metadatos. Dentro se guardan:

- `original.png`: generación original, antes del recorte.
- `metadata.json`: prompt original y completo, semilla, modelo, versiones,
  duración, estado y huellas SHA-256 de las imágenes.
- `generation.log`: salida del generador, útil si hay un error.
- Con transparencia, `mask.png` y `cutout.png`: máscara y objeto sin la sombra
  suave que se conserva en la imagen final.

El recorte usa Apple Vision y un ajuste de bordes para el fondo blanco. Revisar
visualmente bordes, huecos, partes blancas y sombras antes de publicar. Las
generaciones nuevas quedan pendientes de revisión y no se incorporan
automáticamente a la app, la web ni al dashboard.

## Entorno

Requiere un Mac con Apple Silicon, el entorno existente en
`local-illustrations/.venv`, `style-lock.json` y los pesos locales ya descargados.
El script activa ese Python automáticamente; no hace falta activar la venv en la
terminal. Usa el snapshot del modelo fijado en el archivo de bloqueo, sin aplicar
el estilo cartoon de ese archivo.

La generación trabaja en modo offline y no descarga modelos automáticamente.
La preparación inicial del entorno se describe en `local-illustrations/README.md`.
La transparencia requiere macOS 14 o superior, las herramientas de compilación de
Xcode (`xcrun swiftc`), Pillow, NumPy y OpenCV en la venv; compila el extractor local
una sola vez y reutiliza su caché. El entorno de este Mac ya está preparado.

Prueba real: una imagen de 768 × 768 con transparencia tardó unos 31 segundos en
este Mac; la duración depende del contenido, la resolución y la carga del equipo.

Para comprobar la interfaz sin usar la GPU:

```sh
local-illustrations/.venv/bin/python -B -m unittest discover -s test -p 'photographic_generator_test.py'
```
