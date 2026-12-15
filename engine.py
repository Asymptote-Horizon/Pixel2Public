"""Planar projection onto a hand-calibrated street photograph."""
import io, math
from pathlib import Path
import cv2 as cv
import numpy as np
from PIL import Image, ImageOps, UnidentifiedImageError

ROOT=Path(__file__).resolve().parent
cv.setNumThreads(2)
def template(i,name,w,h,ratio,quad,masks):
    def norm(points):
        return [[x/w,y/h] for x,y in points]
    return dict(site=i,title=name,quad=norm(quad),masks=list(map(norm,masks)),ratio=ratio,
                brightness=94,contrast=94,saturation=89,opacity=99,blur=.45,fit='cover',
                x=50,y=50,zoom=100,locked=False,lat=None,lng=None)

DEFAULTS=[
 template(1,'Market bend',703,920,2,[(226,310),(566,152),(576,395),(226,488)],[
 [(353,455),(358,319),(326,368),(344,372),(331,365),(358,311),(362,262),(368,262),(366,306),(423,249),(418,242),(453,220),(466,236),(436,256),(426,251),(367,314),(366,458)],
 [(214,319),(580,300),(580,301),(214,321)],[(216,366),(486,437),(482,437),(217,367)]]),
 template(2,'Signal crossing',424,920,1.35,[(108,265),(325,251),(350,458),(84,465)],[
 [(308,466),(309,434),(339,383),(339,361),(346,361),(348,389),(343,386),(314,438),(314,465)],
 [(162,460),(162,378),(157,378),(157,363),(168,362),(169,377),(166,378),(167,461)],
 [(150,457),(301,466),(293,480),(149,472)],[(83,458),(103,437),(118,436),(107,424),(119,429),(125,442),(138,424),(155,430),(141,431),(132,442),(152,433),(160,438),(140,441),(125,452),(121,470),(83,470)]]),
 template(3,'Twin skyline',690,920,1,[(176,265),(414,289),(432,549),(187,551)],[
 [(181,532),(197,535),(209,539),(216,547),(226,546),(231,554),(181,557)]])]
def validate(c):
    def number(x,a,b):
        if type(x) not in (float,int) or not a<=x<=b: raise ValueError('Parameter outside range')
    def points(arr,n,m):
        if not isinstance(arr,list) or not n<=len(arr)<=m: raise ValueError('Incomplete shape')
        for p in arr:
            if not isinstance(p,list) or len(p)!=2: raise ValueError('Invalid point')
            for v in p: number(v,0,1)
    points(c['quad'],4,4)
    q=np.float32(c['quad'])
    if not cv.isContourConvex(q) or cv.contourArea(q,oriented=True)<.001: raise ValueError('Keep the four corners clockwise and separated.')
    if not isinstance(c['masks'],list) or len(c['masks'])>50: raise ValueError('Too many masks')
    for mask in c['masks']: points(mask,3,1000)
    for k,a,b in [('ratio',.25,8),('zoom',100,250),('brightness',30,170),('contrast',30,170),('saturation',0,180),('opacity',5,100),('blur',0,5),('x',0,100),('y',0,100)]:
        number(c[k],a,b)
    if c['fit'] not in ['cover','contain','stretch']: raise ValueError('Unknown fit')
    if c.get('lat')!=None or c.get('lng')!=None:
        number(c['lat'],-90,90);number(c['lng'],-180,180)
    return c

def read_art(data):
    try:
        a=Image.open(io.BytesIO(data),formats=['JPEG','PNG','WEBP'])
        if a.width*a.height>24000000 or min(a.size)<8: raise ValueError('Choose an image between 8 px per side and 24 megapixels.')
        a=ImageOps.exif_transpose(a).convert('RGBA')
        orig=a.size
        a.thumbnail((3200,3200))
        bg=Image.new('RGB',a.size,'white')
        bg.paste(a,mask=a.getchannel('A'))
        return np.array(bg),orig
    except (OSError,Image.DecompressionBombError,UnidentifiedImageError):
        raise ValueError('Choose a readable PNG, JPEG or WebP file.')

def encode(a,quality=94):
    return cv.imencode('.jpg',cv.cvtColor(a,cv.COLOR_RGB2BGR),[cv.IMWRITE_JPEG_QUALITY,quality])[1].tobytes()

def render(art,site,c,source=None):
    validate(c)
    img,orig=read_art(art)
    bg=np.array(Image.open(source or ROOT/f'templates/site{site}.jpg').convert('RGB'))
    H,W=bg.shape[:2]
    h,w=img.shape[:2]
    r=c['ratio']
    sx,sy=r/w,1/h
    if c['fit']!='stretch':
        sx=sy=(max if c['fit']=='cover' else min)(sx,sy)
    u,v=w*sx/r*c['zoom']/100,h*sy*c['zoom']/100
    dx,dy=(1-u)*c['x']/100,(1-v)*c['y']/100
    quad=np.float32(c['quad'])*np.float32([W,H])
    transform=cv.getPerspectiveTransform(np.float32([[0,0],[1,0],[1,1],[0,1]]),quad)
    transform=transform@np.array([[u/w,0,dx],[0,v/h,dy],[0,0,1]])
    roi=cv.warpPerspective(img,transform,(W,H),borderValue=(255,255,255))
    roi=cv.addWeighted(roi,c['saturation']/100,cv.cvtColor(cv.cvtColor(roi,cv.COLOR_RGB2GRAY),cv.COLOR_GRAY2RGB),1-c['saturation']/100,0)
    roi=np.clip(((roi.astype('float32')-128)*c['contrast']/100+128)*c['brightness']/100,0,255)
    if c['blur']: roi=cv.GaussianBlur(roi,(0,0),c['blur'])
    mask=np.zeros((H,W),np.uint8)
    cv.fillConvexPoly(mask,np.rint(quad).astype('int32'),255)
    total=cv.countNonZero(mask)
    for p in c['masks']: cv.fillPoly(mask,[np.rint(np.array(p)*[W,H]).astype('int32')],0)
    visible=cv.countNonZero(mask)
    alpha=cv.GaussianBlur(mask,(3,3),.55)[:,:,None].astype('float32')*(c['opacity']/25500)
    composite=(bg*(1-alpha)+roi*alpha).astype('uint8')
    return encode(composite),dict(width=orig[0],height=orig[1],crop=round(100*(1-min(1,1/u)*min(1,1/v)),1),
        coverage=round(100*min(1,u)*min(1,v),1),masked=round(100*(1-visible/total),1),
        frame=round(100*visible/(W*H),1),distorted=c['fit']=='stretch' and abs(w/h-r)>.01)

