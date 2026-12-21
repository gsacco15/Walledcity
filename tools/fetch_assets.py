"""Download CC0 materials, props and sky from Poly Haven into a raw cache dir (argv[1])."""
import json,sys,os,urllib.request as u
from concurrent.futures import ThreadPoolExecutor as P
R=sys.argv[1]
TEX="""concrete_wall_004 worn_plaster_wall damaged_plaster painted_plaster_wall green_metal_rust rusty_metal_02 corrugated_iron_02 rusty_corrugated_iron square_tiled_wall dirty_tiles
interior_tiles concrete_floor_worn_001 dirty_concrete concrete_floor_damaged_01 wood_peeling_paint_weathered old_wood_floor plywood rough_plaster_brick_02 rusty_metal_shutter long_white_tiles
blue_plaster_weathered worn_mossy_plasterwall worn_tile_floor floor_tiles_02 painted_metal_shutter metal_plate""".split()
MOD="""exterior_aircon_unit BarberShopChair_01 Television_01 korean_public_payphone_01 chinese_cabinet chinese_stool chinese_tea_table folding_wooden_stool plastic_monobloc_chair_01 metal_stool_01
small_lpg_tank propane_tank trashbag plastic_crate_01 plastic_crate_02 cardboard_box_01 power_box_01 utility_box_01 mounted_fluorescent_lights wall_clock ceiling_fan electric_stove brass_pot_01 pot_enamel_01
vintage_day_bed old_bed_frame wooden_crate_01 metal_trash_can street_rat potted_plant_01 potted_plant_02 potted_plant_04 industrial_pastic_container wicker_basket_01 plastic_broom wooden_ladder
steel_frame_shelves_01 wooden_bucket_01 tea_set_01 old_tyre hand_truck round_wooden_table_01 painted_wooden_cabinet boombox plastic_jerrycan rollershutter_door drawer_cabinet barrel_03 Barrel_02
wooden_stool_01 shrub_02 fern_02 weed_plant_02 chemistry_set metal_office_desk vintage_electric_kettle hanging_picture_frame_01 modular_airduct_circular_01 industrial_wall_lamp cement_bag""".split()
SKY=["qwantani_dusk_2_puresky"]
def get(url,mode=None):
    for i in range(4):
        try: return u.urlopen(u.Request(url,headers={'User-Agent':'asset-fetch/1.0'}),timeout=60).read()
        except Exception as e: err=e
    raise err
def save(url,p):
    if os.path.exists(p) and os.path.getsize(p): return
    os.makedirs(os.path.dirname(p),exist_ok=True); open(p,'wb').write(get(url))
def tex(n):
    d=json.loads(get('https://api.polyhaven.com/files/'+n))
    for k,o in(('Diffuse','diff'),('nor_gl','nor'),('arm','arm')):
        if k not in d: print('missing',n,k); continue
        save(d[k]['1k']['jpg']['url'],f'{R}/tex/{n}_{o}.jpg')
def mod(n):
    d=json.loads(get('https://api.polyhaven.com/files/'+n))['gltf']['1k']['gltf']
    save(d['url'],f'{R}/models/{n}/{n}.gltf')
    for f,i in d['include'].items(): save(i['url'],f'{R}/models/{n}/{f}')
def sky(n):
    d=json.loads(get('https://api.polyhaven.com/files/'+n))['hdri']
    save(d['2k']['hdr']['url'],f'{R}/sky/{n}.hdr')
def run(a):
    f,n=a
    try: f(n)
    except Exception as e: print('FAIL',n,e)
with P(16) as p: list(p.map(run,[(tex,n) for n in TEX]+[(mod,n) for n in MOD]+[(sky,n) for n in SKY]))
