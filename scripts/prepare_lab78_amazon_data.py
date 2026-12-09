"""Prepare a small, reproducible teaching subset of the real Amazon routing data.

Reads complete top-level route objects from official HTTP streams, not the full
3.1GB dataset. Original IDs/numbers are retained; missing source NaN becomes null.
"""
from pathlib import Path
import argparse, collections, concurrent.futures, datetime, gzip, hashlib, json, math, statistics, time, urllib.request

ROOT=Path(__file__).resolve().parents[1]
BASE='https://amazon-last-mile-challenges.s3.us-west-2.amazonaws.com/almrrc2021/almrrc2021-data-training/model_build_inputs/'
FEATURE_NAMES=['n_dropoff_stops','packages_per_stop','volume_utilization','service_seconds_per_stop','time_window_fraction','travel_seconds_per_stop','leg_time_cv','p90_leg_seconds','zone_switch_fraction','zone_reentry_fraction','mean_zone_run_length','long_leg_fraction']

def finite(value):return isinstance(value,(int,float)) and math.isfinite(value)
def clean(value):
    if isinstance(value,float) and not math.isfinite(value):return None
    if isinstance(value,dict):return {k:clean(v) for k,v in value.items()}
    if isinstance(value,list):return [clean(v) for v in value]
    return value

def stream_objects(name,count,cache_dir):
    """Yield first count complete route objects. JSON raw_decode accepts source NaN."""
    url=BASE+name
    request=urllib.request.Request(url,headers={'Range':'bytes=0-'})
    decoder=json.JSONDecoder();buffer='';position=0;read_bytes=0;digest=hashlib.sha256();started=False;yielded=0
    with urllib.request.urlopen(request,timeout=60) as response:
        print('STREAM',name,response.status,'etag',response.headers.get('ETag'),flush=True)
        while yielded<count:
            while position>=len(buffer) or buffer[position].isspace() or buffer[position] in ',{':
                if position<len(buffer):position+=1;continue
                payload=response.read(262144)
                if not payload:return
                read_bytes+=len(payload);digest.update(payload);buffer=buffer[position:]+payload.decode();position=0
            try:
                key,next_position=decoder.raw_decode(buffer,position)
                colon=next_position
                while colon<len(buffer) and buffer[colon].isspace():colon+=1
                if colon>=len(buffer) or buffer[colon]!=':':raise json.JSONDecodeError('Need colon',buffer,colon)
                value_position=colon+1
                while value_position<len(buffer) and buffer[value_position].isspace():value_position+=1
                value,next_position=decoder.raw_decode(buffer,value_position)
            except json.JSONDecodeError:
                payload=response.read(262144)
                if not payload:raise
                read_bytes+=len(payload);digest.update(payload);buffer=buffer[position:]+payload.decode();position=0
                continue
            assert key.startswith('RouteID_'),key
            yielded+=1
            yield key,value
            position=next_position
            if yielded%100==0:print(name,yielded,'routes',round(read_bytes/1e6,1),'MB read',flush=True)
        details=dict(url=url,etag=response.headers.get('ETag'),read_bytes=read_bytes,read_prefix_sha256=digest.hexdigest(),route_objects=yielded)
    (cache_dir/(name+'.source.json')).write_text(json.dumps(details,indent=2))

def cached_objects(name,count,cache_dir):
    path=cache_dir/(name+'.'+str(count)+'.json.gz')
    if path.exists():return json.loads(gzip.decompress(path.read_bytes()))
    records=dict(stream_objects(name,count,cache_dir))
    assert len(records)==count,(name,len(records))
    path.write_bytes(gzip.compress(json.dumps(records,separators=(',',':')).encode(),mtime=0))
    return records

def quantile(values,p):
    ordered=sorted(values);index=(len(ordered)-1)*p;lower=int(index);fraction=index-lower
    return ordered[lower]*(1-fraction)+ordered[min(lower+1,len(ordered)-1)]*fraction

def route_features(route,packages,sequence,travel):
    """Input: raw route/package objects, dropoff ID list and raw stop->stop matrix.

    All physical legs include station->first and last->station. A missing zone is
    a unique derived '__missing__:<stop ID>' category, leaving original zone null.
    No scan status, route score, actual sequence index or route ID is a feature.
    """
    station=next(s for s,v in route['stops'].items() if v['type']=='Station')
    assert len(sequence)==len(set(sequence))
    assert set(sequence)=={s for s,v in route['stops'].items() if v['type']=='Dropoff'}
    package_rows=[p for stop in sequence for p in packages.get(stop,{}).values()]
    n=len(sequence);n_packages=len(package_rows)
    volume=sum(p['dimensions']['depth_cm']*p['dimensions']['height_cm']*p['dimensions']['width_cm'] for p in package_rows)
    service=sum(p['planned_service_time_seconds'] for p in package_rows)
    window_count=sum(isinstance(p['time_window']['start_time_utc'],str) and isinstance(p['time_window']['end_time_utc'],str) for p in package_rows)
    path=[station]+list(sequence)+[station]
    legs=[float(travel[a][b]) for a,b in zip(path,path[1:])]
    mean=statistics.mean(legs)
    zones=[route['stops'][s].get('zone_id') if isinstance(route['stops'][s].get('zone_id'),str) else '__missing__:'+s for s in sequence]
    runs=[]
    for zone in zones:
        if not runs or runs[-1]!=zone:runs.append(zone)
    switches=max(0,len(runs)-1)
    reentries=len(runs)-len(set(runs))
    return [float(n),n_packages/max(1,n),volume/route['executor_capacity_cm3'],service/max(1,n),window_count/max(1,n_packages),
            sum(legs)/max(1,n),statistics.pstdev(legs)/max(1e-9,mean),quantile(legs,.9),switches/max(1,n-1),
            reentries/max(1,len(runs)),n/max(1,len(runs)),sum(t>600 for t in legs)/len(legs)]

def scenario_record(route_id,route,packages,sequence,travel):
    station=next(s for s,v in route['stops'].items() if v['type']=='Station')
    matrix_ids=[station]+sorted(s for s,v in route['stops'].items() if v['type']=='Dropoff')
    stops=[]
    for stop_id in matrix_ids:
        raw=route['stops'][stop_id];parcel_rows=[]
        for package_id,p in packages.get(stop_id,{}).items():
            dimensions=p['dimensions']
            parcel_rows.append(dict(id=package_id,volume_cm3=dimensions['depth_cm']*dimensions['height_cm']*dimensions['width_cm'],
                service_seconds=p['planned_service_time_seconds'],window_start=p['time_window']['start_time_utc'],
                window_end=p['time_window']['end_time_utc'],status=p.get('scan_status'),dimensions_cm=dimensions))
        stops.append(dict(id=stop_id,lat=raw['lat'],lon=raw['lng'],zone=raw.get('zone_id'),type=raw['type'],packages=parcel_rows))
    return clean(dict(route_id=route_id,date=route['date_YYYY_MM_DD'],depot=route['station_code'],quality=route['route_score'],
        departure_utc=route['date_YYYY_MM_DD']+' '+route['departure_time_utc'],capacity_cm3=route['executor_capacity_cm3'],
        station_id=station,stop_ids=matrix_ids[1:],matrix_stop_ids=matrix_ids,stops=stops,
        travel_seconds=[[travel[a][b] for b in matrix_ids] for a in matrix_ids],historical_sequence=list(sequence),
        historical_features=route_features(route,packages,sequence,travel)))

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--routes',type=int,default=1200)
    parser.add_argument('--cache-dir',type=Path,default=ROOT.parent/'amazon-source-cache')
    args=parser.parse_args();args.cache_dir.mkdir(parents=True,exist_ok=True)
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        futures={name:pool.submit(cached_objects,name,args.routes,args.cache_dir) for name in ['route_data.json','package_data.json','actual_sequences.json']}
        sources={name:future.result() for name,future in futures.items()}
    routes=sources['route_data.json'];packages=sources['package_data.json'];sequences=sources['actual_sequences.json']
    assert set(routes)==set(packages)==set(sequences)
    print('CLASS COUNTS',dict(collections.Counter(r['route_score'] for r in routes.values())),flush=True)
    print('DATES',len({r['date_YYYY_MM_DD'] for r in routes.values()}),'DEPOTS',len({r['station_code'] for r in routes.values()}),flush=True)
    quality=[];scenarios=[];chosen=collections.Counter();excluded_duplicates=0
    summaries_path=args.cache_dir/('quality_routes.'+str(args.routes)+'.json')
    details_path=args.cache_dir/('scenarios.'+str(args.routes)+'.json')
    if summaries_path.exists() and details_path.exists():
        quality=json.loads(summaries_path.read_text());scenarios=json.loads(details_path.read_text())
    else:
        for route_id,travel in stream_objects('travel_times.json',args.routes,args.cache_dir):
            route=routes[route_id];p=packages[route_id]
            ordered=sorted(sequences[route_id]['actual'],key=sequences[route_id]['actual'].get)
            sequence=[s for s in ordered if route['stops'][s]['type']=='Dropoff']
            features=route_features(route,p,sequence,travel)
            quality.append(dict(route_id=route_id,date=route['date_YYYY_MM_DD'],depot=route['station_code'],quality=route['route_score'],features=features))
            package_ids=[key for stop in sequence for key in p.get(stop,{})]
            duplicates=len(package_ids)!=len(set(package_ids))
            if duplicates:excluded_duplicates+=1
            label=route['route_score']
            if chosen[label]<2 and 80<=len(sequence)<=140 and features[4]>0 and not duplicates:
                scenarios.append(scenario_record(route_id,route,p,sequence,travel));chosen[label]+=1
                print('SCENARIO',label,route_id,'stops',len(sequence),'packages',len(package_ids),'windows',features[4],flush=True)
        summaries_path.write_text(json.dumps(clean(quality),separators=(',',':')))
        details_path.write_text(json.dumps(clean(scenarios),separators=(',',':')))
    assert len(quality)==args.routes
    assert len(scenarios)==6,[(s['quality'],s['route_id']) for s in scenarios]
    assert all(math.isfinite(value) for row in quality for value in row['features'])
    source_records=[]
    for name in ['route_data.json','package_data.json','actual_sequences.json','travel_times.json']:
        source_records.append(json.loads((args.cache_dir/(name+'.source.json')).read_text()))
    provenance=dict(dataset='2021 Amazon Last Mile Routing Research Challenge Dataset',published_total_routes=9184,
        published_training_routes=6112,published_evaluation_routes=3072,subset_routes=len(quality),planning_routes=len(scenarios),
        source_url='https://registry.opendata.aws/amazon-last-mile-challenges/',doi='10.1287/trsc.2022.1173',
        license='CC BY-NC 4.0',license_url='https://creativecommons.org/licenses/by-nc/4.0/',
        citation='Merchan, D., Arora, J., Pachon, J., Konduri, K., Winkenbach, M., Parks, S. and Noszek, J. (2022). 2021 Amazon Last Mile Routing Research Challenge: Data Set. Transportation Science. DOI 10.1287/trsc.2022.1173.',
        creators='Amazon.com and MIT Center for Transportation & Logistics',
        source_objects=source_records,selection='First '+str(args.routes)+' lexicographically ordered route IDs from the official training files. Full browser cases: first two routes per quality class with80–140 dropoff stops, at least one finite package time window and unique package IDs across stops. No stop subsets.',
        transforms='Renamed fields; preserved original IDs, source numbers, full travel matrices and historical sequence. Source NaN values become JSON null. Added package volumes and sequence-derived numeric summaries. Anonymized coordinates come from Amazon and are not exact street addresses.',
        feature_definitions=dict(zip(FEATURE_NAMES,[
            'Number of source Dropoff stops, excluding station.',
            'Number of package occurrences at Dropoff stops / number of Dropoff stops.',
            'Sum of depth*height*width over package occurrences / source executor_capacity_cm3.',
            'Sum of all package planned_service_time_seconds / number of Dropoff stops.',
            'Package occurrences with string start AND end time window / all package occurrences.',
            'Sum of source travel seconds from station through supplied dropoff sequence and back to station / number of Dropoff stops.',
            'Population standard deviation / mean of all station-inclusive leg times.',
            '90th percentile of all station-inclusive leg times, linearly interpolated at index (N-1)*0.9.',
            'Number of adjacent changes in zone ID / max(1,number of Dropoff stops-1). Missing zone is unique derived __missing__:<stopID>.',
            '(Number of contiguous zone runs - number of unique zones) / max(1,number of zone runs).',
            'Number of Dropoff stops / max(1,number of contiguous zone runs).',
            'Fraction of all station-inclusive legs whose source travel time exceeds600 seconds.'
        ])),quality_counts=dict(collections.Counter(r['quality'] for r in quality)),
        date_counts=dict(sorted(collections.Counter(r['date'] for r in quality).items())),depot_counts=dict(sorted(collections.Counter(r['depot'] for r in quality).items())),
        caveats=['Route-quality labels describe the historical full-route sequence. They are not correctness labels for generated dispatch software.',
                 'Scan status is retained only in detailed source records and never enters the feature vector.',
                 'Subset is deterministic and not a statistical sample of all Amazon delivery operations.',
                 'Package occurrences may repeat IDs in quality summaries; full planning scenarios exclude such routes to keep their teaching manifest unambiguous.',
                 'No driving trajectories, live vehicle locations or production software are supplied.'])
    bundle=dict(schema_version=1,provenance=provenance,feature_names=FEATURE_NAMES,quality_routes=quality,scenarios=scenarios)
    payload=json.dumps(clean(bundle),separators=(',',':'),allow_nan=False).encode()
    target=ROOT/'public/data/lab78/amazon-delivery.json.gz';target.parent.mkdir(parents=True,exist_ok=True)
    target.write_bytes(gzip.compress(payload,compresslevel=9,mtime=0))
    meta=dict(provenance,feature_names=FEATURE_NAMES,bundle_sha256=hashlib.sha256(payload).hexdigest(),compressed_sha256=hashlib.sha256(target.read_bytes()).hexdigest(),
        uncompressed_bytes=len(payload),compressed_bytes=target.stat().st_size,
        scenarios=[{k:s[k] for k in ['route_id','date','depot','quality','departure_utc','capacity_cm3','station_id']}|dict(n_stops=len(s['stop_ids']),n_packages=sum(len(v['packages']) for v in s['stops'])) for s in scenarios])
    metadata=ROOT/'labs/lab07-08-amazon/dataset.json';metadata.parent.mkdir(parents=True,exist_ok=True)
    metadata.write_text(json.dumps(meta,indent=2,allow_nan=False)+'\n')
    print('COMPLETE',json.dumps({k:meta[k] for k in ['subset_routes','planning_routes','quality_counts','compressed_bytes','bundle_sha256']}),flush=True)

if __name__=='__main__':main()
