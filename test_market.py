import subprocess,sys,unittest

class MarketTests(unittest.TestCase):
    def test_market(self):
        # The Flask module binds its database path at import time.
        subprocess.run([sys.executable, __file__],check=True)

if __name__ == '__main__':
    import os,tempfile
    from pathlib import Path
    tmp=tempfile.TemporaryDirectory()
    os.environ['P2P_DATABASE']=str(Path(tmp.name)/'market.db')
    from app import app
    from PIL import Image
    from io import BytesIO
    app.testing=True
    owner=app.test_client()
    mgr=app.test_client()
    def post(c,route,obj,status=200,form=False):
        r=c.post('/api/'+route,headers={'X-Studio':'1'},**({'data':obj} if form else {'json':obj}))
        assert r.status_code==status,(r.status_code,route,r.get_json())
        return r.json
    for c in [owner,mgr]: post(c,'account',dict(dict(action='register',email='a@example.org',password='test-password',name='Test',role='Designer',area='Pune',goal='Preview'),email=str(id(c))+'@example.org'))
    def submit(w,h,status):
        data=BytesIO()
        Image.new('RGB',(w,h),'#ccc').save(data,'PNG')
        return post(owner,'submit',dict(title='Test',area='Pune',company='Demo',contact='Owner',email='demo@example.com',phone='0000000000',address='Pune',lat=18.62,lng=73.87,ratio=2,rent=16000,production=1000,photos=[(BytesIO(data.getvalue()),'a.png'),(BytesIO(data.getvalue()),'b.png')]),status,True)
    submit(400,400,400)
    first=submit(1280,720,200)['id']
    second=submit(1280,720,200)['id']
    assert len(owner.get('/api/state').json['boards'])==3
    assert owner.get('/api/submissions').status_code==403
    assert owner.get('/api/listing-photo/1/0').status_code==403
    post(owner,'moderate/1',dict(action='Approve'),403)
    post(mgr,'editor',dict(action='setup',password='temporary-testing'))
    post(mgr,'moderate/'+str(first),dict(action='Reject',note='Wrong location'))
    sid=post(mgr,'moderate/'+str(second),dict(action='Approve'))['site']
    assert sid==4 and owner.get('/api/listing-photo/2/1').status_code==200
    post(mgr,'moderate/2',dict(action='Approve'),400)
    config=owner.get('/api/state').json['sites'][-1]
    assert config['site']==4
    cid=post(owner,'new',dict(name='Local test',site=4,role='Designer'))['id']
    pic=owner.get('/api/listing-photo/2/0').data
    aid=post(owner,'upload/'+str(cid),dict(file=(BytesIO(pic),'art.jpg')),200,True)['id']
    req=dict(aid=aid,config=config,site=4,save=True)
    post(owner,'render',req,400)
    post(mgr,'site/4',config)
    preview=dict(req,save=False,stamp=111,base=0)
    post(owner,'render',preview)
    assert owner.get('/api/campaign/'+str(cid)).json['draft']['aid']==aid
    post(owner,'render',req)
    assert 'draft' not in owner.get('/api/campaign/'+str(cid)).json
    post(owner,'render',preview,409)
    post(owner,'site/4',dict(unlock=True),403)
    q=dict(days=30,budget=18000,ratio=2,extra=0)
    assert post(owner,'rank',q)[0]['total']==17000
    assert post(owner,'rank',dict(q,exclude=True))[0]['site']==4
    post(owner,'star/4',{})
    assert len(post(owner,'rank',dict(q,onlySaved=True)))==1
    post(owner,'save',dict(q,kind='plan',name='Plan'))
    post(owner,'save',dict(kind='request',service='Print',message='Test',site=4))
    post(owner,'profile',dict(name='Designer',role='Designer',plan='Agency Pro'))
    row=owner.get('/api/state').json['boards'][-1]
    post(mgr,'listing/4',dict(row,rent=24000))
    assert post(owner,'rank',q)[0]['left']==-7000
    assert owner.get('/api/state').json['saved'][1]['body']['rows'][0]['total']==17000
    post(mgr,'editor',dict(action='logout'))
    assert mgr.get('/api/submissions').status_code==403
    print('PASS: access controls, HD uploads, moderation, publishing, custom geometry, recommendation, persistence, history')
