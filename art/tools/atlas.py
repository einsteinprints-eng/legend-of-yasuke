import sys, json, base64, io, numpy as np
from PIL import Image
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from slice import slice_sheet
SH='/mnt/project-files/legend-of-yasuke/art/sheets/'
def frames(sheet, colgap=10, rowgap=20):
    im,b=slice_sheet(SH+sheet, colgap=colgap, rowgap=rowgap)
    return im,b
def prep(im, box, scale, crop=None, torso=False):
    x0,y0,x1,y1=box
    if crop: x0,x1=x0+crop[0], x0+crop[1]
    c=im.crop((x0,y0,x1,y1))
    a=np.array(c)[...,3]>60
    # foot pivot: mean x of opaque pixels in bottom 10% rows
    h=a.shape[0]; rows=a[int(h*0.25):int(h*0.55)] if torso else a[int(h*0.9):]
    xs=np.where(rows)[1]; px=xs.mean() if len(xs) else a.shape[1]/2
    w2=max(1,round(c.width*scale)); h2=max(1,round(c.height*scale))
    s=c.resize((w2,h2), Image.LANCZOS)
    ar=np.array(s); al=ar[...,3]
    ar[...,3]=np.where(al>110,255,0)
    return Image.fromarray(ar), px*scale
def build(name, items):
    # items: list of (key, img, pivx)
    W=sum(i[1].width+2 for i in items); Hh=max(i[1].height for i in items)
    at=Image.new('RGBA',(W,Hh),(0,0,0,0)); x=0; meta={}
    for k,img,pv in items:
        at.paste(img,(x,0)); meta[k]=[x,0,img.width,img.height,round(pv,1),img.height]; x+=img.width+2
    buf=io.BytesIO(); at.save(buf,'PNG',optimize=True)
    pass
    return {'src':'data:image/png;base64,'+base64.b64encode(buf.getvalue()).decode(),'f':meta}, len(buf.getvalue())
out={}
# Yasuke
im,b=frames('yasuke.png',10)
names=['idle','runA','runB','crouch','jump','brace','windup','impact','recover','throw','recoil','kneel']
YS=80/324
items=[]
for n,bx in zip(names,b):
    crop=None
    if n=='throw': crop=(0,267)
    img,pv=prep(im,bx,YS,crop,n in ('runA','runB','jump')); items.append((n,img,pv))
im5,b5=frames('yasuke.png',5)
seal=[x for x in b5 if x[2]-x[0]==77][0]
img,pv=prep(im5,seal,YS); items.append(('bseal',img,img.width/2))
out['yasuke'],n1=build('yasuke',items)
# Shiori (faces left)
im,b=frames('shiori.png',10)
SS=66/303
items=[]
for n,bx in zip(['idle','sprint','perch','dart','recoil'],b):
    img,pv=prep(im,bx,SS,(140,bx[2]-bx[0]) if n=='dart' else None, n in ('sprint','perch')); items.append((n,img,pv))
out['shiori'],n2=build('shiori',items)
# seals
im,b=frames('seals.png',10)
items=[]
for n,bx in zip(['ember','tide','gale'],b):
    img,pv=prep(im,bx,30/560); items.append((n,img,img.width/2))
out['seals'],n3=build('seals',items)
# hana idle, ren gesture (cutscene frame 0)
im,b=frames('hana.png',10); img,pv=prep(im,b[0],78/417); items=[('idle',img,pv)]
img,pv=prep(im,b[7],78/417*0.97); items.append(('reach',img,pv))
out['hana'],n4=build('hana',items)
im,b=frames('cutscene.png',10)
img,pv=prep(im,b[0],60/349); out['ren'],n5=build('ren',[('give',img,pv)])
# spear guard (faces right): scaled so helmet to feet matches Yasuke's 80; pivot on the helmet
im,b=frames('guard.png',25)
GS=80/287
A=np.array(im)[...,3]>60
items=[]
for n,bx in zip(['stand','walkA','walkB','ready','thrust','defeat'],b):
    img,pv=prep(im,bx,GS)
    x0,y0,x1,y1=bx; m=A[y0:y1,x0:x1]; top=int(np.argmax(m.sum(1)>25)); xs=np.where(m[top:top+25])[1]
    pv=(img.width/2) if n=='defeat' else xs.mean()*GS
    items.append((n,img,pv))
out['guard'],n6=build('guard',items)
# charm pilgrim (faces right): 75% of Yasuke's height; pivot on the feet
im,b=frames('pilgrim.png',25)
PS=60/236
items=[]
for n,bx in zip(['stand','walk','cast','defeat'],b):
    img,pv=prep(im,bx,PS); items.append((n,img,pv))
out['pilgrim'],n7=build('pilgrim',items)
# Nami (faces left): leap and fan sweep touch on the sheet, so they are split by hand at x 832
im,b=frames('nami.png',10)
NS=68/292
nb=[b[0], b[1], (605, 29, 832, 274), (832, 71, 1263, 333), b[3]]
items=[]
for n,bx in zip(['idle','crouch','leap','sweep','stagger'],nb):
    bx=tuple(int(v) for v in bx)
    img,pv=prep(im,bx,NS,None,n=='leap')
    if n=='sweep':  # pivot on her feet, not the wind swirl
        A2=np.array(im)[bx[1]:bx[3],bx[0]:bx[2],3]>60; h=A2.shape[0]; xs=np.where(A2[int(h*0.9):])[1]; xs=xs[xs>A2.shape[1]*0.35]; pv=xs.mean()*NS
    items.append((n,img,pv))
out['nami'],n8=build('nami',items)
json.dump(out,open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'atlas.json'),'w'))
print(n1,n2,n3,n4,n5, {k:v['f'] for k,v in out.items()})
