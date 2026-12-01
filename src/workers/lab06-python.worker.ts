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
    self.postMessage({type: 'progress', text: request.action === 'train' ? 'Training the neural network…' : 'Evaluating the design…'});
    python.globals.set('_lab06_engine', engine);
    python.globals.set('_lab06_request', JSON.stringify(request));
    const result = await python.runPythonAsync(
      'import json\n_lab06_namespace = {}\nexec(compile(_lab06_engine, "lab06_engine.py", "exec"), _lab06_namespace)\njson.dumps(_lab06_namespace["dispatch"](json.loads(_lab06_request)), allow_nan=False)'
    );
    self.postMessage({id, result: JSON.parse(result)});
  } catch (error) {
    // A failed runtime load must be retryable on the next user request.
    if (request.action === 'train') ready = null;
    self.postMessage({id, error: error instanceof Error ? error.message : String(error)});
  }
}
self.onmessage = (event) => {
  sequence = sequence.then(() => execute(event.data));
};
export {};
