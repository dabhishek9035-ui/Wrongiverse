"""Generate a seeded orbital sky texture from noise and a spherical limb."""
from pathlib import Path
import numpy as np
from scipy.ndimage import map_coordinates
from PIL import Image,ImageDraw
rng=np.random.default_rng(419)
h,w=1200,1920
y,x=np.mgrid[:h,:w].astype('f')/h
def noise(n,u=x,v=y):
    return map_coordinates(rng.random((n*2+5,n*2+5),dtype='f'),[v*n,u*n],order=1,mode='wrap')-.5
def rgb(a,color):
    return a[:,:,None]*np.array(color,dtype='f')
d=2.35-np.hypot(x-.20,y-2.78)
cloud=sum(noise(i)*(.8**j) for j,i in enumerate([4,10,22,53,115,240,600]))
sky=rgb(np.ones_like(d),[4,8,20])+rgb(np.exp(-((x+y*.7-1.2)*1.7)**2)*(.54+cloud*.39),[23,36,78])
sky+=rgb(np.exp(-abs(d)*8),[11,39,92])
for i in range(4100):
    a,b=rng.integers(3,h-3),rng.integers(3,w-3)
    power=rng.random()**3
    sky[a,b]+=power*220
    if power>.84:
        sky[a-1:a+2,b-1:b+2]+=power*63
        sky[a-3:a+4,b-3:b+4]+=power*11
u=x*.85+cloud*.045
v=np.sqrt(abs(d))*.98+cloud*.064
land=sum(noise(n,u,v)*.86**j for j,n in enumerate([6,13,26,49,93,188,370,770]))
sun=.29+.71*np.exp(-((x-.42)*2.4)**2)
planet=rgb(np.exp(-abs(d)*7)*sun,[10,59,143])+rgb(np.maximum(0,land+.24)*sun*np.exp(-abs(d)*6),[90,123,156])
img=np.where((d>0)[:,:,None],planet,sky)
img+=rgb(np.exp(-abs(d)*33)*sun,[21,94,185])+rgb(np.exp(-abs(d)*240)*sun,[135,173,199])
img+=rng.normal(0,1.25,d.shape)[:,:,None]
Image.fromarray(np.uint8(img.clip(0,255))).save(Path(__file__).parents[1]/'public/orbit.webp',quality=94)
