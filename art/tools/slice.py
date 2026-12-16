import sys, json, numpy as np
from PIL import Image
def bands(prof, thr, mingap):
    on = prof > thr
    segs=[]; i=0; n=len(on)
    while i<n:
        if on[i]:
            j=i
            while j<n:
                # extend while gap < mingap
                k=j
                while k<n and on[k]: k+=1
                g=k
                while g<n and not on[g]: g+=1
                if g<n and g-k<mingap: j=g; continue
                j=k; break
            segs.append((i,j)); i=j
        else: i+=1
    return segs
def slice_sheet(path, rowgap=20, colgap=25, athr=60, minarea=400):
    im=Image.open(path).convert('RGBA'); a=np.array(im)[...,3]
    m=a>athr
    out=[]
    for (y0,y1) in bands(m.sum(1),2,rowgap):
        sub=m[y0:y1]
        for (x0,x1) in bands(sub.sum(0),1,colgap):
            box=m[y0:y1,x0:x1]; ys=np.where(box.any(1))[0]
            if box.sum()<minarea: continue
            out.append((x0,y0+ys[0],x1,y0+ys[-1]+1))
    return im,out
if __name__=='__main__':
    for p in sys.argv[1:]:
        im,boxes=slice_sheet(p)
        print(p, len(boxes), [(b[2]-b[0],b[3]-b[1]) for b in boxes])
