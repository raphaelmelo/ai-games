import os; os.environ['MUNDO_SAIDA']='/home/claude/partiu-litoral/mundo/saida/'
from comum import *
from scipy.ndimage import map_coordinates
from PIL import Image
M=2048; lx=-10240+5+10.*np.arange(M); X,Z=np.meshgrid(lx.astype('f4'),lx.astype('f4')); t=suave(-1400,1400,Z); rx=(-384+(X+84)/.42)*(1-t)+(-424+(X-2)/.42)*t; rz=(-2961+(Z+518)/.42)*(1-t)+(2809+(Z-874)/.42)*t; E,N=utm(rx,rz)
b={k:s2(JUL,k,'longe') for k in('red','green','blue','nir')}; e,n,r=b['red'][1:]; f=lambda a:map_coordinates(a[0],[(n-N)/r-.5,(E-e)/r-.5],order=1,mode='nearest'); q={k:f(v) for k,v in b.items()}
im=np.clip((np.dstack([q[k] for k in('red','green','blue')])-.006)/.27,0,1)**(1/2.2); grava_img(SAIDA+'cor_longe.webp',Image.fromarray(u8(im)),quality=88,method=4)
ag=suave(0,.15,(q['green']-q['nir'])/(q['green']+q['nir']+1e-4)); nd=(q['nir']-q['red'])/(q['nir']+q['red']+1e-4); ma=suave(.55,.75,nd)*(1-ag); ur=suave(.5,.2,nd)*(1-ag); grava_img(SAIDA+'tipo_longe.webp',Image.fromarray(np.dstack([u8(ag),u8(ma),u8(ur)])),quality=92,method=4)
