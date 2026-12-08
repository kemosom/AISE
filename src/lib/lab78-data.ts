// Fetch may transparently decode an HTTP gzip response. Detect the file bytes so
// the same dataset also works when static hosting serves it as application/gzip.
export async function loadRoomCsv(url:string):Promise<string> {
  const response=await fetch(url);
  if(!response.ok)throw new Error('The bundled room recordings could not be loaded. Please retry.');
  const bytes=new Uint8Array(await response.arrayBuffer());
  const csv=bytes[0]===0x1f&&bytes[1]===0x8b
    ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
    : new TextDecoder().decode(bytes);
  if(!csv.startsWith('timestamp,temperature,humidity,light,co2,humidity_ratio,occupied,source,source_id\n')) {
    throw new Error('The room dataset has an unexpected format. Reload the website and retry.');
  }
  return csv;
}
