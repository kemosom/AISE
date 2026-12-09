/// <reference lib="webworker" />
import {loadAmazonData} from '../lib/lab78-data';
const runtimeRoot='https://cdn.jsdelivr.net/pyodide/v0.26.2/full/';
let ready:Promise<any>|null=null;
let data:Promise<string>|null=null;
let sequence=Promise.resolve();

async function execute(message:any){
  const {id,sources,request,metadata,datasetUrl,baselineSource}=message;
  try{
    if(!ready){
      self.postMessage({type:'progress',text:'Loading Python and NumPy…'});
      ready=(async()=>{
        const runtime=await import(/* @vite-ignore */ runtimeRoot+'pyodide.mjs');
        const python=await runtime.loadPyodide({indexURL:runtimeRoot});
        await python.loadPackage('numpy');
        python.setStdout({batched:(text:string)=>self.postMessage({type:'progress',text})});
        return python;
      })();
    }
    const python=await ready;
    if(!data){self.postMessage({type:'progress',text:'Loading the real Amazon route data…'});data=loadAmazonData(datasetUrl);}
    python.globals.set('_amazon_data',await data);
    python.globals.set('_amazon_sources',JSON.stringify(sources));
    python.globals.set('_amazon_metadata',JSON.stringify(metadata));
    python.globals.set('_amazon_request',JSON.stringify(request));
    python.globals.set('_amazon_baseline',baselineSource);
    const result=await python.runPythonAsync(`import json, sys, types
for _name, _code in json.loads(_amazon_sources).items():
    _module = types.ModuleType(_name)
    _module.__file__ = _name + '.py'
    sys.modules[_name] = _module
    exec(compile(_code, _module.__file__, 'exec'), _module.__dict__)
json.dumps(sys.modules['lab78_engine'].experiment(json.loads(_amazon_request), _amazon_data, json.loads(_amazon_metadata), _amazon_baseline), allow_nan=False)`);
    self.postMessage({id,result:JSON.parse(result)});
  }catch(error){
    ready=null;data=null;
    self.postMessage({id,error:error instanceof Error?error.message:String(error)});
  }
}
self.onmessage=event=>{sequence=sequence.then(()=>execute(event.data));};
export {};
