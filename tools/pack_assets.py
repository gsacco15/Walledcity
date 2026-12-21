"""raw cache -> game assets. argv: raw_dir dl_dir node_dir"""
import sys,os,glob,subprocess as sp
from concurrent.futures import ThreadPoolExecutor as P
from PIL import Image
R,D,N=sys.argv[1:4]; A=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','assets')
def tex(f):
    n=os.path.basename(f)[:-4]; o=f'{A}/tex/{n}.webp'
    Image.open(f).convert('RGB').save(o,quality=80 if n.endswith('diff') else 84 if n.endswith('nor') else 70,method=4)
def mod(d):
    n=os.path.basename(d.rstrip('/')); o=f'{A}/models/{n}.glb'
    r=sp.run([f'{N}/node_modules/.bin/gltf-transform','optimize',f'{d}/{n}.gltf',o,'--compress','quantize','--texture-compress','webp','--texture-size','512','--simplify','true','--simplify-error','0.004','--simplify-ratio','0.12','--instance','false','--palette','false'],capture_output=True,text=True)
    if r.returncode: print(n,r.stderr[-300:])
with P(4) as p:
    a=list(p.map(tex,glob.glob(R+'/tex/*.jpg'))); b=list(p.map(mod,glob.glob(R+'/models/*/')))
