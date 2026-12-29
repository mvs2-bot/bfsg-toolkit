# Macht aus den Webschriften feste TTF-Schnitte, die Blender lesen kann
import os
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont as fest
hier=os.path.dirname(os.path.abspath(__file__)); os.makedirs(hier+'/aus/schrift',exist_ok=True)
for name,achsen in (('anybody',dict(wght=900,wdth=100)),('atkinson',dict(wght=600))):
    f=fest(TTFont(f'{hier}/../website/schrift/{name}.woff2'),achsen); f.flavor=None; f.save(f'{hier}/aus/schrift/{name}.ttf')
