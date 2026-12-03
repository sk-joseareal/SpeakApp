# Imágenes revisadas de Learn → Vocabulario

`www/data/tools/vocabs.json` referencia las ilustraciones aprobadas del catálogo
`content/data/image-review-vocabulary-samples`, mediante archivos WebP locales en
`www/assets/vocabulary`. Los nombres incluyen el hash del contenido para evitar
reutilizar una imagen antigua de la caché. Los archivos conservan exactamente los
bytes, la transparencia y la sombra aprobados. Se incluyen en el `webDir` de
Capacitor, por lo que las versiones nativas los llevan en su siguiente compilación.

La primera incorporación contiene 666 imágenes aprobadas, incluidas las diez de
la tercera revisión. Bathroom (423), floor (431), fig (685) y turnip (717) conservan
sus recursos anteriores porque siguen pendientes. Los veinte colores mantienen
sus muestras de color. No se modifican nombres, traducciones, temas, orden ni audio.

Para incorporar futuras aprobaciones, exportar las decisiones actuales del
dashboard (con `collections`, `folder`, `catalog_sha256` y `decisions`) y ejecutar:

```sh
python3 scripts/sync-vocabulary-images.py --decisions /ruta/decisiones.json --check
python3 scripts/sync-vocabulary-images.py --decisions /ruta/decisiones.json
```

El script exige que coincidan el catálogo, la aprobación y el hash de cada imagen.
Valida todas las fuentes antes de escribir, copia los archivos antes de publicar
sus referencias y conserva las versiones anteriores. `www/data/vocabulary-images.json`
registra la procedencia y la URL sustituida sin incluir comentarios ni datos de los
revisores. Una versión nueva pendiente no sustituye una imagen ya instalada.

El dashboard y sus decisiones permanecen independientes de esta copia en la app.
La versión web sirve `www` a través del enlace `www.live`; las aplicaciones nativas
requieren el proceso habitual de compilación y distribución para actualizar los
archivos incluidos en el dispositivo.
