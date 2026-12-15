import os,re,time,secrets,hmac
from flask import request,jsonify,abort,session,send_file

def install(app,db,one,save,user,listing,listings,field,root):
    @app.route('/api/messages',methods=['GET','POST'])
    def messages():
        if request.method=='POST':
            site=int(request.json.get('site',0))
            b=listing(site) if site else None
            manager=db().execute('select manager from submissions where id=?',(b['entry'],)).fetchone() if b and b['entry'] else None
            recipient=manager[0] if manager and manager[0] else '@team'
            save('insert into enquiries values(?,?,?,?,?,?,?,?)',secrets.token_hex(12),user(),recipient,b['title'] if b else 'Pixel2Public',field('service'),field('message',900),'',int(time.time()))
            return jsonify(team=recipient=='@team')
        items=[]
        for row in db().execute('select * from enquiries where author=? or recipient=? or recipient=? order by sent desc limit 100',(user(),user(),'@team' if session.get('editor') else '')):
            d=dict(row)
            d['inbox']=d.pop('recipient') in (user(),'@team' if session.get('editor') else '')
            items.append(d)
        return jsonify(items)
    @app.post('/api/respond')
    def respond():
        r=one('select recipient from enquiries where id=?',field('id'))
        if r['recipient']!=user() and not (session.get('editor') and r['recipient']=='@team'):abort(403)
        save('update enquiries set reply=? where id=?',field('reply',900),field('id'))
        return jsonify(ok=True)

    def fingerprint(ref):
        return hmac.digest(app.secret_key.encode(),ref.encode(),'sha256').hex()
    def enabled():
        return len(os.getenv('SMS_API_KEY',''))>=24
    @app.post('/api/sms')
    def gateway():
        if not enabled() or not secrets.compare_digest(request.headers.get('Authorization','').encode(),('Bearer '+os.environ['SMS_API_KEY']).encode()):abort(403)
        if not request.content_length or request.content_length>20000:abort(400)
        m=re.fullmatch(r'Type: SMS\r?\nSender: ([^\r\n]+)\r?\nSIM: [^\r\n]*\r?\nTimestamp: (\d{10})\r?\nContent: (.*)',request.get_data(as_text=True),re.S)
        if not m:return jsonify(skipped=True)
        sender,stamp,body=m.groups()
        now=int(time.time())
        ref=re.search(r'\b(?:UPI|RRN)\s*:\s*(\d{6,30})\b',body,re.I)
        if (sender not in ['AD-MAHABK-S','bank_of_maharashtra_evlh26ef_agent@rbm.goog','JD-CANBNK-S']
            or not now-62<=int(stamp)<=now+2 or not ref or re.search(r'\b(?:otp|password|pin)\b',body,re.I)
            or not re.search(r'\b(?:Acct|A/c)\s+(?:XXX010|X8546)\b',body,re.I)
            or not re.search(r'\bcredited\s+with\s+(?:INR|Rs\.?|₹)\s*1(?:\.00?)?(?![\d.,])',body,re.I)):
            return jsonify(skipped=True)
        save('insert or ignore into credits values(?,?,?,null)',fingerprint(ref[1]),int(stamp),now)
        return jsonify(ok=True)

    @app.get('/api/pass-qr')
    def qr():
        one('select id from passes where owner=? and expires>=? and status=?',user(),int(time.time()),'waiting')
        return send_file(root/'templates'/'pass.jpg')
    @app.post('/api/pass')
    def access():
        action=field('action')
        now=int(time.time())
        if not enabled():raise ValueError('Payment demo is offline. Please contact the team.')
        with db():
            db().execute('begin immediate')
            row=db().execute('select * from passes where owner=? and status<>? order by expires desc limit 1',(user(),'used')).fetchone()
            if action=='start' and (not row or (row['status']=='waiting' and row['expires']<now)):
                sid=secrets.token_hex(16)
                db().execute('insert into passes values(?,?,?,?)',(sid,user(),now+60,'waiting'))
                return jsonify(status='waiting',left=60)
            if not row:return jsonify(status='expired')
            if row['status']=='paid':
                if action!='open':return jsonify(status='paid')
                report=[dict(title=b['title'],rent=b['rent'],production=b['production']) for b in listings()]
                db().execute("update passes set status='used' where id=?",(row['id'],))
                return jsonify(status='used',boards=report,mark=row['id'][:8])
            left=row['expires']-now
            ref=field('ref',30,False)
            if re.fullmatch(r'\d{6,30}',ref) and left>=-600:
                hit=db().execute('update credits set claimed=? where digest=? and claimed is null and received between ? and ? and uploaded between ? and ?',
                    (row['id'],fingerprint(ref),row['expires']-62,row['expires'],row['expires']-60,row['expires']+5))
                if hit.rowcount:
                    db().execute("update passes set status='paid' where id=?",(row['id'],))
                    return jsonify(status='paid')
            return jsonify(status='waiting' if left>0 else 'expired',left=max(0,left))

