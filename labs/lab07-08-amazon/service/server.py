"""Local delivery API. Run: python server.py --db delivery.sqlite"""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import argparse, copy, hashlib, hmac, json, math, secrets, sqlite3, sys
from urllib.parse import urlparse
from dispatcher import apply_event
from delivery_contract import new_state

ROOT=Path(__file__).resolve().parent

def canonical(value):
    return json.dumps(value,sort_keys=True,separators=(',',':'),ensure_ascii=False,allow_nan=False)

def digest(value):return hashlib.sha256(canonical(value).encode()).hexdigest()
def text_hash(path):return hashlib.sha256(Path(path).read_text(encoding='utf-8').encode()).hexdigest()

def validate_event(event):
    if not isinstance(event,dict):raise ValueError('Send one JSON event object.')
    for name in ['event_id','stop_id']:
        if not isinstance(event.get(name),str) or not 1<=len(event[name])<=200:raise ValueError(name+' must be a nonempty string.')
    if event.get('kind') not in ['ARRIVE','DELIVERED','DELIVERY_ATTEMPTED','DELAY']:raise ValueError('Unknown event kind.')
    if type(event.get('at')) not in (int,float) or not math.isfinite(event['at']) or event['at']<0:raise ValueError('at must be a finite, nonnegative number of seconds.')
    if event['kind'] in ['DELIVERED','DELIVERY_ATTEMPTED'] and not isinstance(event.get('package_id'),str):raise ValueError('Include package_id.')
    if event['kind']=='DELAY' and (type(event.get('delay_seconds')) not in (int,float) or not math.isfinite(event['delay_seconds']) or event['delay_seconds']<0):raise ValueError('Use a finite, nonnegative delay_seconds.')

class DeliveryStore:
    def __init__(self,path,mission,handler=apply_event):
        self.path=str(path);self.mission=mission;self.handler=handler
        self.fingerprint=dict(server_sha256=text_hash(ROOT/'server.py'),source_sha256=text_hash(ROOT/'dispatcher.py'),tests_sha256=text_hash(ROOT/'test_dispatcher.py'),mission_sha256=digest(mission),route_id=mission['route_id'])
        Path(path).parent.mkdir(parents=True,exist_ok=True)
        with self.connect() as db:
            db.execute('PRAGMA journal_mode=WAL')
            db.executescript('''CREATE TABLE IF NOT EXISTS mission_state (id INTEGER PRIMARY KEY CHECK(id=1),mission_hash TEXT NOT NULL,state TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS processed_events (event_id TEXT PRIMARY KEY,request TEXT NOT NULL,response TEXT NOT NULL,status INTEGER NOT NULL);
            CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY AUTOINCREMENT,created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),event_id TEXT,kind TEXT,status INTEGER,outcome TEXT,replayed INTEGER NOT NULL DEFAULT 0);
            ''')
            db.execute('BEGIN IMMEDIATE')
            row=db.execute('SELECT mission_hash FROM mission_state WHERE id=1').fetchone()
            if row and row[0]!=digest(mission):
                db.rollback();raise ValueError('This database belongs to a different mission. Choose a new --db filename.')
            if not row:db.execute('INSERT INTO mission_state VALUES (1,?,?)',(digest(mission),canonical(new_state(mission))))
            db.commit()

    def connect(self):
        db=sqlite3.connect(self.path,timeout=15,isolation_level=None)
        db.execute('PRAGMA busy_timeout=15000')
        return db

    def inspect(self):
        with self.connect() as db:
            state=json.loads(db.execute('SELECT state FROM mission_state WHERE id=1').fetchone()[0])
            processed=db.execute('SELECT COUNT(*) FROM processed_events').fetchone()[0]
        completed=state.get('completed',[])
        return dict(state=state,unique_completed=len(set(completed)),ledger_entries=len(completed),
            total_packages=sum(map(len,self.mission['packages_by_stop'].values())),total_stops=len(self.mission['ordered_stops']),
            processed_events=processed,fingerprint=self.fingerprint)

    def events(self):
        with self.connect() as db:
            rows=db.execute('SELECT id,created_at,event_id,kind,status,outcome,replayed FROM audit ORDER BY id DESC LIMIT 30').fetchall()
        return [dict(zip(['id','created_at','event_id','kind','status','outcome','replayed'],row)) for row in rows]

    def accept(self,event):
        validate_event(event);request=canonical(event)
        with self.connect() as db:
            try:
                db.execute('BEGIN IMMEDIATE')
                previous=db.execute('SELECT request,response,status FROM processed_events WHERE event_id=?',(event['event_id'],)).fetchone()
                if previous:
                    if previous[0]!=request:
                        body=dict(error='This event_id was already used with different content. Use a new ID for a new event.');status=409;replayed=False
                    else:body=json.loads(previous[1]);status=previous[2];replayed=True
                    db.execute('INSERT INTO audit(event_id,kind,status,outcome,replayed) VALUES (?,?,?,?,?)',(event['event_id'],event['kind'],status,'cached response' if replayed else 'ID conflict',int(replayed)))
                    db.commit();return status,body,replayed
                state=json.loads(db.execute('SELECT state FROM mission_state WHERE id=1').fetchone()[0])
                result=self.handler(copy.deepcopy(state),copy.deepcopy(event),copy.deepcopy(self.mission))
                required=['cursor','arrived','completed','attempts','seen','clock','last_outcome']
                if not isinstance(result,dict) or any(key not in result for key in required):raise ValueError('apply_event must return every state field.')
                if not isinstance(result['completed'],list) or not all(isinstance(p,str) for p in result['completed']):raise ValueError('completed must be a list of package IDs.')
                response=dict(event_id=event['event_id'],outcome=result['last_outcome'],state=result)
                encoded=canonical(response);status=422 if result['last_outcome']=='rejected' else 200
                db.execute('UPDATE mission_state SET state=? WHERE id=1',(canonical(result),))
                if status==200:db.execute('INSERT INTO processed_events VALUES (?,?,?,?)',(event['event_id'],request,encoded,status))
                db.execute('INSERT INTO audit(event_id,kind,status,outcome) VALUES (?,?,?,?)',(event['event_id'],event['kind'],status,str(result['last_outcome'])))
                db.commit();return status,response,False
            except Exception:
                db.rollback();raise

    def reset_test(self):
        with self.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            db.execute('DELETE FROM processed_events');db.execute('DELETE FROM audit')
            db.execute('UPDATE mission_state SET state=? WHERE id=1',(canonical(new_state(self.mission)),));db.commit()

class DeliveryHTTPServer(ThreadingHTTPServer):
    daemon_threads=True
    request_queue_size=64

class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):pass

    def respond(self,status,value,headers=None):
        payload=canonical(value).encode();self.send_response(status)
        self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff');self.send_header('Content-Length',str(len(payload)))
        for key,content in (headers or {}).items():self.send_header(key,content)
        self.end_headers();self.wfile.write(payload)

    def do_GET(self):
        path=urlparse(self.path).path
        if path=='/api/session':return self.respond(200,dict(key=self.server.lab_key))
        if path=='/api/mission':return self.respond(200,self.server.store.mission)
        if path=='/api/state':return self.respond(200,self.server.store.inspect())
        if path=='/api/events':return self.respond(200,self.server.store.events())
        if path=='/health':return self.respond(200,dict(ok=True,service='delivery',version=1))
        if path in ['/','/driver','/dashboard']:
            payload=(ROOT/'service.html').read_bytes();self.send_response(200)
            self.send_header('Content-Type','text/html; charset=utf-8');self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(payload)))
            self.end_headers();self.wfile.write(payload);return
        return self.respond(404,dict(error='Unknown path.'))

    def do_POST(self):
        origin=self.headers.get('Origin')
        parsed=urlparse(origin) if origin else None
        # Compare the browser origin with the requested host, including its port.
        # This retains same-origin protection when a local reverse proxy is used.
        if parsed and (parsed.scheme not in ('http','https') or parsed.hostname not in ('127.0.0.1','localhost') or parsed.netloc.lower()!=self.headers.get('Host','').lower()):
            return self.respond(403,dict(error='Use the driver page served by this local service.'))
        if not hmac.compare_digest(self.headers.get('X-Lab-Key',''),self.server.lab_key):return self.respond(401,dict(error='Reload the driver page to reconnect to this service.'))
        path=urlparse(self.path).path
        if path=='/api/test/reset' and self.server.test_mode:
            self.server.store.reset_test();return self.respond(200,dict(ok=True))
        if path!='/api/events':return self.respond(404,dict(error='Unknown path.'))
        if self.headers.get('Content-Type','').split(';')[0].strip()!='application/json':return self.respond(415,dict(error='Use Content-Type: application/json.'))
        try:
            length=int(self.headers.get('Content-Length','0'))
            if not 1<=length<=16384:return self.respond(413,dict(error='Send one event, at most 16KB.'))
            def invalid_constant(value):raise ValueError('Invalid JSON number: '+value)
            event=json.loads(self.rfile.read(length),parse_constant=invalid_constant)
            validate_event(event)
        except (ValueError,TypeError,UnicodeError):return self.respond(400,dict(error='Invalid event JSON or fields.'))
        try:
            status,body,replayed=self.server.store.accept(event)
            self.respond(status,body,{'X-Idempotent-Replay':str(replayed).lower()})
        except Exception as error:self.respond(500,dict(error='The handler failed: '+type(error).__name__+': '+str(error)))

def main():
    parser=argparse.ArgumentParser(description='Run the local delivery API and dashboard.')
    parser.add_argument('--db',default='delivery.sqlite');parser.add_argument('--port',type=int,default=8765)
    parser.add_argument('--mission',default='mission.json');parser.add_argument('--ready-file')
    parser.add_argument('--test-mode',action='store_true',help='Enable isolated test database resets.')
    parser.add_argument('--fault',default='',help=argparse.SUPPRESS)
    args=parser.parse_args();mission=json.loads(Path(args.mission).read_text(encoding='utf-8'));handler=apply_event
    if args.fault:
        from mutation_faults import faulty_handler,FAULTS
        if args.fault not in [f[0] for f in FAULTS]:parser.error('Unknown test fault.')
        handler=faulty_handler(args.fault,apply_event)
    store=DeliveryStore(args.db,mission,handler)
    server=DeliveryHTTPServer(('127.0.0.1',args.port),Handler)
    server.store=store;server.test_mode=args.test_mode;server.lab_key=secrets.token_urlsafe(24)
    address='http://127.0.0.1:'+str(server.server_port)
    if args.ready_file:Path(args.ready_file).write_text(canonical(dict(url=address)),encoding='utf-8')
    print('Driver:    '+address+'/driver',flush=True);print('Dashboard: '+address+'/dashboard',flush=True)
    print('Database:  '+args.db+' | Stop: Ctrl+C',flush=True)
    try:server.serve_forever()
    except KeyboardInterrupt:pass
    finally:server.server_close()

if __name__=='__main__':main()
