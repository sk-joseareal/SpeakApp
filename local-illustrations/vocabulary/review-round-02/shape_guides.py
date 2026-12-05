"""Original shape guides for local image conditioning; never published as photos."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFilter
R=Path(__file__).resolve().parent/'guides';R.mkdir(exist_ok=True)
def cubic(p0,p1,p2,p3):
 return [tuple((1-t)**3*p0[k]+3*(1-t)**2*t*p1[k]+3*(1-t)*t*t*p2[k]+t**3*p3[k] for k in (0,1)) for t in [i/48 for i in range(49)]]
pts=[]
segments=[((300,100),(295,155),(310,220),(335,250)),((335,250),(390,180),(460,155),(520,205)),((520,205),(660,275),(640,470),(550,565)),((550,565),(460,665),(315,665),(250,585)),((250,585),(225,555),(205,530),(170,525)),((170,525),(155,520),(155,470),(175,470)),((175,470),(210,470),(225,475),(250,495)),((250,495),(330,550),(400,500),(405,425)),((405,425),(415,350),(330,300),(292,255)),((292,255),(255,210),(255,155),(255,100))]
for seg in segments:pts+=cubic(*seg)
im=Image.new('RGB',(768,768),'white');d=ImageDraw.Draw(im);d.polygon(pts,fill='#dca39b');d.ellipse((253,89,301,110),fill='#bf7c78');d.ellipse((151,470,185,525),fill='#bf7c78');im.save(R/'stomach-shape.png')
im=Image.new('RGB',(768,768),'#f1f0eb');d=ImageDraw.Draw(im);skin='#d8ae91'
d.rounded_rectangle((280,540,435,768),radius=35,fill=skin);d.ellipse((225,320,485,640),fill=skin)
for box in [(205,240,272,485),(275,145,339,450),(343,95,409,450),(414,175,478,480)]:d.rounded_rectangle(box,radius=31,fill=skin)
pts=[]
for seg in [((430,470),(500,450),(520,405),(565,370)),((565,370),(605,345),(625,380),(600,410)),((600,410),(560,465),(515,550),(453,590)),((453,590),(420,570),(415,510),(430,470))]:pts+=cubic(*seg)
d.polygon(pts,fill=skin)
for b in [(217,250,260,297),(286,155,328,202),(354,105,398,152),(425,185,467,232)]:d.rounded_rectangle(b,radius=14,fill='#e5c4b1')
im.save(R/'hand-shape.png')
