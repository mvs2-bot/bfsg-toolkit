# Macht aus den Webschriften feste Schnitte: TTF für Blender, WOFF2 für den Bericht (src/bericht/, im PDF sauberer als variable Schriften)
import os
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont as fest
hier=os.path.dirname(os.path.abspath(__file__)); os.makedirs(hier+'/aus/schrift',exist_ok=True)
for name,achsen in (('anybody',dict(wght=900,wdth=100)),('atkinson',dict(wght=600))):
    f=fest(TTFont(f'{hier}/../website/schrift/{name}.woff2'),achsen); f.flavor=None; f.save(f'{hier}/aus/schrift/{name}.ttf')
for ziel,name,achsen in (('anybody-900','anybody',dict(wght=900,wdth=100)),('atkinson-400','atkinson',dict(wght=400)),('atkinson-700','atkinson',dict(wght=700))):
    f=fest(TTFont(f'{hier}/../website/schrift/{name}.woff2'),achsen); f.flavor='woff2'; f.save(f'{hier}/../src/bericht/{ziel}.woff2')
