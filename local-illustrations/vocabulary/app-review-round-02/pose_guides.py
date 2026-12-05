import json
from pathlib import Path
from PIL import Image,ImageDraw
R=Path(__file__).resolve().parent;G=R/'guides';G.mkdir(exist_ok=True)
im=Image.new('RGB',(512,512),'white');d=ImageDraw.Draw(im);skin='#edb28a'
d.rounded_rectangle((95,65,215,355),radius=60,fill=skin);d.rounded_rectangle((130,250,405,365),radius=52,fill=skin);d.ellipse((355,230,450,358),fill=skin);d.arc((100,260,220,370),20,145,fill='#cc8d68',width=4);im.save(G/'arm.png')
im=Image.new('RGB',(512,512),'white');d=ImageDraw.Draw(im)
d.polygon([(200,0),(285,0),(285,120),(365,145),(422,210),(440,512),(190,512),(177,306),(140,245),(80,140),(53,0),(135,0),(155,112),(185,170),(205,185)],fill=skin)
d.polygon([(228,190),(285,170),(369,210),(416,512),(206,512),(195,303)],fill='#edf0ec');d.arc((130,180,210,310),290,95,fill='#c98a67',width=5);im.save(G/'armpit.png')
plan=json.loads((R/'generation-plan.json').read_text());by={e['id']:e for e in plan['entries']};p=R/'refinements.json';r=json.loads(p.read_text()) if p.exists() else {}
for i,name,subject in [(28,'arm','One complete simple anatomically coherent human arm from the rounded shoulder cap through the elbow to a relaxed closed hand. The upper arm descends vertically; the forearm extends horizontally to the right in a natural ninety-degree elbow bend. Show the entire arm, not a close-up hand.'),(29,'armpit','Close educational detail of the exposed armpit beneath ONE naturally raised upper arm. The arm is connected to its shoulder on the same side of the torso. Crop includes shoulder, side of torso and the raised upper arm only, no bent forearm, hand or face. Plain modest light sleeveless top. The armpit hollow is centered and clear.')]:
 r[f'vocab-{i:04d}']={'references':[plan['style_reference'],str((G/(name+'.png')).resolve())],'prompt':'Image 1 is ONLY the polished rounded 3D cartoon rendering style. Image 2 is ONLY the exact anatomical pose guide. Refine the guide into the same smooth rounded 3D cartoon illustration, preserving its anatomical connections. '+subject+' Natural warm peach skin, soft shading, white background, no text, blue skin, extra limbs or photographic skin texture.'}
p.write_text(json.dumps(r,ensure_ascii=False,indent=2)+'\n')
