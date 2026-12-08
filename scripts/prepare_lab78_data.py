"""Reproduce the bundled UCI room recordings without inventing sensor readings."""
import argparse
import csv
import datetime as dt
import gzip
import hashlib
import io
import json
from pathlib import Path
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parents[1]
URL = 'https://archive.ics.uci.edu/static/public/357/occupancy+detection.zip'

def prepare(raw_directory=None):
    names = ['datatest.txt', 'datatraining.txt', 'datatest2.txt']
    if raw_directory:
        raw = {name:(Path(raw_directory)/name).read_bytes() for name in names}
    else:
        with urllib.request.urlopen(URL, timeout=45) as response:
            archive = zipfile.ZipFile(io.BytesIO(response.read()))
        raw = {name:archive.read(name) for name in names}
    records = []
    sources = []
    for name in names:
        reader = csv.reader(io.StringIO(raw[name].decode()))
        header = next(reader)
        rows = list(reader)
        assert header == ['date','Temperature','Humidity','Light','CO2','HumidityRatio','Occupancy']
        assert all(len(row)==8 for row in rows), 'The source has an unlabelled row ID before the seven header fields.'
        records.extend([row[1:]+[name,row[0]] for row in rows])
        sources.append(dict(file=name,rows=len(rows),sha256=hashlib.sha256(raw[name]).hexdigest()))
    records.sort(key=lambda row:row[0])
    assert len(records)==20560 and len({row[0] for row in records})==20560
    output=io.StringIO(newline='')
    writer=csv.writer(output,lineterminator='\n')
    writer.writerow(['timestamp','temperature','humidity','light','co2','humidity_ratio','occupied','source','source_id'])
    writer.writerows(records)
    payload=output.getvalue().encode()
    directory=ROOT/'public/data/lab78'
    directory.mkdir(parents=True,exist_ok=True)
    (directory/'room-readings.csv.gz').write_bytes(gzip.compress(payload,compresslevel=9,mtime=0))
    test=[row for row in records if row[-2]=='datatest2.txt']
    def stamp(row): return dt.datetime.fromisoformat(row[0])
    def valid_window(index):
        return index+120<=len(test) and all(0<(stamp(b)-stamp(a)).total_seconds()<=90 for a,b in zip(test[index:index+119],test[index+1:index+120]))
    changes=[];previous_light=False;previous_fan=False;previous_occupied=False;empty=120;fan_age=0;previous_time=None
    for row in test:
        when=stamp(row);elapsed=0 if previous_time is None else (when-previous_time).total_seconds()
        occupied=bool(int(row[6]));co2=float(row[4]);temperature=float(row[1])
        empty=0 if occupied or previous_occupied else min(120,empty+elapsed)
        fan_age=min(120,fan_age+elapsed) if previous_fan else 0
        light=occupied or empty<120
        fan=co2>=1000 or temperature>=26 or (previous_fan and (fan_age<120 or co2>800 or temperature>25))
        changes.append(int(light!=previous_light)+int(fan!=previous_fan))
        if not fan or not previous_fan:fan_age=0
        previous_light,previous_fan,previous_occupied,previous_time=light,fan,occupied,when
    def window_changes(index):return sum(changes[index:index+120])
    busy=max((i for i in range(0,len(test)-120,10) if valid_window(i)),key=window_changes)
    windows=[dict(id='busy',index=busy,label='Busy period: '+test[busy][0])]
    for day in sorted({r[0][:10] for r in test}):
        indices=[i for i,r in enumerate(test) if r[0][:10]==day and r[0][11:13]=='09' and valid_window(i)]
        if not indices: indices=[i for i,r in enumerate(test) if r[0][:10]==day and valid_window(i)]
        if indices:
            i=indices[0]
            windows.append(dict(id=day,index=i,label=test[i][0]+' (120 readings)'))
    info=dict(name='UCI Occupancy Detection',creators='Luis Candanedo',doi='10.24432/C5X01N',
        source_url='https://archive.ics.uci.edu/dataset/357/occupancy+detection',download_url=URL,
        license='CC BY 4.0',rows=len(records),train_rows=10808,test_rows=9752,
        train_start=records[0][0],train_end=[r for r in records if r[-2]!='datatest2.txt'][-1][0],
        test_start=test[0][0],test_end=test[-1][0],
        transform='Sorted the original rows by timestamp, added source filename/row ID, renamed headers and compressed as gzip. Original sensor numbers are preserved.',
        csv_sha256=hashlib.sha256(payload).hexdigest(),sources=sources,windows=windows)
    (ROOT/'labs/lab07-08-smart-room/dataset.json').write_text(json.dumps(info,indent=2)+'\n')
    print(json.dumps(dict(rows=len(records),csv_bytes=len(payload),gzip_bytes=(directory/'room-readings.csv.gz').stat().st_size,windows=windows)))

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--raw-directory')
    prepare(parser.parse_args().raw_directory)
