#!/usr/bin/env python3
"""Inventory the app's vocabulary without changing its data or deployed assets."""
import csv
import hashlib
import html
import json
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent
LOCAL = ROOT.parent
APP = LOCAL.parent
SOURCE = APP / 'www/data/tools/vocabs.json'
SAMPLES = [145, 9, 80, 491, 307, 663, 561, 590, 134, 40]

# Topic-specific constraints keep visually similar words distinct and select the
# correct sense (e.g. poultry as food, rather than a living animal).
POLICIES = {
    8: 'Show the edible dairy product or eggs on a small plain plate or in a plain open bowl. No branding.',
    9: 'Show the specified seafood with its recognizable body shape, fins, shell or claws. Preserve identifying natural colors and anatomy. No decorative species substitution.',
    10: 'This is FOOD: show a clean recognizable edible cut or cooked serving, not a living farm animal. No blood or slaughter.',
    11: 'Show a small serving of the exact bread, grain or pasta, with its distinguishing shape and texture.',
    12: 'Show a few of the exact nuts or seeds, one opened shell when useful; preserve distinctive shell and kernel shapes.',
    13: 'Show the condiment in a plain open container with a small visible portion. Do not rely on bottle color or invented labels to identify it.',
    14: 'Show a small recognizable portion of the snack without branded packaging.',
    15: 'Show the distinguishing herb leaves or whole spice with a small portion alongside. Preserve botanical shape and natural color.',
    16: 'Show one recognizable serving of the exact dessert, with a cut section only when necessary to reveal its filling.',
    17: 'Show the drink in a plain cup or glass; a small source fruit is allowed for fruit juice. No brand labels.',
    18: 'Show the drink in a conventional plain serving glass, no people, drinking scene, brand, or promotional styling. Keep the written word alongside in the app: many spirits cannot be distinguished visually.',
    32: 'Show the exact fruit or vegetable, one whole and one cut only if useful. Preserve natural color and distinctive anatomy.',
    1: 'Show the whole tree silhouette plus one clearly visible representative leaf or needle sprig near its base. Preserve species-specific crown, bark and foliage. No generic interchangeable tree.',
    2: 'Show the exact plant or flower, including distinctive leaves and bloom shape. Preserve botanical colors and anatomy.',
    4: 'Show a single living animal with its characteristic anatomy and markings, friendly but recognizable, full body visible.',
    3: 'Educational, respectful simplified anatomy. Make the requested body part the sole focal point using a close view or a small contextual body silhouette with a subtle colored highlight. No arrows or text, no wounds, no erotic framing. Distinguish external belly from internal stomach.',
    22: 'Show the requested room or architectural feature with minimal house context sufficient to identify it. Use a simple cutaway only when necessary. Avoid a cluttered whole-house scene.',
    23: 'Show the exact kitchen item in isolation with only the minimum context needed to distinguish it from similar utensils or appliances.',
    24: 'Show the exact living-room furnishing in isolation, preserving its functional shape and distinctive structure.',
    25: 'Show the exact bedroom furnishing or textile. Use a small amount of bed context only if necessary to distinguish bedding layers.',
    26: 'Show the bathroom object clean, unused and isolated, no person bathing or using the toilet.',
    20: 'Show one adult clearly performing the named sport with the correct essential equipment. Preserve physical plausibility. Do not substitute a different sport with similar equipment.',
    30: 'Show one adult clearly performing the named leisure activity with minimal characteristic equipment. Hands and tools must be plausible; avoid incidental props.',
    19: 'Show one friendly adult visibly carrying out the profession with its essential tool or workplace cue. Avoid gender stereotypes. Do not identify a profession only by clothing.',
    31: 'Show a small recognizable exterior of the named place with its function indicated by one or two relevant objects, no written signs. For avenues or bridges show the characteristic street or structure.',
    5: 'Show the exact school supply in isolation. Preserve functional shape. Any paper or screen is blank.',
    6: 'Show an unbranded sample of the material, with characteristic texture and edge or cross-section. No unrelated manufactured object that obscures which material is being taught.',
    7: 'Show the exact type of vehicle in three-quarter view, whole vehicle visible, no logos or text, with mechanically plausible wheels and structure.',
    29: 'Use a respectful non-graphic adult educational scene. Show only a recognizable everyday symptom or neutral healthcare context, no blood or exaggerated distress. This is a vocabulary cue, not diagnosis: do not invent visible signs for internal diseases. Always retain the written term in the app.',
    28: 'Show one exact musical instrument, full shape and characteristic components visible. Preserve plausible strings, keys, mouthpiece or bow; no generic substitution.',
    21: 'Show the exact garment unworn and isolated, preserving cut and function; underwear displayed as a garment only, no body.',
    33: 'Keep the existing deterministic color swatch. Do not use generative images to teach exact colors; retain the text label, especially for clear/transparent.',
}

# Proposed editorial corrections are stored separately from source labels.
CORRECTIONS = {
    64: ('alligator', 'aligátor/caimán americano', 'Revisar el nombre común: alligator no debe ilustrarse como crocodile; fijar especie antes de producir.'),
    154: ('crayfish', 'cangrejo de río', 'La traducción actual «cigala» corresponde normalmente a Norway lobster/langoustine. Revisar antes de producir.'),
    201: ('wheat bread', 'pan de trigo', 'Wheat no implica integral; si se quiere pan integral, usar wholemeal/whole-wheat bread.'),
    232: ('cinnamon', 'canela', 'Corregir cinammon.'),
    233: ('cloves', 'clavos de olor', 'Precisar el sentido de especia: no son clavos metálicos.'),
    248: ('turmeric', 'cúrcuma', 'Corregir tumeric.'),
    253: ('crème caramel', 'flan', 'Corregir crème carmel.'),
    273: ('peach juice', 'zumo de melocotón', 'Corregir melecotón.'),
    702: ('peach', 'melocotón', 'Corregir melecotón.'),
    84: ('giraffe', 'jirafa', 'Corregir jiirafa.'),
    99: ('rhinoceros', 'rinoceronte', 'Corregir rhinocerous.'),
    461: ('refrigerator (fridge)', 'nevera', 'Corregir refridgerator.'),
    481: ('photograph (photo)', 'fotografía (foto)', 'Corregir photogragh.'),
    493: ('bedside table', 'mesita de noche', 'La traducción actual dice «mesita de coche».'),
    502: ('wardrobe/closet', 'armario', 'La traducción actual está truncada: armari.'),
    132: ('steel', 'acero', 'La traducción actual es hierro; iron es hierro. No generar un objeto genérico que oculte el error.'),
    373: ('snorkelling (UK)/snorkeling (US)', 'buceo con tubo', 'Corregir snorkling y distinguir de scuba diving.'),
    727: ('clear', 'transparente', 'No es un color opaco: usar contexto de transparencia o patrón de fondo, nunca un disco blanco.'),
}

SCENES = {
    145: 'A wedge of pale yellow cheese with a few round holes and a single slice beside it, on a small plain white plate. Cheese is the only subject.',
    9: 'A recognizable oak tree with a broad rounded crown, thick brown trunk and lobed green leaves. One oversized oak leaf and two small acorns at its base clarify the species.',
    80: 'One friendly gray elephant in three-quarter side view, full body, large ears, long curved trunk, four sturdy legs and small ivory tusks. Natural gray skin; no clothes.',
    491: 'One neatly made single bed in three-quarter view, royal-blue rounded bed frame, white pillow and warm orange duvet, all legs and headboard visible. No room or other furniture.',
    307: 'One friendly adult woman doctor, standing alone, full body visible from head to shoes, centered with generous white margins. Short brown hair, uncovered ears and bare head. A white medical coat over royal-blue scrubs, a stethoscope hanging around her neck. Both arms rest naturally by her sides, hands empty. No handheld objects, no magnifying glass, no mirror. Simple clear medical professional portrait, no patient, no furniture, no headphones, no headband, no clipboard, no text.',
    663: 'A compact open-front public library building with two clearly visible shelves of books and a small reading table inside. A large open-book emblem above the entrance without any letters. No shop counter or books for sale.',
    561: 'One acoustic guitar standing at a slight angle, warm orange wooden body, dark round sound hole, narrow neck, exactly six parallel strings and six tuning pegs. Whole instrument visible, no player.',
    590: 'FRONT VIEW of one adult man coughing into his bent left arm. Both shoulders are clearly visible and level. His LEFT arm, on the RIGHT side of the picture, rises outwards from his left shoulder to the elbow, then the forearm folds back across the lower face, covering his mouth and nose with the blue sleeve. The left hand is at the far end of this forearm, in front of the opposite cheek, not behind the neck. His RIGHT arm, on the LEFT side of the picture, hangs naturally down from the right shoulder, with its hand beside the hip. Exactly two arms and two hands, normal human shoulder and elbow anatomy, no crossing or swapped shoulder attachments. Head bowed into the raised sleeve, eyes closed. Short brown hair, royal-blue sweater, plain white background, whole upper body in frame with generous margins, no headphones, no objects, no text.',
    134: 'One simple royal-blue bicycle in three-quarter view, two equal orange-rimmed wheels, triangular frame, saddle, handlebars, pedals and chain. No motor, basket or rider; whole bicycle visible.',
    40: 'A close-up of one open human eye with a dark navy iris, white sclera, upper and lower eyelids and a simple eyebrow, in a small patch of warm skin. Friendly rounded educational anatomy, no makeup, no tears, no detached eyeball.',
    154: 'One freshwater crayfish with two large claws, a segmented tail and small walking legs, natural reddish-brown shell. Not a prawn or a marine langoustine.',
    132: 'A small brushed steel sample with a polished silver-gray edge and a matte cut surface. No rust. Text support required: appearance alone cannot distinguish steel from aluminum or generic metal.',
    493: 'A small bedside table beside a partially visible bed, one drawer and a small plain lamp. Table is the focal point, not the bed; no car.',
    57: 'A respectful close educational view of an adult upper torso in a plain sleeveless shirt, one shoulder softly highlighted, collarbone and upper arm visible. Focus on the shoulder joint, not the armpit.',
    137: 'A cable-hauled funicular railway car on a steep inclined pair of rails, with a visible cable between the rails. Not an aerial gondola. The Spanish source specifies funicular; this sense requires editorial confirmation.',
    352: 'One adult athlete diving head-first from a springboard toward a small swimming pool, arms extended together overhead, clean simple side-view composition. No scuba gear.',
    370: 'One adult underwater scuba diver with breathing regulator, air cylinder, mask and fins, a few bubbles and a simple blue water backdrop.',
    373: 'One adult floating face down at the water surface with a mask, snorkel tube above water and fins; no air cylinder or scuba regulator.',
    58: 'A simple non-graphic anatomical torso cutaway showing the internal J-shaped stomach as the sole warm-orange highlighted organ. No food, gore, labels or unrelated organs.',
    62: 'A friendly adult torso in a plain royal-blue shirt, hand resting gently over the external belly. No internal organ diagram or pain expression.',
}

# These conditions have no unique external appearance. A generic patient scene
# must not be presented as a visual definition or diagnostic sign of the disease.
INTERNAL_HEALTH = {578, 582, 586, 589, 592, 593, 596, 598, 600, 601, 602, 605, 614}
MATERIAL_SCENES = {
    123: 'A small aluminum sheet partly bent upward, light silver matte surface and thin edge.',
    124: 'A small sheet of brown corrugated cardboard with the fluted cross-section clearly visible.',
    125: 'A small fluffy white cotton boll beside a plain woven cotton fabric swatch.',
    126: 'A thick clear glass sample with softly green-tinted edges and a small checker pattern visible through it to demonstrate transparency.',
    127: 'A small warm-brown leather swatch with a visible fine grain surface and clean cut edge, no animal.',
    128: 'A plain silver-gray metal sheet with a reflective folded edge; no suggestion of a specific alloy.',
    129: 'A small smooth translucent orange plastic sheet with a softly bent edge.',
    130: 'A flexible dark rubber strip visibly bent into a U shape, matte smooth surface.',
    131: 'A small cut wooden block showing warm natural grain and concentric growth rings on its end.',
}

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def build():
    data = json.loads(SOURCE.read_text())
    lock = json.loads((LOCAL / 'style-lock.json').read_text())
    assert sha(LOCAL / lock['reference_image']) == lock['reference_sha256']
    entries, topics = [], []
    for group in data['vocabs']:
        for topic in group['vocabularies']:
            tid = topic['id']
            words = topic['words']
            topics.append(dict(id=tid, group_id=group['id'], group=group['name'], name=topic['name'],
                               translation=topic['translation'], entry_count=len(words),
                               with_image_url=sum(bool(w.get('image_url')) for w in words),
                               policy=POLICIES[tid], word_ids=[w['id'] for w in words]))
            for word in words:
                wid = word['id']
                name, meaning, correction = CORRECTIONS.get(wid, (word['name'].strip(), word['translation'].strip(), ''))
                flags = []
                if correction: flags.append('editorial')
                if tid in (1, 2, 9, 15): flags.append('identificación-específica')
                if tid in (3, 20, 28): flags.append('anatomía-o-estructura')
                if tid in (6, 18, 29): flags.append('apoyo-textual')
                if tid == 29: flags.append('revisión-salud')
                if wid in (137, 431, 427, 479, 473, 474, 485, 58, 62, 33, 36): flags.append('sentido-o-distinción')
                if tid == 33: flags.append('muestra-color-existente')
                subject = SCENES.get(wid, MATERIAL_SCENES.get(wid, f'Illustrate the vocabulary term "{name}" in the sense of Spanish "{meaning}", within the topic "{topic["name"]}". ' + POLICIES[tid]))
                if wid in INTERNAL_HEALTH:
                    flags.append('sin-representación-visual-específica')
                    subject = 'A neutral friendly adult healthcare consultation, patient seated opposite a clinician at a small desk, no symptom marks, no medical devices suggesting a particular diagnosis, no text. Contextual accompaniment only for the vocabulary term "'+name+'"; the illness has no unique visible external appearance and must be identified by the app text, not this image.'
                if tid in (19, 20, 29, 30):
                    subject += ' Do not copy the reference headphones, headband, pencil or paper. No headphones or headset unless the named activity specifically requires them.'
                # Color and anatomical identification take precedence over brand accents.
                prompt = lock['style_prefix'] + 'Subject: ' + subject + ' Preserve the real identifying colors and functional details of the subject; blue and orange are accents only when appropriate, not a recoloring of nature or anatomy.'
                entries.append(dict(id=wid, key=f'vocab-{wid:04d}', group_id=group['id'], group=group['name'],
                    topic_id=tid, topic=topic['name'], topic_translation=topic['translation'],
                    source_name=word['name'], source_translation=word['translation'], name=name, meaning=meaning,
                    current_image_url=word.get('image_url') or None,
                    current_image_status='url-present-not-fetched' if word.get('image_url') else ('existing-color-swatch' if tid == 33 else 'missing'),
                    strategy='keep-color-swatch' if tid == 33 else 'generate',
                    production_gate='resolve-meaning-first' if wid in (64, 132, 137, 154, 201) else ('review-with-text' if flags else 'visual-review'),
                    review_flags=flags, editorial_note=correction,
                    review_status='pending', generation_status='not-started', sample=wid in SAMPLES,
                    subject=subject, prompt=prompt if tid != 33 else None))
    assert len(entries) == len({e['id'] for e in entries}) == 690
    counts = Counter(e['current_image_status'] for e in entries)
    catalog = dict(schema_version=1, source=str(SOURCE.relative_to(APP)), source_sha256=sha(SOURCE),
        style_id=lock['style_id'], style_lock_sha256=sha(LOCAL/'style-lock.json'),
        scope='Individual word illustrations in Learn > Tools > Vocabulary; no topic cover slots exist in the current renderer.',
        summary=dict(groups=len(data['vocabs']), topics=len(topics), entries=len(entries), image_urls=counts['url-present-not-fetched'],
                     missing=counts['missing'], existing_color_swatches=counts['existing-color-swatch'],
                     generation_candidates=sum(e['strategy']=='generate' for e in entries), sample_count=len(SAMPLES),
                     editorial_proposals=sum(bool(e['editorial_note']) for e in entries)),
        topics=topics, entries=entries)
    (ROOT/'catalog.json').write_text(json.dumps(catalog,ensure_ascii=False,indent=2)+'\n')
    with (ROOT/'catalog.csv').open('w',newline='') as f:
        fields=['id','group','topic','source_name','source_translation','name','meaning','current_image_url','current_image_status','strategy','production_gate','sample','review_flags','editorial_note','subject','prompt']
        writer=csv.DictWriter(f,fieldnames=fields,extrasaction='ignore'); writer.writeheader()
        for e in entries: writer.writerow({**e,'review_flags':'; '.join(e['review_flags'])})
    cards=[]
    for e in entries:
        esc=lambda s:html.escape(str(s))
        cards.append(f'<article data-topic="{e["topic_id"]}" data-search="{esc((e["name"]+" "+e["meaning"]+" "+e["topic"]).lower())}"><h3>{esc(e["name"])} · {esc(e["meaning"])}</h3><p>{esc(e["group"])} / {esc(e["topic"])} · ID {e["id"]}</p><p>{esc(e["current_image_status"])} · {esc(", ".join(e["review_flags"]))}</p><p class="note">{esc(e["editorial_note"])}</p><details><summary>Escena y prompt</summary><p>{esc(e["subject"])}</p><pre>{esc(e["prompt"] or POLICIES[33])}</pre></details></article>')
    options=''.join(f'<option value="{t["id"]}">{html.escape(t["name"])}</option>' for t in topics)
    (ROOT/'catalog-review.html').write_text('''<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Catálogo de vocabulario</title><style>body{font:16px system-ui;color:#182646;background:#f3f6fc;max-width:1100px;margin:32px auto;padding:0 20px}article{background:white;border-radius:16px;padding:18px;margin:12px 0}input,select{padding:10px;max-width:100%;margin:5px}h3{margin:0}p{line-height:1.5}.note{color:#934c0b}pre{white-space:pre-wrap;font:13px system-ui}</style><h1>Vocabulario · catálogo completo</h1><p>12 grupos · 32 temas · 690 entradas. 406 URL existentes (sin comprobar descarga), 264 sin imagen y 20 muestras de color. 670 candidatas a ilustración, 10 muestras locales. Ningún cambio aplicado a la app. Las correcciones son propuestas y todas las imágenes requieren revisión.</p><p><a href="outputs/sample-02/index.html">Ver las muestras generadas</a></p><input id="q" placeholder="Buscar palabra o significado"><select id="topic"><option value="">Todos los temas</option>'''+options+'</select><main>'+''.join(cards)+'''</main><script>function filter(){let q=document.querySelector('#q').value.toLowerCase(),t=document.querySelector('#topic').value;document.querySelectorAll('article').forEach(e=>e.hidden=!(e.dataset.search.includes(q)&&(!t||e.dataset.topic===t)))}document.querySelector('#q').oninput=filter;document.querySelector('#topic').onchange=filter;</script></html>''')
    print(json.dumps(catalog['summary'],ensure_ascii=False))

if __name__ == '__main__': build()
