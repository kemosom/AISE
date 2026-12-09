// Static hosts may serve gzip as a file or transparently decode it over HTTP.
export async function loadAmazonData(url:string):Promise<string>{
  const response=await fetch(url);
  if(!response.ok)throw new Error('The bundled Amazon data could not be loaded. Please retry.');
  const bytes=new Uint8Array(await response.arrayBuffer());
  const text=bytes[0]===0x1f&&bytes[1]===0x8b
    ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
    : new TextDecoder().decode(bytes);
  const data=JSON.parse(text);
  if(data.schema_version!==1||!Array.isArray(data.quality_routes)||!Array.isArray(data.scenarios))throw new Error('Unexpected dataset format. Reload the website and retry.');
  return text;
}
