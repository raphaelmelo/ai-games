import numpy as np, rasterio
from rasterio.merge import merge
from rasterio.warp import reproject, Resampling
from rasterio.transform import from_origin
from PIL import Image, ImageDraw
from pyproj import Transformer
import os
B='/home/claude/partiu-litoral/mundo/bruto/'
src=[rasterio.open(B+f) for f in ('dem_S24.tif','dem_S25.tif') if os.path.exists(B+f) and os.path.getsize(B+f)>1e5]
print([s.bounds for s in src])
m,t=merge(src)
E0,N1,W,H,c=369000,7352000,14000,10000,10
out=np.zeros((H//c,W//c),'f4'); reproject(m[0],out,src_transform=t,src_crs=src[0].crs,dst_transform=from_origin(E0,N1,c,c),dst_crs='EPSG:32723',resampling=Resampling.cubic)
np.save(B+'dem10.npy',out); print(out.min(),out.max())
gy,gx=np.gradient(out,c); sh=np.clip(.55+.9*(-gx*.7+gy*.7)/np.sqrt(1+gx**2+gy**2),0,1)
img=np.dstack([sh*255]*3).astype('u1'); img[out<=0.3]=(40,90,120)
im=Image.fromarray(img); d=ImageDraw.Draw(im); T=Transformer.from_crs(4326,32723,always_xy=True)
P={'Maluf':(-23.9946,-46.2490),'Enseada':(-23.9894,-46.2255),'Acqua Mundo':(-23.9866,-46.2320),'Sorocotuba':(-23.9825,-46.1864),'Eden':(-23.9871,-46.1864),'Mar Casado':(-23.9723,-46.1860),'Pitangueiras':(-23.9993,-46.2584),'Pernambuco':(-23.9664,-46.1839),'Pompeba':(-24.0017,-46.2547)}
for k,(la,lo) in P.items():
    x,y=T.transform(lo,la); px,py=(x-E0)/c,(N1-y)/c; d.ellipse([px-4,py-4,px+4,py+4],outline=(255,60,0),width=2); d.text((px+6,py-6),f'{k} {int(x)},{int(y)}',fill=(255,220,0)); print(k,round(x),round(y),'alt max 60m',out[max(0,int(py)-6):int(py)+7,max(0,int(px)-6):int(px)+7].max().round(1))
im.save('/home/claude/partiu-litoral/fotos/_quadro_dem.png'); print(im.size)
# picos
from scipy.ndimage import maximum_filter
mx=(maximum_filter(out,41)==out)&(out>60); 
for r,cc in zip(*np.nonzero(mx)): print('pico',E0+cc*c,N1-r*c,round(float(out[r,cc])),end=' | ')
