import unittest,time,secrets
from unittest.mock import patch
from test_backend import app

class Extras(unittest.TestCase):
 def test_contact_and_pass(self):
    c=app.test_client()
    def post(route,**body):
        return c.post('/api/'+route,json=body,headers={'X-Studio':'1'})
    assert post('account',action='register',email='pass@example.com',password='long-password',name='Owner',area='Pune',role='Designer',goal='Preview').status_code==200
    assert post('messages',site=1,service='Price',message='When?').json['team']
    msg=c.get('/api/messages').json[0]
    assert post('respond',id=msg['id'],reply='Yes').status_code==403
    with c.session_transaction() as s:s['editor']=True
    assert post('respond',id=msg['id'],reply='Yes').status_code==200
    assert c.get('/api/messages').json[0]['reply']=='Yes'
    secret=secrets.token_hex(24)
    with patch.dict('os.environ',SMS_API_KEY=secret):
        def check(action,ref=''):return post('pass',action=action,ref=ref).json['status']
        assert check('start')=='waiting'
        with c.get('/api/pass-qr') as qr:assert qr.status_code==200
        body=f'Type: SMS\nSender: AD-MAHABK-S\nSIM: 1\nTimestamp: {int(time.time())}\nContent: Acct XXX010 credited with INR 1.00 UPI: 123456789012'
        phone=app.test_client()
        assert phone.post('/api/sms',data=body).status_code==403
        assert phone.post('/api/sms',data=body,headers={'Authorization':'Bearer '+secret}).json['ok']
        assert check('check','123456000000')=='waiting'
        assert check('check','123456789012')=='paid'
        assert check('open')=='used'
        assert check('open')=='expired'
        assert check('start')=='waiting'
        assert check('check','123456789012')=='waiting'

