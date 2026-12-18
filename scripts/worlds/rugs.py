"""Draws the four carpets of the path: blender -b --factory-startup -P rugs.py -- out_folder"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from medina import *
OUT = Path(sys.argv[-1])
for i, m in enumerate(rugs):
    img = next(n for n in m.node_tree.nodes if n.type == 'TEX_IMAGE').image
    img.filepath_raw = str(OUT / f'rug-{i}.png'); img.file_format = 'PNG'; img.save()
