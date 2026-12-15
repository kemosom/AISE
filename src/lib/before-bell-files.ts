import JSZip from 'jszip';
import engine from '../../labs/lab09-11-before-the-bell/engine.py?raw';
import trainCSV from '../../labs/lab09-11-before-the-bell/data/poi-2.5.csv?raw';
import testCSV from '../../labs/lab09-11-before-the-bell/data/poi-3.0.csv?raw';
import sources from '../../labs/lab09-11-before-the-bell/data/sources.json';
import sheet from '../../labs/lab09-11-before-the-bell/lab-sheet.md?raw';
import theory from '../../labs/lab09-11-before-the-bell/theory.md?raw';
import riskSheet from '../../labs/lab09-11-before-the-bell/risk-lab-sheet.md?raw';
import riskTheory from '../../labs/lab09-11-before-the-bell/risk-theory.md?raw';

export function saveBlob(name:string,blob:Blob){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export function saveJSON(name:string,value:unknown){saveBlob(name,new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));}
const escapeXML=(s:unknown)=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

export async function workbookFile(cells:Record<string,any>,values:Record<string,number>){
  const zip=new JSZip();
  const headers=['Server','Requested shares','Filled shares','Price (USD)','Remaining shares','Exposure (USD)'];
  const all={...cells,...Object.fromEntries(headers.map((h,i)=>[String.fromCharCode(65+i)+'1',h])),E11:'TOTAL'};
  const rows=Array.from({length:11},(_,i)=>{
    const r=i+1;
    return `<row r="${r}">${Object.entries(all).filter(([k])=>Number(k.match(/\d+/)?.[0])===r).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>{
      const style=r===1?1:k[0]==='F'||k[0]==='D'?2:0;
      if(typeof v==='string'&&v.startsWith('='))return `<c r="${k}" s="${style}"><f>${escapeXML(v.slice(1))}</f><v>${values[k]??0}</v></c>`;
      return typeof v==='number'?`<c r="${k}" s="${style}"><v>${v}</v></c>`:`<c r="${k}" s="${style}" t="inlineStr"><is><t>${escapeXML(v)}</t></is></c>`;
    }).join('')}</row>`;
  }).join('');
  zip.file('[Content_Types].xml','<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>');
  zip.file('_rels/.rels','<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  zip.file('xl/workbook.xml','<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Exposure" sheetId="1" r:id="rId1"/></sheets><calcPr fullCalcOnLoad="1"/></workbook>');
  zip.file('xl/_rels/workbook.xml.rels','<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
  zip.file('xl/styles.xml','<?xml version="1.0"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
  zip.file('xl/worksheets/sheet1.xml',`<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="6" width="22" customWidth="1"/></cols><sheetData>${rows}</sheetData><autoFilter ref="A1:F9"/></worksheet>`);
  return zip.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}

export async function readWorkbook(file:File){
  if(file.size>2*1024*1024)throw new Error('Use the lab workbook, under 2 MB.');
  const zip=await JSZip.loadAsync(file);
  const part=zip.file('xl/worksheets/sheet1.xml');
  if(!part)throw new Error('The Exposure worksheet was not found.');
  const xml=new DOMParser().parseFromString(await part.async('string'),'application/xml');
  if(xml.querySelector('parsererror'))throw new Error('The workbook XML could not be read.');
  const allowed=[...Array.from({length:8},(_,i)=>['E'+(i+2),'F'+(i+2)]).flat(),'F11'];
  const formulas:Record<string,string>={};
  const expected=[[1000,800,25],[800,200,80],[1200,1000,40],[600,400,12.5],[900,900,60],[700,500,100],[1000,750,30],[1500,1200,50]];
  const inputs:Record<string,number>={};
  for(const cell of Array.from(xml.getElementsByTagName('c'))){
    const ref=cell.getAttribute('r')||'';
    const formula=cell.getElementsByTagName('f')[0];
    if(allowed.includes(ref)&&formula)formulas[ref]='='+formula.textContent;
    if(/^[BCD][2-9]$/.test(ref)){
      if(formula)throw new Error('Keep the supplied input cells unchanged. Edit only the formula cells.');
      inputs[ref]=Number(cell.getElementsByTagName('v')[0]?.textContent??'NaN');
    }
  }
  for(let i=0;i<8;i++)for(let j=0;j<3;j++)if(inputs[String.fromCharCode(66+j)+(i+2)]!==expected[i][j])throw new Error('The input records changed. Keep the original requested shares, filled shares and prices.');
  if(Object.keys(formulas).length!==17)throw new Error('Keep all 17 formula cells. Import the workbook downloaded from this lab.');
  return formulas;
}

export async function buildProject(mode:'risk'|'debugging',source:string,tests:string,formulas:Record<string,string>,settings:any,runs:any[],scenario:string,workbook?:any){
  const risk=mode==='risk';
  const zip=new JSZip();
  zip.file('bell_engine.py',engine);
  zip.file('lab-sheet.md',risk?riskSheet:sheet);zip.file('theory.md',risk?riskTheory:theory);
  zip.file('workspace.json',JSON.stringify(risk?{settings,scenario,runs}:{formulas,runs},null,2));
  if(risk){
    zip.file('poi-2.5.csv',trainCSV);zip.file('poi-3.0.csv',testCSV);zip.file('DATA_SOURCES.json',JSON.stringify(sources,null,2));
  }else{
    zip.file('order_guard.py',source);zip.file('test_order_guard.py',tests);
    if(workbook)zip.file('Exposure.xlsx',await workbookFile(workbook.cells,workbook.values));
  }
  const experiment=risk?
    "results=[dispatch(dict(action='train',train_csv=(p/'poi-2.5.csv').read_text(encoding='utf-8'),test_csv=(p/'poi-3.0.csv').read_text(encoding='utf-8'),**w['settings']))]":
    "results=[dispatch(dict(action='workbook',formulas=w['formulas'])),dispatch(dict(action='debug',source=(p/'order_guard.py').read_text(encoding='utf-8')))]";
  zip.file('run_lab.py',`"""Run inside the extracted project folder: python run_lab.py"""
import json
from pathlib import Path
from bell_engine import dispatch
p=Path(__file__).resolve().parent
w=json.loads((p/'workspace.json').read_text(encoding='utf-8'))
${experiment}
(p/'results.json').write_text(json.dumps(results,indent=2,allow_nan=False),encoding='utf-8')
for r in results:
 print(r['action'], ('AUC '+str(round(r['metrics']['auc'],3))) if r['action']=='train' else str(r['passed'])+'/'+str(r['total']))
print('Saved results.json.')
`);
  zip.file('README.md',risk?
    '# Lab 9: Apache POI Release Review\n\nOpen lab-sheet.md. With Python 3.10 or newer, run `python run_lab.py`. No extra packages are needed. Settings come from workspace.json. results.json contains the new local run; earlier browser runs remain in workspace.json.\n\nThe POI source CSVs are unchanged. See DATA_SOURCES.json for attribution, CC BY 4.0 license and checksums.\n':
    '# Labs 10 + 11: Before the Bell\n\nOpen lab-sheet.md. With Python 3.10 or newer, run `python -m unittest -v`, then `python run_lab.py`. No extra packages are needed. Read results.json.\n\nThe incident is documented in SEC Release 34-70694. The workbook and guard are teaching examples. Workbook formulas come from workspace.json. Editing Excel does not change that JSON. Import an edited workbook into the website, check it, then download a new project to include those edits.\n');
  return {name:risk?'Lab09_Apache_POI.zip':'Labs10_11_Before_the_Bell.zip',blob:await zip.generateAsync({type:'blob'})};
}

export async function downloadProject(...args:Parameters<typeof buildProject>){const file=await buildProject(...args);saveBlob(file.name,file.blob);}
