/// <reference lib="webworker" />
const runtimeRoot = 'https://cdn.jsdelivr.net/pyodide/v0.26.2/full/';
let ready: Promise<any> | null = null;
let sequence = Promise.resolve();

async function execute(message: any) {
  const {id, engine, request} = message;
  try {
    if (!ready) {
      self.postMessage({type: 'progress', text: 'Loading Python and NumPy…'});
      ready = (async () => {
        const runtime = await import(/* @vite-ignore */ runtimeRoot + 'pyodide.mjs');
        const python = await runtime.loadPyodide({indexURL: runtimeRoot});
        await python.loadPackage('numpy');
        python.setStdout({batched: (text: string) => self.postMessage({type: 'progress', text})});
        return python;
      })();
    }
    const python = await ready;
    self.postMessage({type: 'progress', text: 'Running the planning and testing experiment…'});
    python.globals.set('_lab78_engine', engine);
    python.globals.set('_lab78_request', JSON.stringify(request));
    const result = await python.runPythonAsync(
      'import json\n_lab78_namespace = {}\nexec(compile(_lab78_engine, "lab78_engine.py", "exec"), _lab78_namespace)\njson.dumps(_lab78_namespace["dispatch"](json.loads(_lab78_request)), allow_nan=False)'
    );
    self.postMessage({id, result: JSON.parse(result)});
  } catch (error) {
    // A failed runtime load must be retryable on the next user request.
    ready = null;
    self.postMessage({id, error: error instanceof Error ? error.message : String(error)});
  }
}
self.onmessage = (event) => {
  sequence = sequence.then(() => execute(event.data));
};
export {};
