"""Run real HTTP, concurrency and restart checks. Writes service-results.json."""
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from concurrent.futures import ThreadPoolExecutor
import argparse, copy, hashlib, json, os, subprocess, sys, tempfile, time, unittest, threading
from delivery_contract import new_state, reference_event, make_event
from mutation_faults import FAULTS

ROOT=Path(__file__).resolve().parent

def canonical(value):return json.dumps(value,sort_keys=True,separators=(',',':'),ensure_ascii=False,allow_nan=False)
def file_hash(path):return hashlib.sha256(Path(path).read_text(encoding='utf-8').encode()).hexdigest()
def value_hash(value):return hashlib.sha256(canonical(value).encode()).hexdigest()

class Service:
    def __init__(self,folder,mission_file='mission.json',fault=''):
        self.folder=Path(folder);self.mission_file=mission_file;self.fault=fault;self.process=None;self.requests=0;self.key='';self.url='';self.lock=threading.Lock()
    def start(self):
        ready=self.folder/'ready.json'
        if ready.exists():ready.unlink()
        command=[sys.executable,str(ROOT/'server.py'),'--port','0','--db',str(self.folder/'state.sqlite'),'--mission',str(ROOT/self.mission_file),'--ready-file',str(ready),'--test-mode']
        if self.fault:command.extend(['--fault',self.fault])
        self.process=subprocess.Popen(command,cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE,text=True)
        deadline=time.monotonic()+15
        while not ready.exists():
            if self.process.poll() is not None:raise RuntimeError('Service startup failed: '+self.process.stderr.read())
            if time.monotonic()>deadline:self.stop();raise TimeoutError('Service did not start within 15 seconds.')
            time.sleep(.03)
        self.url=json.loads(ready.read_text())['url'];self.key=self.call('/api/session')[1]['key'];return self
    def stop(self):
        if self.process and self.process.poll() is None:
            self.process.terminate()
            try:self.process.wait(timeout=5)
            except subprocess.TimeoutExpired:self.process.kill();self.process.wait()
        if self.process and self.process.stderr:self.process.stderr.close()
    def call(self,path,event=None,extra_headers=None):
        with self.lock:self.requests+=1
        data=canonical(event).encode() if event is not None else None
        request=Request(self.url+path,data=data,headers={'Content-Type':'application/json','X-Lab-Key':self.key,**(extra_headers or {})},method='POST' if event is not None else 'GET')
        try:
            with urlopen(request,timeout=20) as response:return response.status,json.loads(response.read()),dict(response.headers)
        except HTTPError as error:return error.code,json.loads(error.read()),dict(error.headers)
    def state(self):return self.call('/api/state')[1]['state']
    def reset(self):assert self.call('/api/test/reset',{})[0]==200


def event(service,kind,package=None,stop=None,identity=None,at=None):
    state=service.state();mission=json.loads((ROOT/service.mission_file).read_text())
    current=mission['ordered_stops'][state['cursor']] if state['cursor']<len(mission['ordered_stops']) else mission['ordered_stops'][-1]
    return make_event(identity or 'request-'+str(service.requests),kind,stop or current,package,at=state['clock']+1 if at is None else at)

def first_multi(service,mission):
    for stop in mission['ordered_stops']:
        if len(mission['packages_by_stop'][stop])>=2:
            assert service.call('/api/events',event(service,'ARRIVE',stop=stop))[0]==200
            return stop,mission['packages_by_stop'][stop]
        assert service.call('/api/events',event(service,'ARRIVE',stop=stop))[0]==200
        for package in mission['packages_by_stop'][stop]:assert service.call('/api/events',event(service,'DELIVERED',package,stop))[0]==200
    raise AssertionError('This mission has no multi-package stop.')


def http_case(service,case,mission):
    service.reset();expected=new_state(mission);cache={}
    for index,message in enumerate(case['events']):
        key=message['event_id'];encoded=canonical(message)
        if key in cache:
            status=200 if cache[key]==encoded else 409
        else:
            expected=reference_event(expected,message,mission)
            status=422 if expected['last_outcome']=='rejected' else 200
            if status==200:cache[key]=encoded
        received,body,_=service.call('/api/events',message);actual=service.state()
        # The cached API response is historical; always compare the current stored state.
        if received!=status or actual!=expected:
            return dict(case=case['id'],step=index+1,event=message,expected_status=status,actual_status=received,expected=expected,actual=actual,error=body.get('error'))
    return None


def main():
    parser=argparse.ArgumentParser(description='Check the local delivery service using isolated temporary databases.')
    parser.add_argument('--output',default='service-results.json');parser.add_argument('--skip-mutations',action='store_true')
    args=parser.parse_args();mission=json.loads((ROOT/'mission.json').read_text());fixture=json.loads((ROOT/'unit_mission.json').read_text())
    manual=json.loads((ROOT/'manual_http_cases.json').read_text());generated=json.loads((ROOT/'generated_http_cases.json').read_text())
    checks=[];request_count=0;mutation=None
    def record(name,action):
        try:
            details=action() or {};checks.append(dict(name=name,passed=True,details=details));print('PASS  '+name,flush=True)
        except Exception as error:checks.append(dict(name=name,passed=False,error=type(error).__name__+': '+str(error)));print('FAIL  '+name+': '+str(error),flush=True)
    with tempfile.TemporaryDirectory(prefix='delivery-checks-') as temporary:
        folder=Path(temporary);live=Service(folder).start()
        try:
            def ordinary():
                live.reset();stop,packages=first_multi(live,mission);before=live.state();live.call('/api/events',event(live,'DELIVERED',packages[0],stop));after=live.state()
                assert after['cursor']==before['cursor'] and after['completed']==before['completed']+[packages[0]],'The first package advanced the stop or was not recorded.'
                return dict(stop=stop,remaining_packages=len(packages)-1)
            record('First package keeps the stop open',ordinary)
            def retry(new_id):
                live.reset();stop,packages=first_multi(live,mission);message=event(live,'DELIVERED',packages[0],stop);first=live.call('/api/events',message);before=live.state()
                again=dict(message,event_id='new-confirmation') if new_id else message
                second=live.call('/api/events',again);after=live.state()
                assert second[0]==200,'The retry was rejected.'
                assert after['cursor']==before['cursor'] and after['completed']==before['completed'],'The retry changed package accounting or stop progress.'
                if not new_id:assert first[:2]==second[:2] and second[2].get('X-Idempotent-Replay')=='true','An exact retry did not return the cached response.'
                return dict(unique_completed=len(set(after['completed'])),ledger_entries=len(after['completed']),http_status=second[0])
            record('Same message ID returns the saved response',lambda:retry(False))
            record('New message ID cannot complete a package twice',lambda:retry(True))
            def attempted():
                live.reset();stop,packages=first_multi(live,mission);before=live.state();live.call('/api/events',event(live,'DELIVERY_ATTEMPTED',packages[0],stop));after=live.state()
                assert after['completed']==before['completed'] and after['cursor']==before['cursor'] and after['attempts'].get(packages[0])==1,'An attempted delivery was counted as completed.'
            record('Failed delivery stays pending',attempted)
            def concurrent():
                live.reset();stop,packages=first_multi(live,mission);before=live.state();messages=[make_event('parallel-'+str(i),'DELIVERED',stop,packages[0],at=before['clock']+1) for i in range(8)]
                with ThreadPoolExecutor(max_workers=8) as pool:responses=list(pool.map(lambda message:live.call('/api/events',message)[0],messages))
                after=live.state();assert all(status==200 for status in responses),'At least one concurrent confirmation failed.'
                assert after['cursor']==before['cursor'] and after['completed']==before['completed']+[packages[0]],'Concurrent requests duplicated a package or advanced the stop.'
                return dict(parallel_requests=8,stored_completions=after['completed'].count(packages[0]))
            record('Eight concurrent confirmations count once',concurrent)
            def restart():
                live.reset();stop,packages=first_multi(live,mission);live.call('/api/events',event(live,'DELIVERED',packages[0],stop));before=live.state();first_pid=live.process.pid
                live.stop();live.start();after=live.state();assert after==before,'The service lost its state after restart.'
                live.call('/api/events',event(live,'DELIVERED',packages[0],stop,identity='after-restart'));final=live.state()
                assert final['completed']==before['completed'] and final['cursor']==before['cursor'],'A retry after restart changed the saved delivery.'
                return dict(process_before=first_pid,process_after=live.process.pid,state_restored=True)
            record('Restart preserves progress and retry handling',restart)
            def conflict():
                live.reset();stop,packages=first_multi(live,mission);message=event(live,'DELIVERED',packages[0],stop,identity='conflicting-id');live.call('/api/events',message);before=live.state()
                changed=dict(message,package_id=packages[1]);status,_,_=live.call('/api/events',changed)
                assert status==409 and live.state()==before,'Different content reused an accepted message ID.'
                next_event=event(live,'ARRIVE',stop=stop,identity='origin-check')
                assert live.call('/api/events',next_event,{'Origin':'https://example.invalid'})[0]==403 and live.state()==before,'A foreign origin changed the local mission.'
                assert live.call('/api/events',next_event,{'Origin':live.url})[0]==200,'A same-origin driver request was rejected.'
            record('Reused message ID with different content returns 409',conflict)
            def complete():
                live.reset();count=0
                for stop in mission['ordered_stops']:
                    assert live.call('/api/events',event(live,'ARRIVE',stop=stop))[0]==200
                    for package in mission['packages_by_stop'][stop]:
                        assert live.call('/api/events',event(live,'DELIVERED',package,stop))[0]==200;count+=1
                state=live.state();assert state['cursor']==len(mission['ordered_stops']) and len(state['completed'])==len(set(state['completed']))==count,'The complete route has missing or repeated packages.'
                return dict(stops=state['cursor'],packages=count)
            record('Complete real route through HTTP',complete)
        finally:live.stop();request_count+=live.requests
        clean=Service(folder/'fixture','unit_mission.json').start();case_failures={}
        try:
            for label,cases in [('manual',manual),('generated',generated)]:
                failures=[]
                for case in cases:
                    failure=http_case(clean,case,fixture)
                    if failure:failures.append(failure)
                case_failures[label]=failures
                checks.append(dict(name=label.title()+' inputs against the HTTP contract',passed=not failures,details=dict(scenarios=len(cases),events=sum(len(c['events']) for c in cases),failures=failures[:2])))
                print(('PASS  ' if not failures else 'FAIL  ')+label.title()+' HTTP inputs: '+str(len(cases)-len(failures))+'/'+str(len(cases)),flush=True)
        finally:clean.stop();request_count+=clean.requests
        unit=subprocess.run([sys.executable,'-m','unittest','-v'],cwd=ROOT,capture_output=True,text=True,timeout=45)
        # A separate process executes the exported student unittest file.
        import re
        matched=re.search(r'Ran (\d+) tests?',unit.stderr);unit_count=int(matched.group(1)) if matched else 0
        checks.append(dict(name='Student unittest assertions',passed=unit.returncode==0,details=dict(tests=unit_count,output=unit.stderr)))
        functional=all(row['passed'] for row in checks)
        if functional and not args.skip_mutations:
            mutation=[dict(suite=label,scenarios=len(cases),events=sum(len(c['events']) for c in cases),detected=[],witnesses=[]) for label,cases in [('manual',manual),('generated',generated)]]
            for fault,title,change in FAULTS:
                mutant=Service(folder/('fault-'+fault),'unit_mission.json',fault).start()
                try:
                    for row,cases in zip(mutation,[manual,generated]):
                        witness=None
                        for case in cases:
                            witness=http_case(mutant,case,fixture)
                            if witness:break
                        if witness:row['detected'].append(fault);row['witnesses'].append(dict(fault=fault,title=title,**witness))
                finally:mutant.stop();request_count+=mutant.requests
            for row in mutation:row.update(found=len(row['detected']),total_faults=len(FAULTS))
        elif not functional:print('Mutation scores withheld: fix the unmodified service first.',flush=True)
    report=dict(schema_version=1,kind='delivery-http-verification',completed_at=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),
        fingerprint=dict(server_sha256=file_hash(ROOT/'server.py'),source_sha256=file_hash(ROOT/'dispatcher.py'),tests_sha256=file_hash(ROOT/'test_dispatcher.py'),mission_sha256=value_hash(mission),route_id=mission['route_id']),
        checks=checks,passed=sum(row['passed'] for row in checks),total=len(checks),http_requests=request_count,functional_ok=functional,
        tests_count=unit_count,release_ready=functional and 4<=unit_count<=6,mutation=mutation,
        notes='Executed local HTTP requests against Python server processes and isolated SQLite databases. Restart check uses a new process with the same database. Manual and generated inputs use the same HTTP contract checker. Mutations are executed service variants.')
    Path(args.output).write_text(json.dumps(report,indent=2,allow_nan=False),encoding='utf-8')
    print(str(report['passed'])+'/'+str(report['total'])+' checks passed. HTTP requests: '+str(request_count)+'. Saved '+args.output,flush=True)
    if not functional:sys.exit(1)

if __name__=='__main__':main()
