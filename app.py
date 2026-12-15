from storage import connect,url
"""Pixel2Public • local campaign studio."""
from contextlib import closing
import os,io,json,secrets,sqlite3,base64,webbrowser,threading,sys
from pathlib import Path
from flask import Flask,request,jsonify,g,send_file,abort
from PIL import Image, ImageOps
from engine import ROOT,DEFAULTS,render,read_art,validate
from ai import critique,AIError

app=Flask(__name__,static_folder='public/static',static_url_path='/static')
app.config.update(MAX_CONTENT_LENGTH=48*1024**2,TRUSTED_HOSTS=['localhost','127.0.0.1'])
if os.getenv('VERCEL'):
    app.config.update(TRUSTED_HOSTS=None,SESSION_COOKIE_SECURE=True)
dbpath=Path(os.getenv('P2P_DATABASE',str(ROOT/'studio.sqlite3')))
def prepare():

    for i in range(1,4):
        dest=ROOT/f'templates/site{i}.jpg'
        if not dest.exists():
            src=ROOT.parent.parent/f'assets/media/Billboard_Photos/board{i}.jpg'
            if not src.exists(): src=ROOT/f'board{i}.jpg'
            if not src.exists(): raise SystemExit(f'Place board{i}.jpg in {ROOT} and restart.')
            pic=ImageOps.exif_transpose(Image.open(src)).convert('RGB')
            pic.thumbnail((1800,2400))
            pic.save(dest,quality=96)
    with closing(connect(dbpath)) as d, d:
        if url:d.execute('select pg_advisory_xact_lock(81276)')
        d.executescript("""
        create table if not exists sites(id integer primary key,config text);
        create table if not exists campaigns(id integer primary key,name text,role text,brief text,site integer,created text default current_timestamp);
        create table if not exists art(id integer primary key,cid integer,name text,data blob);
        create table if not exists proofs(id integer primary key,cid integer,version integer,site integer,aid integer,config text,metrics text,image blob,
          token text unique,decision text default 'Pending',note text default '',reviewer text default '',stamp text,ai text,created text default current_timestamp,unique(cid,version));
        """)
        for c in DEFAULTS:d.execute('insert or ignore into sites values(?,?)',(c['site'],json.dumps(c)))
prepare()

def db():
    if 'db' not in g:
        g.db=connect(dbpath,timeout=8)
        g.db.row_factory=sqlite3.Row
    return g.db
@app.teardown_appcontext
def close(e):
    if 'db' in g:g.db.close()
def one(query,*args):
    row=db().execute(query,args).fetchone()
    if not row:abort(404)
    return dict(row)
def save(query,*args):
    with db(): return getattr(db().execute(query,args),'lastrowid',None)
def field(k,n=80,required=True):
    v=request.json.get(k,'')
    if not isinstance(v,str) or len(v)>n or (required and not v.strip()): raise ValueError('Check '+k)
    return v.strip()
def site(i):
    return json.loads(one('select config from sites where id=?',i)['config'])
def image(data,fmt='jpeg'):
    return send_file(io.BytesIO(data),mimetype='image/'+fmt)

@app.before_request
def guard():
    if request.endpoint=='gateway':return
    if request.method=='POST' and (request.headers.get('X-Studio')!='1' or request.headers.get('Sec-Fetch-Site','same-origin')!='same-origin'):abort(403)
@app.after_request
def headers(r):
    r.headers['Cache-Control']='no-store' if not request.path.startswith('/static/') else 'no-cache'
    r.headers['X-Content-Type-Options']='nosniff'
    r.headers['Referrer-Policy']='strict-origin-when-cross-origin'
    r.headers['Content-Security-Policy']="default-src 'self'; img-src 'self' data: blob: https://tile.openstreetmap.org; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"
    return r
@app.errorhandler(ValueError)
def bad(e):return jsonify(error=str(e)),400
@app.errorhandler(KeyError)
@app.errorhandler(TypeError)
def incomplete(e):return jsonify(error='Missing or invalid fields.'),400
@app.errorhandler(413)
def large(e):return jsonify(error='Upload limit exceeded. Artwork 12 MiB, photo batch 48 MiB.'),413
@app.errorhandler(AIError)
def aierr(e):return jsonify(error=str(e)),502
@app.get('/')
def home():return send_file(ROOT/'templates/index.html')
# Local multi-screen workspace. Data belongs to this installation.
import re, math, time
from flask import session
from werkzeug.security import generate_password_hash,check_password_hash
from functools import wraps
from engine import template
from PIL import UnidentifiedImageError

app.config.update(SESSION_COOKIE_HTTPONLY=True,SESSION_COOKIE_SAMESITE='Strict',SESSION_COOKIE_NAME='p2p_editor_v3',PERMANENT_SESSION_LIFETIME=3600)
def init_market():
    with closing(connect(dbpath)) as d, d:
        if url:d.execute('select pg_advisory_xact_lock(81276)')
        d.executescript("""
          create table if not exists enquiries(id text primary key,author text,recipient text,board text,service text,message text,reply text,sent bigint);
          create table if not exists passes(id text primary key,owner text,expires bigint,status text);
          create table if not exists credits(digest text primary key,received bigint,uploaded bigint,claimed text unique);
          create table if not exists members(email text primary key, password text, answers text);
          create table if not exists favorites(owner text,site integer,primary key(owner,site));
          create table if not exists drafts(cid integer primary key, aid integer, site integer, config text, stamp integer);
          create table if not exists prefs(k text primary key, val text);
          create table if not exists inventory(site integer primary key, fields text, entry integer unique);
          create table if not exists submissions(id integer primary key, fields text,status text default 'Pending',note text default '',created text default current_timestamp);
          create table if not exists photos(entry integer,idx integer,pic blob,primary key(entry,idx));
          create table if not exists saved(id integer primary key,kind text,body text,created text default current_timestamp);
          create table if not exists shortlist(site integer primary key);
        """)
        for table,col in [('submissions','manager'),('campaigns','owner'),('campaigns','category'),('saved','owner')]:
            if url:d.execute(f'alter table {table} add column if not exists {col} text')
            elif col not in [row[1] for row in d.execute(f'pragma table_info({table})')]:
                d.execute(f'alter table {table} add column {col} text')
        d.execute("insert or ignore into prefs values('secret',?)",(secrets.token_hex(32),))
        app.secret_key=d.execute("select val from prefs where k='secret'").fetchone()[0]
        for i,name,side,lat,lng,rent,printcost,ar in [
          (1,'Charholi Phata','Left turn from the chowk',18.66097,73.88656,36000,4500,738/966),
          (2,'Charholi Phata','Right side of the chowk',18.66097,73.88656,28000,3500,738/1600),
          (3,'Dehu–Alandi Road','Dehu–Alandi Road chowk',18.67093,73.89151,42000,5000,.75)]:
            if d.execute('select 1 from inventory where site=?',(i,)).fetchone():continue
            c=json.loads(d.execute('select config from sites where id=?',(i,)).fetchone()[0])
            c.update(title=['Charholi Phata · Left','Charholi Phata · Right','Dehu–Alandi Road Chowk'][i-1],lat=lat,lng=lng)
            f=dict(area=name,address=side,company='',contact='',email='',phone='',rent=rent,production=printcost,estimate=True,approx=True,aspect=ar,count=1)
            d.execute('update sites set config=? where id=?',(json.dumps(c),i))
            d.execute('insert into inventory values(?,?,null)',(i,json.dumps(f)))
init_market()

def user():return session.get('member')
@app.route('/api/account',methods=['GET','POST'])
def account():
    if request.method=='POST':
        action=field('action')
        if action=='logout':
            session.clear()
            return jsonify(member=None)
        email=field('email',180).lower()
        password=field('password',128)
        if not re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+',email):raise ValueError('Check your email.')
        if action=='register':
            if len(password)<10:raise ValueError('Use at least 10 characters.')
            answers=dict(name=field('name',50),role=field('role',40),goal=field('goal'),area=field('area'),plan='Free Preview')
            try:save('insert into members values(?,?,?)',email,generate_password_hash(password),json.dumps(answers))
            except sqlite3.IntegrityError:raise ValueError('Account exists. Sign in instead.')
        else:
            row=db().execute('select password from members where email=?',(email,)).fetchone()
            if not row or not check_password_hash(row[0],password):raise ValueError('Check your email and password.')
        session.clear()
        session['member']=email
    return jsonify(member=user())
@app.before_request
def private():
    if request.endpoint in ('home','static','decision','account','gateway',None):return
    if request.endpoint=='photo' and request.args.get('token'):
        one('select id from proofs where id=? and token=?',request.view_args['i'],request.args['token'])
        return
    if not user():abort(401)
    endpoint=request.endpoint
    if endpoint in ('get','upload','art','original','project','photo','review'):
        table='campaigns' if endpoint in ('get','upload') else 'proofs' if endpoint in ('photo','review') else 'art'
        ident=request.json['aid'] if endpoint=='project' else request.view_args['i']
        cid=ident if table=='campaigns' else one(f'select cid from {table} where id=?',ident)['cid']
        one('select id from campaigns where id=? and owner=?',cid,user())

def pref(k,default=''):
    r=db().execute('select val from prefs where k=?',(k,)).fetchone()
    return r[0] if r else default
def put(k,v): save('insert or replace into prefs values(?,?)',k,v)
def editor(fn):
    @wraps(fn)
    def wrapped(*args,**kwargs):
        if not session.get('editor'):return jsonify(error='Sign in as editor to continue.'),403
        return fn(*args,**kwargs)
    return wrapped

def listing(i):
    row=one('select * from inventory where site=?',i)
    return dict(**json.loads(row['fields']),entry=row['entry'],**site(i))
def listings():
    return [listing(x[0]) for x in db().execute('select site from inventory order by site')]
def public_view():
    return dict(member=user(),answers=json.loads(one('select answers from members where email=?',user())['answers']),editor=bool(session.get('editor')),configured=bool(pref('password') or os.getenv('VERCEL')),
        boards=listings(),stars=[x[0] for x in db().execute('select site from favorites where owner=?',(user(),))],
        profile=json.loads(pref('profile:'+user(),one('select answers from members where email=?',user())['answers'])),saved=[dict(id=x[0],kind=x[1],body=json.loads(x[2]),created=x[3]) for x in db().execute('select * from saved where owner=? order by id desc',(user(),))])
@app.post('/api/editor')
def login():
    action=field('action')
    if action=='logout':session.pop('editor',None);return jsonify(ok=True)
    password=field('password',128)
    if os.getenv('VERCEL'):
        if not os.getenv('EDITOR_PASSWORD'):abort(403)
        if not secrets.compare_digest(password.encode(),os.getenv('EDITOR_PASSWORD','').encode()):abort(403)
    elif action=='setup':
        if len(password)<10:raise ValueError('Use at least 10 characters.')
        try:save("insert into prefs values('password',?)",generate_password_hash(password))
        except sqlite3.IntegrityError:raise ValueError('An editor already exists. Please sign in.')
    elif not pref('password') or not check_password_hash(pref('password'),password):
        time.sleep(.4)
        return jsonify(error='Incorrect editor password.'),401
    session.permanent=True;session['editor']=True
    return jsonify(ok=True)

@app.post('/api/profile')
def profile():
    p=dict(name=field('name',50),company=field('company',70,False),role=field('role',40),plan=field('plan',30))
    if p['plan'] not in ['Free Preview','Agency Pro','Enterprise']:raise ValueError('Unknown preference.')
    put('profile:'+user(),json.dumps(p));return jsonify(p)

@app.post('/api/star/<int:i>')
def star(i):
    site(i)
    with db():
        if not db().execute('delete from favorites where owner=? and site=?',(user(),i,)).rowcount:
            db().execute('insert into favorites values(?,?)',(user(),i,))
    return jsonify(stars=[x[0] for x in db().execute('select site from favorites where owner=?',(user(),))])

def number(raw,label,lo,hi,whole=False):
    try: n=float(raw)
    except (ValueError,TypeError):raise ValueError('Enter '+label)
    if not lo<=n<=hi or (whole and not n.is_integer()):raise ValueError(f'{label} must be between {lo} and {hi}.')
    return int(n) if whole else n

def board_fields(f,legacy=False):
    def text(k,size=90):
        v=f.get(k,'')
        if not isinstance(v,str) or not 1<=len(v.strip())<=size:raise ValueError('Check '+k)
        return v.strip()
    keys=('company','contact','email','phone')
    skip=legacy and all(not str(f.get(k,'')).strip() for k in keys)
    b={k:('' if skip else text(k)) for k in keys}
    b['area']=text('area')
    b.update(title=text('title',60),address=text('address',180))
    if not skip and not re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+',b['email']):raise ValueError('Enter a valid business email.')
    if not skip and (not re.fullmatch(r'\+?[0-9 ()-]+',b['phone']) or not 10<=len(re.sub(r'\D','',b['phone']))<=15):raise ValueError('Enter a valid contact number.')
    for k,lo,hi in [('lat',18,19.2),('lng',73,74.8),('ratio',.25,8),('rent',1,100000000),('production',0,100000000)]:
        b[k]=number(f.get(k),k,lo,hi,k in ('rent','production'))
    b.update(estimate=f.get('estimate')=='yes',approx=f.get('approx')=='yes')
    return b

@app.post('/api/submit')
def submit_board():
    b=board_fields(request.form)
    files=request.files.getlist('photos')
    if not 1<=len(files)<=4:raise ValueError('Add one to four HD photos.')
    pics=[]
    for file in files:
        try:
            im=Image.open(file.stream,formats=['JPEG','WEBP','PNG'])
            if im.width*im.height>24000000 or max(im.size)<1280 or min(im.size)<720:raise ValueError('Each photo must be at least 1280 × 720 or portrait equivalent, up to 24 MP.')
            im=ImageOps.exif_transpose(im).convert('RGB')
            im.thumbnail((2400,2400))
            if not pics:b['aspect']=im.width/im.height
            out=io.BytesIO();im.save(out,'JPEG',quality=94);pics.append(out.getvalue())
        except (OSError,Image.DecompressionBombError,UnidentifiedImageError):raise ValueError('Choose valid JPEG, PNG or WebP photos.')
    b.update(count=len(pics),estimate=False,approx=False)
    with db():
        i=db().execute('insert into submissions(fields,manager) values(?,?)',(json.dumps(b),user())).lastrowid
        db().executemany('insert into photos values(?,?,?)',[(i,j,p) for j,p in enumerate(pics)])
    return jsonify(id=i)
@app.get('/api/submissions')
@editor
def submissions():
    return jsonify([dict(id=x['id'],status=x['status'],note=x['note'],created=x['created'],**json.loads(x['fields'])) for x in db().execute('select * from submissions order by id desc')])
@app.get('/api/listing-photo/<int:i>/<int:j>')
def listed_photo(i,j):
    if not session.get('editor') and not db().execute('select 1 from inventory where entry=?',(i,)).fetchone():abort(403)
    return image(one('select pic from photos where entry=? and idx=?',i,j)['pic'])

@app.post('/api/moderate/<int:i>')
@editor
def moderate(i):
    action=field('action')
    if action not in ('Approve','Reject'):raise ValueError('Unknown action.')
    note=field('note',300,action=='Reject')
    with db():
        db().execute('begin immediate')
        row=one('select * from submissions where id=?',i)
        if row['status']!='Pending':raise ValueError('Already reviewed.')
        db().execute('update submissions set status=?,note=? where id=?',(action+'d' if action=='Approve' else 'Rejected',note,i))
        if action=='Reject':return jsonify(ok=True)
        b=json.loads(row['fields'])
        sid=db().execute('select max(id)+1 from sites').fetchone()[0]
        c=template(sid,b.pop('title'),1,1,b.pop('ratio'),[(.2,.25),(.8,.25),(.8,.62),(.2,.62)],[])
        c.update(lat=b.pop('lat'),lng=b.pop('lng'))
        db().execute('insert into sites values(?,?)',(sid,json.dumps(c)))
        db().execute('insert into inventory values(?,?,?)',(sid,json.dumps(b),i))
    return jsonify(site=sid)

@app.post('/api/listing/<int:i>')
@editor
def change_listing(i):
    old=listing(i);b=board_fields(request.json,not old['entry'] and not old['company']);c=site(i)
    if c['locked'] and c['ratio']!=b['ratio']:raise ValueError('Unlock the template before changing its proportions.')
    c.update({k:b.pop(k) for k in ('lat','lng','ratio','title')})
    b.update(count=old['count'],aspect=old['aspect'])
    with db():
        db().execute('update sites set config=? where id=?',(json.dumps(c),i))
        db().execute('update inventory set fields=? where site=?',(json.dumps(b),i))
    return jsonify(ok=True)

def rank(params):
    budget=number(params.get('budget'),'budget',1,100000000,True)
    days=number(params.get('days'),'days',1,365,True)
    extra=number(params.get('extra',0),'other costs',0,100000000,True)
    aspect=number(params.get('ratio',2),'artwork ratio',.25,8)
    area=params.get('area','')
    rows=[]
    for b in listings():
        if area and area!=b['area']:continue
        if params.get('exclude') and b['estimate']:continue
        if params.get('onlySaved') and not db().execute('select site from favorites where owner=? and site=?',(user(),b['site'],)).fetchone():continue
        rental=math.ceil(b['rent']*days/30)
        total=rental+b['production']+extra
        crop=round((1-min(aspect/b['ratio'],b['ratio']/aspect))*100,1)
        rows.append(dict(site=b['site'],title=b['title'],rent=rental,production=b['production'],extra=extra,total=total,left=budget-total,crop=crop,estimate=b['estimate']))
    def key(row):
        if row['left']<0:return (1,row['total'],row['crop'])
        if params.get('priority')=='price':return (0,row['total'],row['crop'])
        return (0,row['crop'],row['total'])
    return sorted(rows,key=key)
@app.post('/api/rank')
def rankings():return jsonify(rank(request.json))
@app.post('/api/save')
def record():
    kind=field('kind')
    if kind=='plan':
        inputs={k:request.json.get(k) for k in ['budget','days','ratio','extra','priority','area','exclude','onlySaved']}
        body=dict(inputs=inputs,rows=rank(inputs),name=field('name'))
    elif kind=='request':
        i=int(request.json['site']);s=listing(i)
        body=dict(site=i,name=s['title'],service=field('service'),message=field('message',900),company=s['company'],email=s['email'],phone=s['phone'])
    else:raise ValueError('Unknown record.')
    return jsonify(id=save('insert into saved(owner,kind,body) values(?,?,?)',user(),kind,json.dumps(body)))


@app.get('/api/state')
def state():
    return jsonify(**public_view(),sites=[site(x[0]) for x in db().execute("select id from sites order by id")],defaults=DEFAULTS,
        campaigns=[dict(x) for x in db().execute('select c.*,(select decision from proofs where cid=c.id order by id desc limit 1) decision,exists(select 1 from drafts where cid=c.id) draft,(select max(id) from proofs where cid=c.id) proof from campaigns c where c.owner=? order by id desc',(user(),))],
        hasKey=(not os.getenv('VERCEL') or session.get('editor') or os.getenv('ALLOW_SHARED_AI')=='1') and bool(os.getenv('OPENROUTER_API_KEY') or os.getenv('OPENROUTER_API_KEY_1')),model=os.getenv('OPENROUTER_MODEL','openrouter/free'))
@app.post('/api/site/<int:i>')
@editor
def update(i):
    current=site(i)
    if request.json.get('unlock') is True: current['locked']=False
    else:
        if current['locked']:raise ValueError('Unlock this template first.')
        c=validate(request.json)
        current={k:c[k] for k in current}
        current.update(site=i,title=field('title',60),locked=True)
    current.update(lat=site(i)['lat'],lng=site(i)['lng'])
    save('update sites set config=? where id=?',json.dumps(current),i)
    return jsonify(current)
@app.post('/api/new')
def new():
    i=request.json['site']
    site(i)
    return jsonify(id=save('insert into campaigns(owner,category,name,role,brief,site) values(?,?,?,?,?,?)',user(),field('category',40,False),field('name'),field('role'),field('brief',400,False),i))
@app.get('/api/campaign/<int:i>')
def get(i):
    c=one('select * from campaigns where id=?',i)
    draft=db().execute('select * from drafts where cid=?',(i,)).fetchone()
    if draft:c['draft']=dict(site=draft['site'],aid=draft['aid'],config=json.loads(draft['config']))
    c['files']=[dict(x) for x in db().execute('select id,name from art where cid=? order by id desc',(i,))]
    c['versions']=[dict(x) for x in db().execute('select id,site,version,aid,metrics,config,token,decision,note,reviewer,stamp,ai,created from proofs where cid=? order by id desc',(i,))]
    for p in c['versions']:
        for k in ['config','metrics','ai']:p[k]=json.loads(p[k]) if p[k] else None
    return jsonify(c)
@app.post('/api/upload/<int:i>')
def upload(i):
    one('select id from campaigns where id=?',i)
    f=request.files['file']
    data=f.read()
    if len(data)>12*1024**2:abort(413)
    read_art(data)
    return jsonify(id=save('insert into art(cid,name,data) values(?,?,?)',i,(f.filename or 'Design')[:100],data))
@app.get('/api/art/<int:i>')
def art(i):
    a,_=read_art(one('select data from art where id=?',i)['data'])
    out=io.BytesIO()
    Image.fromarray(a).save(out,format='PNG')
    return image(out.getvalue(),'png')
@app.get('/api/original/<int:i>')
def original(i):
    return send_file(io.BytesIO(one('select data from art where id=?',i)['data']),as_attachment=True,download_name=f'artwork-{i}.'+Image.open(io.BytesIO(one('select data from art where id=?',i)['data'])).format.lower())
@app.post('/api/render')
def project():
    aid,i=request.json['aid'],request.json['site']
    a=one('select * from art where id=?',aid)
    c=request.json['config']
    preset=site(i)
    if preset['locked']:
        for k in ['quad','masks','ratio','brightness','contrast','opacity','blur','saturation','title','lat','lng']:
            c[k]=preset[k]
    c['site']=i
    board=listing(i)
    if board['entry'] and not preset['locked'] and (not session.get('editor') or request.json.get('save')):raise ValueError('The editor needs to calibrate this new board first.')
    src=io.BytesIO(one('select pic from photos where entry=? and idx=0',board['entry'])['pic']) if board['entry'] else None
    c.update(title=preset['title'],locked=preset['locked'],lat=preset['lat'],lng=preset['lng'])
    photo,metrics=render(a['data'],i,c,src)
    if not request.json.get('save'):
        if 'stamp' in request.json:
            stamp=number(request.json['stamp'],'timestamp',1,10**14,True)
            with db():
                db().execute('begin immediate')
                vid=db().execute('select coalesce(max(id),0) from proofs where cid=?',(a['cid'],)).fetchone()[0]
                if vid==request.json.get('base',0):
                    db().execute('''insert into drafts values(?,?,?,?,?) on conflict(cid) do update set
                       aid=excluded.aid,site=excluded.site,config=excluded.config,stamp=excluded.stamp
                       where excluded.stamp>=drafts.stamp''',(a['cid'],aid,i,json.dumps(c),stamp))
                else:return jsonify(error='A newer proof exists. Reload to open it.'),409
        return jsonify(image='data:image/jpeg;base64,'+base64.b64encode(photo).decode(),metrics=metrics)
    with db():
        db().execute('begin immediate')
        v=db().execute('select coalesce(max(version),0)+1 from proofs where cid=?',(a['cid'],)).fetchone()[0]
        db().execute('delete from drafts where cid=?',(a['cid'],))
        db().execute('update campaigns set site=? where id=?',(i,a['cid']))
        pid=db().execute('insert into proofs(cid,version,site,aid,config,metrics,image,token) values(?,?,?,?,?,?,?,?)',
            (a['cid'],v,i,aid,json.dumps(c),json.dumps(metrics),photo,secrets.token_urlsafe(24))).lastrowid
    return jsonify(id=pid)
@app.get('/api/photo/<int:i>')
def photo(i):return image(one('select image from proofs where id=?',i)['image'])
@app.post('/api/ai/<int:i>')
def review(i):
    p=one('select image,metrics,config from proofs where id=?',i)
    info=json.loads(p['metrics'])
    info['corners']=json.loads(p['config'])['quad']
    if os.getenv('VERCEL') and not session.get('editor') and not request.json.get('key','').strip() and os.getenv('ALLOW_SHARED_AI')!='1':
        raise ValueError('Use your own OpenRouter key in profile settings or ask the editor to enable shared reviews.')
    result=critique(p['image'],info,field('key',500,False),field('model',150,False))
    save('update proofs set ai=? where id=?',json.dumps(result),i)
    return jsonify(result)
@app.route('/api/review/<token>',methods=['GET','POST'])
def decision(token):
    if request.method=='POST':
        status=field('decision')
        if status not in ('Approved','Changes requested'):abort(400)
        note=field('note',600,status!='Approved')
        with db():
            changed=db().execute("""update proofs set decision=?,reviewer=?,note=?,stamp=current_timestamp
                where token=? and decision='Pending' and id in (select max(id) from proofs group by cid)""",
                (status,field('reviewer'),note,token)).rowcount
            if not changed:return jsonify(error='This proof is closed or superseded. Refresh for the latest state.'),409
    p=one("""select p.id,p.version,p.decision,p.stamp,p.reviewer,p.note,p.config,c.name,a.name filename,
            p.id=(select max(id) from proofs where cid=p.cid) latest from proofs p join campaigns c on c.id=p.cid join art a on a.id=p.aid where p.token=?""",token)
    p['title']=json.loads(p.pop('config'))['title']
    return jsonify(p)

from extras import install
install(app,db,one,save,user,listing,listings,field,ROOT)

if __name__=='__main__':
    port=int(os.environ.get('PORT','5193'))
    if '--open' in sys.argv:threading.Timer(1.5,lambda:webbrowser.open(f'http://127.0.0.1:{port}')).start()
    app.run(host='127.0.0.1',port=port,threaded=True,use_reloader=False)

