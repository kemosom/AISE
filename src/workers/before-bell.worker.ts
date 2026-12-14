/// <reference lib="webworker" />
const root='https://cdn.jsdelivr.net/pyodide/v0.26.2/full/';
let ready:Promise<any>|null=null;
let sequence=Promise.resolve();
async function execute(message:any){
  const {id,engine,request}=message;
  try{
    if(!ready){
      self.postMessage({type:'progress',text:'Loading Python. The first run takes a little longer.'});
      ready=(async()=>{const runtime=await import(/* @vite-ignore */ root+'pyodide.mjs');return runtime.loadPyodide({indexURL:root});})();
    }
    const py=await ready;
    py.globals.set('_bell_engine',engine);
    py.globals.set('_bell_request',JSON.stringify(request));
    const raw=await py.runPythonAsync('import json\n_bell_namespace={}\nexec(compile(_bell_engine,"bell_engine.py","exec"),_bell_namespace)\njson.dumps(_bell_namespace["dispatch"](json.loads(_bell_request)),allow_nan=False)');
    self.postMessage({id,result:JSON.parse(raw)});
  }catch(e){ready=null;self.postMessage({id,error:e instanceof Error?e.message:String(e)});}
}
self.onmessage=e=>{sequence=sequence.then(()=>execute(e.data));};
export {};
