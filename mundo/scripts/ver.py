"""Previas rapidas: sombreado do relevo com o sol do jogo."""
from comum import *
from PIL import Image
def le(nome,t='<f4'): return np.memmap(SAIDA+nome,dtype=t,mode='r',shape=(NZ,NX))
def sombra(h,cel=2.0,exag=1.0,amb=.35):
    gz,gx=np.gradient(np.asarray(h,'f4'),cel); gx*=exag; gz*=exag
    n=np.sqrt(1+gx*gx+gz*gz); s=np.clip((-gx*SOL[0]+SOL[1]-gz*SOL[2])/n,0,1); return amb*(1/n)+(1-amb)*s
if __name__=='__main__':
    p=int(sys.argv[1]) if len(sys.argv)>1 else 4
    h=le('altura.f32')[::p,::p]; s=sombra(h,2*p); im=np.dstack([s,s,s]); im[h<=0]*=np.array([.35,.6,.75]); Image.fromarray(u8(np.clip(im*1.2,0,1))).save('/tmp/claude-0/s/182227891979/scratchpad/ver.png')
