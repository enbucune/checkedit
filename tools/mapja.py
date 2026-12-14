"""Vẽ public/map-ja.webp: xóa chữ tiếng Việt trên ảnh bản đồ gốc và in lại tên tiếng Nhật."""
import json, os, sys, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage
R=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..') + '/'
m=json.load(open(R+'public/data/world.json'))
import re; NAMES = dict(re.findall(r'"([^"]+)": "([^"]+)"', open(os.path.join(R, 'src/ja.js')).read()))
im=Image.open(R+'public/map.webp').convert('RGB'); A=np.asarray(im).astype(np.float32)
H,W,_=A.shape
lum=A.mean(2); sat=A.max(2)-A.min(2)
mask=np.zeros((H,W),bool)
labels=[]  # (text, cx, cy, kind)
def win(x0,y0,x1,y1,light=False):
    x0,y0,x1,y1=[int(v) for v in (max(0,x0),max(0,y0),min(W,x1),min(H,y1))]
    l=lum[y0:y1,x0:x1]; s=sat[y0:y1,x0:x1]
    ink=(l<85) if not light else (l>200)
    near=ndimage.binary_dilation(ink,iterations=3)
    halo=near&((l>150) if not light else (l<1))
    t=ndimage.binary_dilation(ink,iterations=1)|halo
    mask[y0:y1,x0:x1]|=t
    ys,xs=np.nonzero(ink)
    if len(xs)==0: return (x0+x1)/2,(y0+y1)/2
    return x0+(xs.min()+xs.max())/2, y0+(ys.min()+ys.max())/2
caps={c['region']:c for c in m['cities'] if c['kind']=='capital'}
for c in m['cities']:
    x,y=c['x'],c['y']
    if c['kind']=='capital':
        cx,cy=win(x+10,y-11,x+100,y+11); labels.append((NAMES[c['name']],x+12,y,'cap'))
    else:
        cx,cy=win(x-6,y-28,x+86,y+1); labels.append((NAMES[c['name']],x+2,y-16,'city'))
for r in m['regions']:
    c=caps[r['id']]; cx,cy=win(c['x']-85,c['y']-68,c['x']+140,c['y']-13); labels.append((NAMES[r['name']],cx,cy,'region'))
for s in m['seas']:
    cx,cy=win(s['x']-80,s['y']-30,s['x']+75,s['y']+30,light=True); labels.append((NAMES[s['name']],s['x'],s['y'],'sea'))
# tiêu đề
win(60,40,370,100)
# fill
fill=A.copy()
idx=ndimage.distance_transform_edt(mask,return_distances=False,return_indices=True)
fill=A[idx[0],idx[1]]
bl=np.stack([ndimage.gaussian_filter(fill[...,k],3) for k in range(3)],2)
out=np.where(mask[...,None],bl,A)
img=Image.fromarray(out.clip(0,255).astype(np.uint8))
# chú thích: phủ màu giấy
d=ImageDraw.Draw(img)
L=np.asarray(im)[790:1030,80:190].reshape(-1,3); paper=tuple(int(v) for v in np.median(L[L.mean(1)>170],0))
d.rectangle((72,778,192,1030),fill=paper)
FW6='/System/Library/Fonts/ヒラギノ角ゴシック W6.ttc'; FW3='/System/Library/Fonts/ヒラギノ角ゴシック W3.ttc'
def T(xy,t,size,fill,stroke,sw,anchor='mm',font=FW6):
    d.text(xy,t,font=ImageFont.truetype(font,size),fill=fill,stroke_width=sw,stroke_fill=stroke,anchor=anchor)
INK=(52,38,28); CREAM=(246,238,214)
d.text((95,792),'凡例',font=ImageFont.truetype(FW6,16),fill=INK,anchor='mm')
items=['首都','大都市','都市・町','国境','幹線道路','地方道','川・湖','山脈','森林','平野','丘陵・高原','沼地','砂漠','湿地']
for i,t in enumerate(items): d.text((76,817+i*14.7),t,font=ImageFont.truetype(FW3,11),fill=INK,anchor='lm')
T((215,72),'世界地図',40,INK,None,0)
for t,x,y,k in labels:
    if k=='city': T((x,y),t,13,INK,CREAM,2,'lm')
    elif k=='cap': T((x,y),t,15,INK,CREAM,2,'lm')
    elif k=='region':
        n=len(t); gap=50
        for i,ch in enumerate(t): T((x+(i-(n-1)/2)*gap,y),ch,36,(40,34,48),CREAM,3)
    else: T((x,y),t,22,(238,246,250),(38,78,104),2)
img.save(R+'public/map-ja.webp',quality=90)

