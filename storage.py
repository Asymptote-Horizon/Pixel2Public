import os,re,sqlite3
from pathlib import Path
from dotenv import load_dotenv
load_dotenv(Path(__file__).with_name('.env'))
url=os.getenv('DATABASE_URL') if not os.getenv('P2P_DATABASE') else None
if os.getenv('VERCEL') and not url:
    raise RuntimeError('Set DATABASE_URL to a Neon pooled connection URL.')
class Row(dict):
    def __getitem__(self,k):
        return list(self.values())[k] if isinstance(k,int) else super().__getitem__(k)
def rows(cur):
    names=[col.name for col in cur.description] if cur.description else []
    return lambda values:Row(zip(names,values))
class Postgres:
    def __init__(self):
        import psycopg
        self.conn=psycopg.connect(url,autocommit=True,row_factory=rows,prepare_threshold=None,connect_timeout=10)
    def __enter__(self):
        self.tx=self.conn.transaction()
        self.tx.__enter__()
        return self
    def __exit__(self,*args):return self.tx.__exit__(*args)
    def close(self):self.conn.close()
    def executescript(self,sql):
        for q in sql.split(';'):
            if q.strip():self.execute(q)
    def executemany(self,q,args):
        self.conn.cursor().executemany(q.replace('?','%s'),args)
    def execute(self,q,args=()):
        q=q.strip().replace('?','%s').replace(' blob',' bytea').replace('stamp integer','stamp bigint')
        if q=='begin immediate':q='select pg_advisory_xact_lock(81277)'
        if q.startswith('insert or ignore'):
            q=q.replace('or ignore ','')+' on conflict do nothing'
        if q.startswith('insert or replace'):
            q=q.replace('or replace ','')+' on conflict(k) do update set val=excluded.val'
        if re.match(r'create table if not exists (campaigns|saved|proofs|art|submissions)\(',q):
            q=q.replace('id integer primary key','id serial primary key',1)
        returning=re.match(r'insert into (campaigns|saved|proofs|art|submissions)\(',q)
        if returning:q+=' returning id'
        try:cur=self.conn.execute(q,args or None)
        except Exception as exc:
            if getattr(exc,'sqlstate',None)=='23505':raise sqlite3.IntegrityError from exc
            raise
        if returning:
            from types import SimpleNamespace
            return SimpleNamespace(lastrowid=cur.fetchone()[0])
        return cur
def connect(path,**kwargs):
    return Postgres() if url else sqlite3.connect(path,**kwargs)

