import {DatabaseSync} from 'node:sqlite';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const dir=resolve(process.env.FOLIO_DATA_DIR||join(root,'data',process.env.FOLIO_MODE||'local'));
const db=new DatabaseSync(join(dir,'mijnfolio.sqlite'),{readOnly:true});
const rows=db.prepare('SELECT id AS referentie, email, subject AS onderwerp, message AS bericht, created FROM inbox ORDER BY created DESC').all();
console.log(JSON.stringify(rows.map(({created,...r})=>({...r,datum:new Date(created).toISOString()})),null,2));db.close();
