"""Build the exact downloadable files and verify real HTTP service behavior."""
from pathlib import Path
import contextlib, gzip, hashlib, io, json, subprocess, sys, tempfile
ROOT=Path(__file__).resolve().parents[1];LAB=ROOT/'labs/lab07-08-amazon';sys.path.insert(0,str(LAB))
from lab78_engine import experiment
metadata=json.loads((LAB/'dataset.json').read_text());payload=gzip.decompress((ROOT/'public/data/lab78/amazon-delivery.json.gz').read_bytes()).decode()
assets={p.name:p.read_text() for p in (LAB/'service').iterdir() if p.is_file()}
base=(LAB/'dispatcher.py').read_text();fixed=(ROOT/'scripts/fixtures/lab78_amazon_reference.py').read_text();tests=(ROOT/'scripts/fixtures/lab78_amazon_tests.py').read_text()
reports=[]
with tempfile.TemporaryDirectory() as temporary:
    for label,source in [('baseline',base),('repaired',fixed)]:
        request=dict(mode='student',source=source,tests_source=tests)
        with contextlib.redirect_stdout(io.StringIO()):result=experiment(request,payload,metadata,base)
        directory=Path(temporary)/label;directory.mkdir()
        files={**result['project'],**assets,'delivery_contract.py':(LAB/'lab78_runtime.py').read_text(),'mutation_faults.py':(LAB/'lab78_testing.py').read_text().replace('from lab78_runtime import','from delivery_contract import')}
        files['test_support.py']=files['test_support.py'].replace('from generated_dispatcher import apply_event, new_state','from dispatcher import apply_event\nfrom delivery_contract import new_state')
        for name,text in files.items():(directory/name).write_text(text,encoding='utf-8')
        completed=subprocess.run([sys.executable,'verify_service.py'],cwd=directory,capture_output=True,text=True,timeout=120)
        report=json.loads((directory/'service-results.json').read_text());reports.append(report)
        assert report['fingerprint']['source_sha256']==result['snapshot']['source_sha256']
        assert report['fingerprint']['tests_sha256']==result['snapshot']['tests_sha256']
        assert report['fingerprint']['mission_sha256']==result['snapshot']['mission_sha256']
        assert report['fingerprint']['server_sha256']==hashlib.sha256(assets['server.py'].encode()).hexdigest()
        assert report['passed']==sum(c['passed'] for c in report['checks'])
        assert report['total']==len(report['checks'])==11 and report['http_requests']>600
        if label=='baseline':
            assert completed.returncode==1 and not report['functional_ok'] and report['mutation'] is None
            failed={c['name'] for c in report['checks'] if not c['passed']}
            assert 'New message ID cannot complete a package twice' in failed
            assert 'Eight concurrent confirmations count once' in failed
        else:
            assert completed.returncode==0,completed.stdout+completed.stderr
            assert report['functional_ok'] and report['release_ready'] and report['passed']==11
            restart=next(c for c in report['checks'] if c['name'].startswith('Restart'))['details']
            assert restart['process_before']!=restart['process_after'] and restart['state_restored']
            full=next(c for c in report['checks'] if c['name']=='Complete real route through HTTP')['details']
            assert full==dict(stops=105,packages=199)
            assert len(report['mutation'])==2
            for row in report['mutation']:
                assert row['found']==len(row['detected'])==len(row['witnesses']) and row['total_faults']==8 and row['scenarios']==6
            # Unit tests must follow dispatcher.py edits, rather than an older generated file.
            (directory/'dispatcher.py').write_text(base)
            again=subprocess.run([sys.executable,'-m','unittest','-v'],cwd=directory,capture_output=True,text=True)
            assert again.returncode!=0
print('PASS: downloadable API and SQLite store, real concurrency, distinct-process recovery, full 105-stop route, baseline failures, executed HTTP mutation comparisons, exact fingerprints and unittest linkage to edited source.')
print(json.dumps([dict(passed=r['passed'],total=r['total'],requests=r['http_requests'],mutation=None if r['mutation'] is None else [s['found'] for s in r['mutation']]) for r in reports]))
