"""CLI safety checks; no GPU, model loading or image generation."""
import contextlib
import importlib.util
import io
import json
from pathlib import Path
import tempfile
import unittest

SCRIPT = Path(__file__).resolve().parents[1] / 'scripts/generate-photographic-image.py'
spec = importlib.util.spec_from_file_location('photographic_generator', SCRIPT)
generator = importlib.util.module_from_spec(spec)
spec.loader.exec_module(generator)


class GeneratorCliTest(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name).resolve()
        self.local = self.root / 'local'
        self.local.mkdir()
        (self.local / 'style-lock.json').write_text(json.dumps({
            'model': 'flux2-klein-4b', 'model_revision': 'test-revision',
            'model_snapshot': 'weights/test', 'style_prefix': 'UNWANTED CARTOON STYLE',
        }))

    def args(self, *extra):
        return generator.parser().parse_args([
            '--local-dir', str(self.local), '--output', str(self.root / 'new output.webp'),
            *extra,
        ])

    def test_dry_run_writes_nothing_and_keeps_prompt_as_one_argument(self):
        prompt = 'Una pera: "verde"; $(touch NEVER); `echo never`'
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            generator.run(self.args('--prompt', prompt, '--transparent', '--dry-run'))
        record = json.loads(output.getvalue())
        self.assertFalse((self.root / 'new output.webp').exists())
        self.assertFalse((self.root / 'new output.webp.generation').exists())
        self.assertEqual(list(self.local.iterdir()), [self.local / 'style-lock.json'])
        self.assertEqual(record['user_prompt'], prompt)
        self.assertIn(prompt, record['prompt'])
        self.assertIn('Photorealistic professional editorial photograph', record['prompt'])
        self.assertNotIn('UNWANTED CARTOON STYLE', record['prompt'])
        command = record['command']
        self.assertEqual(command[command.index('--prompt') + 1], record['prompt'])
        self.assertEqual(record['output'], str(self.root / 'new output.webp'))
        self.assertEqual(command[command.index('--output') + 1], str(self.root / 'new output.webp.generation/original.png'))

    def test_output_path_is_required(self):
        with contextlib.redirect_stderr(io.StringIO()), self.assertRaises(SystemExit) as error:
            generator.parser().parse_args(['--prompt', 'A pear'])
        self.assertEqual(error.exception.code, 2)

    def test_existing_output_is_preserved(self):
        marker = self.root / 'new output.webp'
        marker.write_text('approved image')
        with self.assertRaisesRegex(ValueError, 'ya existe'):
            generator.prepare(self.args('--prompt', 'A pear'))
        self.assertEqual(marker.read_text(), 'approved image')

    def test_filename_relative_path_and_file_url(self):
        self.assertEqual(generator.output_path('pera.png'), Path.cwd() / 'pera.png')
        self.assertEqual(generator.output_path('fotos/pera.webp'), Path.cwd() / 'fotos/pera.webp')
        target = self.root / 'foto con espacios.png'
        self.assertEqual(generator.output_path(target.as_uri()), target)
        self.assertEqual(generator.output_path(str(target)), target)

    def test_existing_generation_directory_is_preserved(self):
        folder = self.root / 'new output.webp.generation'
        folder.mkdir()
        with self.assertRaisesRegex(ValueError, 'ya existe'):
            generator.prepare(self.args('--prompt', 'A pear'))
        self.assertTrue(folder.is_dir())

    def test_invalid_output(self):
        for value in ['https://example.com/pera.png', 'file://remote/pera.png', 'pera', 'pera.gif']:
            with self.subTest(value=value), self.assertRaises(ValueError):
                generator.output_path(value)
        with self.assertRaisesRegex(ValueError, 'JPEG no admite transparencia'):
            generator.prepare(self.args('--prompt', 'A pear', '--transparent', '--output', str(self.root / 'pear.jpg')))

    def test_save_selected_format_and_do_not_overwrite(self):
        try:
            from PIL import Image
        except ImportError:
            self.skipTest('Pillow está disponible en la venv del generador')
        image = Image.new('RGBA', (4, 4), (120, 200, 80, 128))
        for suffix, fmt in [('png', 'PNG'), ('webp', 'WEBP'), ('jpg', 'JPEG')]:
            with self.subTest(suffix=suffix):
                target = self.root / ('sample.' + suffix)
                generator.save_result(image, target)
                before = target.read_bytes()
                with Image.open(target) as saved:
                    self.assertEqual(saved.format, fmt)
                    if fmt != 'JPEG':
                        self.assertEqual(saved.convert('RGBA').getpixel((0, 0)), (120, 200, 80, 128))
                with self.assertRaises(FileExistsError):
                    generator.save_result(image, target)
                self.assertEqual(target.read_bytes(), before)

    def test_utf8_prompt_file(self):
        source = self.root / 'prompt con espacios.txt'
        source.write_text('Una biblioteca pública con iluminación natural.\n', encoding='utf-8')
        *_, record = generator.prepare(self.args('--prompt-file', str(source), '--scene'))
        self.assertEqual(record['user_prompt'], 'Una biblioteca pública con iluminación natural.')
        self.assertEqual(record['mode'], 'scene')

    def test_invalid_combinations(self):
        for extra in [('--scene', '--transparent'), ('--solid',), ('--seed', '-1')]:
            with self.subTest(extra=extra), self.assertRaises(ValueError):
                generator.prepare(self.args('--prompt', 'A pear', *extra))


if __name__ == '__main__':
    unittest.main()
