#!/usr/bin/env python3
"""Genera una fotografía sintética con el estilo del vocabulario, usando MLX local."""
import argparse
from datetime import datetime, timezone
import hashlib
import importlib.metadata
import json
import os
from pathlib import Path
import platform
import subprocess
import sys
import time
from urllib.parse import unquote, urlsplit

APP = Path(__file__).resolve().parents[1]
STYLE_VERSION = 'vocabulary-photographic-v1'
STYLE = (
    'Photorealistic professional editorial photograph for an adult language-learning website. '
    'True-to-life proportions, natural materials and colors, restrained neutral grading, '
    'soft diffused daylight-balanced light, crisp subject detail, physically believable texture. '
)
AVOID = (
    ' No illustration, cartoon, CGI, 3D rendering, toy, plastic appearance, exaggerated features, '
    'stylized palette, logos, labels, captions, border or watermark.'
)


def build_prompt(subject, scene=False):
    backdrop = (
        ' Square editorial composition, clear subject readable at thumbnail size, simple '
        'natural background and no distracting props.' if scene else
        ' Isolated on seamless pure white studio background, soft subtle contact shadow, '
        'centered with generous clear margin, all parts contained in the frame. '
        'Natural catalog photography, no extra props.'
    )
    return STYLE + subject.strip() + backdrop + AVOID


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def write_json(path, value):
    temporary = path.with_suffix(path.suffix + '.tmp')
    temporary.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n')
    temporary.replace(path)


def output_path(value):
    if value.startswith('file:'):
        url = urlsplit(value)
        if url.netloc not in {'', 'localhost'} or url.query or url.fragment:
            raise ValueError('--output requiere una ruta local o una URL file:// local.')
        value = unquote(url.path)
    elif '://' in value:
        raise ValueError('--output requiere una ruta local; no sube imágenes a URLs remotas.')
    path = Path(value).expanduser().absolute()
    if path.suffix.lower() not in {'.png', '.webp', '.jpg', '.jpeg'}:
        raise ValueError('--output debe incluir el nombre y la extensión .png, .webp, .jpg o .jpeg.')
    return path


def save_result(image, target):
    """Publish the requested filename without replacing an existing file."""
    formats = {'.png': 'PNG', '.webp': 'WEBP', '.jpg': 'JPEG', '.jpeg': 'JPEG'}
    fmt = formats[target.suffix.lower()]
    options = {'lossless': True, 'exact': True, 'method': 6} if fmt == 'WEBP' else {}
    if fmt == 'JPEG':
        image = image.convert('RGB')
        options = {'quality': 95, 'subsampling': 0}
    with target.open('xb') as handle:
        try:
            image.save(handle, fmt, **options)
        except BaseException:
            target.unlink(missing_ok=True)
            raise


def parser():
    p = argparse.ArgumentParser(description=__doc__)
    prompt = p.add_mutually_exclusive_group(required=True)
    prompt.add_argument('--prompt', help='Descripción del objeto o la escena.')
    prompt.add_argument('--prompt-file', type=Path, help='Archivo UTF-8 con la descripción.')
    p.add_argument('--name', default='photo', help='Nombre descriptivo guardado en los metadatos.')
    p.add_argument('--output', required=True, help='Nombre o ruta de la imagen (.png, .webp, .jpg); admite file:// local. Nunca se sobrescribe.')
    p.add_argument('--scene', action='store_true', help='Escena con fondo natural, en vez de objeto aislado.')
    p.add_argument('--transparent', action='store_true', help='Extraer el objeto con Apple Vision y conservar una sombra suave.')
    p.add_argument('--solid', action='store_true', help='Objeto opaco SIN huecos reales: proteger blancos interiores del recorte.')
    p.add_argument('--seed', type=int, default=42, help='Semilla reproducible (por defecto: 42).')
    p.add_argument('--size', type=int, choices=[512, 768, 1024], default=768, help='Tamaño cuadrado; 768 reproduce la colección.')
    p.add_argument('--local-dir', type=Path, default=APP / 'local-illustrations', help='Entorno y pesos locales ya instalados.')
    p.add_argument('--dry-run', action='store_true', help='Mostrar el prompt y el comando sin generar ni escribir archivos.')
    return p


def prepare(args):
    subject = args.prompt_file.read_text(encoding='utf-8').strip() if args.prompt_file else args.prompt.strip()
    if not subject:
        raise ValueError('El prompt está vacío.')
    if args.scene and args.transparent:
        raise ValueError('--scene conserva el fondo; no se puede combinar con --transparent.')
    if args.solid and not args.transparent:
        raise ValueError('--solid requiere --transparent y un objeto sin huecos reales.')
    if not 0 <= args.seed < 2**32:
        raise ValueError('--seed debe estar entre 0 y 4294967295.')
    local = args.local_dir.expanduser().resolve()
    # Reuse the frozen model coordinates, never the cartoon style_prefix.
    lock_path = local / 'style-lock.json'
    lock = json.loads(lock_path.read_text())
    target = output_path(args.output)
    if target.exists() or target.is_symlink():
        raise ValueError(f'La imagen ya existe; elige otro nombre para conservarla: {target}')
    if args.transparent and target.suffix.lower() in {'.jpg', '.jpeg'}:
        raise ValueError('JPEG no admite transparencia; usa --output con .png o .webp.')
    output = target.with_name(target.name + '.generation')
    if output.exists() or output.is_symlink():
        raise ValueError(f'La carpeta de generación ya existe; elige otro nombre: {output}')
    full_prompt = build_prompt(subject, args.scene)
    command = [str(local / '.venv/bin/mflux-generate-flux2'), '--model', str(local / lock['model_snapshot']),
               '--base-model', lock['model'], '--quantize', '4', '--low-ram', '--compute-precision', 'float16',
               '--width', str(args.size), '--height', str(args.size), '--steps', '4', '--seed', str(args.seed),
               '--prompt', full_prompt, '--output', str(output / 'original.png'), '--make-conf']
    return local, output, lock, command, {
        'schema_version': 1, 'name': args.name, 'style': STYLE_VERSION, 'user_prompt': subject, 'prompt': full_prompt,
        'mode': 'scene' if args.scene else 'object', 'transparent': args.transparent, 'solid': args.solid,
        'size': args.size, 'seed': args.seed, 'steps': 4, 'quantize': 4, 'compute_precision': 'float16',
        'model': lock['model'], 'model_revision': lock['model_revision'], 'model_snapshot': lock['model_snapshot'],
        'style_lock_sha256': sha(lock_path), 'generation_backend': 'local MLX / MFLUX',
        'offline': True, 'command': command, 'output': str(target),
        'output_dir': str(output), 'review_status': 'pending-human-review',
    }


def extractor(local):
    source = APP / 'scripts/extract-photo-foreground.swift'
    directory = local / '.cache/photo-cutout'
    directory.mkdir(parents=True, exist_ok=True)
    binary = directory / ('foreground-' + sha(source)[:12])
    if not binary.exists():
        temporary = binary.with_name(binary.name + f'-{os.getpid()}')
        try:
            subprocess.run(['xcrun', 'swiftc', '-O', str(source), '-o', str(temporary)], check=True, capture_output=True, text=True)
            temporary.replace(binary)
        finally:
            temporary.unlink(missing_ok=True)
    return binary


def cutout(source, mask_path, solid=False):
    """White-background matting used in the photographic collection, with feathered shadow bounds."""
    import cv2
    import numpy as np
    from PIL import Image
    rgb = np.array(Image.open(source).convert('RGB')).astype('float32')
    alpha = np.array(Image.open(mask_path).convert('L')).astype('float32') / 255
    if rgb.shape[:2] != alpha.shape:
        raise ValueError('La máscara no coincide con las dimensiones del original.')
    if solid:
        contours, _ = cv2.findContours((alpha > .5).astype('uint8'), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        cv2.drawContours(alpha, contours, -1, 1, -1)
    core = cv2.erode((alpha > .98).astype('uint8'), np.ones((3, 3), 'uint8')) > 0
    if not core.any():
        raise ValueError('No se detectó un objeto opaco para recortar; el original se conserva.')
    _, labels = cv2.distanceTransformWithLabels((~core).astype('uint8'), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    nearest = rgb[core][np.clip(labels - 1, 0, core.sum() - 1)]
    delta = nearest - 255
    denominator = (delta * delta).sum(2)
    estimate = np.clip(((rgb - 255) * delta).sum(2) / np.maximum(denominator, 1), 0, 1)
    band = (cv2.dilate((alpha > .5).astype('uint8'), np.ones((3, 3), 'uint8')) > 0) & (~core)
    alpha = np.where(band & (denominator > 500), estimate, alpha)
    alpha = np.where(alpha < .012, 0, alpha)
    coverage = float((alpha > .1).mean())
    if not .002 < coverage < .98 or alpha.min() != 0:
        raise ValueError('El recorte no separa bien el fondo; revisa el original o genera otra variante.')
    colors = np.clip((rgb - (1 - alpha[:, :, None]) * 255) / np.maximum(alpha[:, :, None], 1 / 255), 0, 255)
    colors[alpha < 1 / 255] = 0
    obj = Image.fromarray(np.dstack((colors, alpha * 255)).round().astype('uint8'), 'RGBA')
    height, width = alpha.shape
    ys, xs = np.where(alpha > .5)
    region = np.zeros(alpha.shape, 'float32')
    margin = max(12, round(max(height, width) * .065))
    y0 = int(ys.min() + .65 * (ys.max() - ys.min()))
    region[y0:min(height, ys.max() + margin), max(0, xs.min() - margin):min(width, xs.max() + margin)] = 1
    region = cv2.GaussianBlur(region, (0, 0), max(4, width / 64))
    darkness = 1 - rgb.mean(2) / 255
    neutral = np.clip((40 - (rgb.max(2) - rgb.min(2))) / 20, 0, 1)
    shadow_alpha = np.clip((darkness - .018) / .982, 0, .65) * region * neutral * np.clip((darkness - .018) / .018, 0, 1)
    shadow_alpha = cv2.GaussianBlur(shadow_alpha, (0, 0), 1.2)
    contours, _ = cv2.findContours((alpha > .03).astype('uint8'), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    silhouette = np.zeros(alpha.shape, 'uint8')
    cv2.drawContours(silhouette, contours, -1, 1, -1)
    shadow_alpha *= 1 - silhouette
    shadow = Image.new('RGBA', obj.size)
    shadow.putalpha(Image.fromarray((shadow_alpha * 255).round().astype('uint8')))
    return obj, Image.alpha_composite(shadow, obj), coverage


def run(args):
    local, output, lock, command, record = prepare(args)
    if args.dry_run:
        print(json.dumps(record, ensure_ascii=False, indent=2))
        return
    if sys.platform != 'darwin':
        raise ValueError('La generación local requiere macOS con Apple Silicon y acceso a Metal.')
    venv = local / '.venv'
    python = venv / 'bin/python'
    if not python.is_file():
        raise ValueError(f'No está instalado el entorno local: {venv}. Consulta local-illustrations/README.md.')
    if Path(sys.prefix).resolve() != venv.resolve():
        os.execv(str(python), [str(python), str(Path(__file__).resolve()), *sys.argv[1:]])
    if platform.machine() != 'arm64':
        raise ValueError('El entorno Python debe ejecutarse de forma nativa en Apple Silicon.')
    if not Path(command[0]).is_file() or not (local / lock['model_snapshot']).is_dir():
        raise ValueError('Faltan MFLUX o los pesos locales. No se descargan modelos automáticamente.')
    from PIL import Image
    if args.transparent:
        import cv2  # Check dependencies before consuming GPU time.
        import numpy
    import fcntl
    cache = local / '.cache'
    cache.mkdir(exist_ok=True)
    with (cache / 'photographic-generator.lock').open('a') as gpu_lock:
        try:
            fcntl.flock(gpu_lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise ValueError('Ya hay otra generación de este script en marcha; espera a que termine.')
        binary = extractor(local) if args.transparent else None
        output.mkdir(parents=True, exist_ok=False)
        record.update(status='running', started_at=datetime.now(timezone.utc).isoformat(),
                      versions={name: importlib.metadata.version(name) for name in ['mflux', 'mlx', 'Pillow']})
        write_json(output / 'metadata.json', record)
        env = os.environ.copy()
        env.update(HF_HOME=str(cache / 'huggingface'), MPLCONFIGDIR=str(cache / 'matplotlib'),
                   XDG_CACHE_HOME=str(cache), HF_HUB_OFFLINE='1', HF_HUB_DISABLE_XET='1',
                   HF_HUB_DISABLE_TELEMETRY='1', TRANSFORMERS_OFFLINE='1', TOKENIZERS_PARALLELISM='false')
        awake = subprocess.Popen(['/usr/bin/caffeinate', '-i', '-w', str(os.getpid())])
        start = time.monotonic()
        try:
            print(f'Generando fotografía local ({args.size} × {args.size}, semilla {args.seed})…', flush=True)
            print(f'Salida: {record["output"]}', flush=True)
            with (output / 'generation.log').open('w') as log:
                result = subprocess.run(command, env=env, stdout=log, stderr=subprocess.STDOUT)
            if result.returncode or not (output / 'original.png').is_file():
                raise RuntimeError(f'MFLUX no terminó correctamente. Consulta {output / "generation.log"}')
            with Image.open(output / 'original.png') as im:
                im.load()
                if im.size != (args.size, args.size):
                    raise ValueError('La imagen generada no tiene las dimensiones solicitadas.')
                main = im.convert('RGB')
            if args.transparent:
                print('Extrayendo fondo con Apple Vision…', flush=True)
                subprocess.run([str(binary), str(output / 'original.png'), str(output / 'mask.png')],
                               check=True, capture_output=True, text=True)
                obj, main, coverage = cutout(output / 'original.png', output / 'mask.png', args.solid)
                obj.save(output / 'cutout.png')
                record.update(cutout_method='Apple Vision + white-background matte', foreground_coverage=coverage,
                              extractor_sha256=sha(binary))
            target = Path(record['output'])
            save_result(main, target)
            record.update(status='complete', elapsed_seconds=round(time.monotonic() - start, 2),
                          output_sha256=sha(target),
                          files={p.name: sha(p) for p in output.iterdir() if p.suffix in {'.png', '.webp'}})
            print(f'Lista: {target}', flush=True)
        except BaseException as error:
            record.update(status='failed', error=str(error), elapsed_seconds=round(time.monotonic() - start, 2))
            raise
        finally:
            awake.terminate()
            write_json(output / 'metadata.json', record)


def main():
    try:
        run(parser().parse_args())
    except (ValueError, OSError, RuntimeError, subprocess.CalledProcessError) as error:
        print(f'Error: {error}', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
