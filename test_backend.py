import os,tempfile,unittest,io
from unittest.mock import Mock,patch
from pathlib import Path
from PIL import Image
import requests,ai
from copy import deepcopy
from engine import DEFAULTS,render,validate
tmp=tempfile.TemporaryDirectory()
os.environ['P2P_DATABASE']=str(Path(tmp.name)/'tests.db')
from app import app
buf=io.BytesIO()
Image.new('RGB',(480,240),'red').save(buf,format='JPEG')
jpg=buf.getvalue()

class Checks(unittest.TestCase):
 def test_accounts(self):
    first,second=app.test_client(),app.test_client()
    def send(c,path,**fields):
        return c.post('/api/'+path,headers={'X-Studio':'1'},json=fields)
    def register(c,email):
        assert send(c,'account',action='register',email=email,password='password-123',name='Demo',role='Designer',area='Pune',goal='Compare locations').status_code==200
    register(first,'first@example.org')
    register(second,'second@example.org')
    cid=send(first,'new',name='Private',role='Designer',site=1,category='Food').json['id']
    aid=first.post('/api/upload/'+str(cid),headers={'X-Studio':'1'},data={'file':(io.BytesIO(jpg),'private.jpg')}).json['id']
    assert second.get('/api/art/'+str(aid)).status_code==404
    assert second.get('/api/campaign/'+str(cid)).status_code==404
    assert not second.get('/api/state').json['campaigns']
    send(first,'account',action='logout')
    assert first.get('/api/state').status_code==401
    send(first,'account',action='login',email='first@example.org',password='password-123')
    assert first.get('/api/state').json['answers']['goal']=='Compare locations'

 def test_geometry(self):
    c=deepcopy(DEFAULTS[2])
    self.assertEqual(render(jpg,3,c)[1]['crop'],50)
    c['fit']='contain'
    self.assertEqual(render(jpg,3,c)[1]['coverage'],50)
    c['quad'][0]=c['quad'][2]
    with self.assertRaises(ValueError):validate(c)

 def test_proofs(self):
    client=app.test_client()
    def post(url,data,form=False):
        return client.post('/api/'+url,headers={'X-Studio':'1'},**({'data':data} if form else {'json':data}))
    post('account',dict(action='register',email='a@example.org',password='test-password',name='Test',role='Designer',area='Pune',goal='Preview'))
    self.assertEqual(client.post('/api/new').status_code,403)
    self.assertEqual(post('new',{'name':'  ','role':'D','site':1}).status_code,400)
    cid=post('new',{'name':'Trial','role':'Designer','site':1}).json['id']
    path='upload/'+str(cid)
    self.assertEqual(post(path,{'file':(io.BytesIO(b'not an image'),'fake.jpg')},True).status_code,400)
    aid=post(path,{'file':(io.BytesIO(jpg),'art.jpg')},True).json['id']
    c=deepcopy(DEFAULTS[0])
    self.assertEqual(post('site/1',c).status_code,403)
    self.assertEqual(post('editor',dict(action='setup',password='temporary-test')).status_code,200)
    self.assertTrue(post('site/1',c).json['locked'])
    self.assertEqual(post('site/1',c).status_code,400)
    c['quad']=[]
    for _ in range(2):self.assertEqual(post('render',dict(aid=aid,site=1,config=c,save=True)).status_code,200)
    current,old=client.get('/api/campaign/'+str(cid)).json['versions']
    vote=dict(reviewer='A',decision='Approved')
    self.assertEqual(post('review/'+old['token'],vote).status_code,409)
    self.assertEqual(post('review/'+current['token'],vote).status_code,200)
    self.assertEqual(post('review/'+current['token'],vote).status_code,409)
    self.assertEqual(client.get('/api/original/'+str(aid)).data,jpg)

 @patch.object(ai.requests,'post')
 def test_provider(self,post):
    for status in (400,401,402,403,404,413,429):
        post.return_value=Mock(status_code=status)
        with self.assertRaises(ai.AIError):ai.critique(jpg,{},'test')
    post.side_effect=requests.Timeout
    with self.assertRaises(ai.AIError):ai.critique(jpg,{},'test')
    post.side_effect=None
    resp=Mock(status_code=200)
    post.return_value=resp
    for raw in [None,{},dict(error='bad'),{'choices':[{'message':{'content':'bad'}}]}]:
        resp.json.return_value=raw
        with self.assertRaises(ai.AIError):ai.critique(jpg,{},'test')
    resp.json.return_value={'choices':[{'message':{'content':[{'text':'Here is JSON {"headline":"a","risk":"b","change":"c"}'}]}}]}
    post.side_effect=[Mock(status_code=503),resp]
    self.assertEqual(ai.critique(jpg,{},'test')['change'],'c')
    post.side_effect=None
    ai.critique(jpg,{'corners':[[.1,.1],[.9,.1],[.9,.5],[.1,.5]]},'test')
    content=post.call_args.kwargs['json']['messages'][0]['content']
    self.assertIn('street view',content[0]['text'])
    import base64,io
    from PIL import Image
    sheet=Image.open(io.BytesIO(base64.b64decode(content[1]['image_url']['url'].split(',')[1])))
    self.assertGreater(sheet.height,min(960,Image.open(io.BytesIO(jpg)).height))
if __name__=='__main__':unittest.main()

