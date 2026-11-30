import mysql from 'mysql2/promise';
import { createHmac, timingSafeEqual, randomUUID } from 'node:crypto';
import { checks, primaryKeyMap } from './mysqlChecks.js';
import { insertDefaults } from './mysqlDefaults.js';
import { runOperation } from './mysqlOperations.js';

const ident = name => { if (!/^[a-zA-Z_][a-zA-Z_0-9]*$/.test(name)) throw new Error('INVALID_SQL_IDENTIFIER'); return '`'+name+'`'; };
const placeholders = n => Array(n).fill('?').join(',');
const val = (v,c) => typeof v==='string' && /(?:_at|_date)$/.test(c||'') && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(v) ? new Date(v) : v === undefined ? null : v instanceof Date || Buffer.isBuffer(v) ? v : typeof v === 'object' && v !== null ? JSON.stringify(v) : v;
const boolFields = new Set(['active','enabled','is_read','site_animation_enabled','is_draw','is_public','archived','success','rewarded','settled']);
const jsonFields = new Set(['game_ids','badge_ids','title_colors','saved_colors','reactions','translations','detail','images','members','product_ids','settings','config','art_style','items','sections','payload','metadata','meta','receipt','bundle_items','item_ids','legacy_item_ids']);
function normalize(row) {
  if (!row) return row;
  for (const [k,v] of Object.entries(row)) {
    if(k==='_kodumi_email_unique'){delete row[k];continue;} if (v instanceof Date) row[k] = v.toISOString();
    else if (v !== null && boolFields.has(k) && (v === 0 || v === 1 || v === '0' || v === '1')) row[k] = Boolean(Number(v));
    else if (typeof v === 'string' && jsonFields.has(k)) { try { row[k] = JSON.parse(v); } catch {} }
  }
  return row;
}
function splitTop(s) { let depth=0,start=0,out=[]; for(let i=0;i<s.length;i++){if(s[i]==='(')depth++;else if(s[i]===')')depth--;else if(s[i]===','&&!depth){out.push(s.slice(start,i));start=i+1;}} if(depth)throw new Error('INVALID_FILTER');out.push(s.slice(start));return out; }
function clause(column,op,value) {
  const c=ident(column), ops={eq:'=',neq:'<>',gt:'>',gte:'>=',lt:'<',lte:'<=',ilike:'LIKE',like:'LIKE'};
  if(op==='in') { if(!Array.isArray(value))throw new Error('INVALID_FILTER');return value.length?{sql:`${c} IN (${placeholders(value.length)})`,args:value.map(v=>val(v,column))}:{sql:'1=0',args:[]}; }
  if(op==='is'||op==='not.is') { if(value!==null)throw new Error('INVALID_FILTER');return {sql:`${c} IS ${op==='not.is'?'NOT ':''}NULL`,args:[]}; }
  if(!ops[op])throw new Error('INVALID_FILTER');
  return {sql:op==='ilike'?`LOWER(${c}) LIKE LOWER(?)`:`${c} ${ops[op]} ?`,args:[val(value,column)]};
}
function combine(parts, op) { return {sql:parts.length?'('+parts.map(p=>p.sql).join(` ${op} `)+')':'1=1',args:parts.flatMap(p=>p.args)}; }
function parsePart(s) { const group=s.match(/^(and|or)\((.*)\)$/s); if(group)return combine(splitTop(group[2]).map(parsePart),group[1].toUpperCase());const m=s.match(/^([a-z_][a-z0-9_]*)\.(eq|neq|gt|gte|lt|lte|ilike|like)\.(.*)$/is);if(!m)throw new Error('INVALID_FILTER');return clause(m[1],m[2],m[3]); }
const project = cols => cols==='*'?'*':cols.split(',').map(c=>ident(c.trim())).join(',');
const bad = error => ({data:null,error,count:null});
class Query {
  constructor(db,table){this.db=db;this.table=table;this.action='select';this.columns='*';this.filters=[];this.sort=[];this.offset=0;this.size=null;this.options={};this.returning=false;this.shape='many';}
  select(columns='*',options={}){this.columns=columns;Object.assign(this.options,options);if(this.action!=='select')this.returning=true;return this;}
  insert(rows){this.action='insert';this.rows=rows;return this;}
  upsert(rows,options={}){this.action='upsert';this.rows=rows;this.writeOptions=options;return this;}
  update(rows){this.action='update';this.rows=rows;return this;}
  delete(options={}){this.action='delete';Object.assign(this.options,options);return this;}
  where(c,o,v){this.filters.push(clause(c,o,v));return this;}
  eq(c,v){return this.where(c,'eq',v);} neq(c,v){return this.where(c,'neq',v);} gt(c,v){return this.where(c,'gt',v);} gte(c,v){return this.where(c,'gte',v);} lt(c,v){return this.where(c,'lt',v);} lte(c,v){return this.where(c,'lte',v);} in(c,v){return this.where(c,'in',v);} is(c,v){return this.where(c,'is',v);} not(c,o,v){return this.where(c,'not.'+o,v);} ilike(c,v){return this.where(c,'ilike',v);}
  or(s){this.filters.push(combine(splitTop(s).map(parsePart),'OR'));return this;}
  order(c,{ascending=true}={}){this.sort.push(ident(c)+(ascending?' ASC':' DESC'));return this;}
  limit(n){this.size=Math.max(0,Math.trunc(Number(n)));if(!Number.isSafeInteger(this.size))throw new Error('INVALID_LIMIT');return this;}
  range(a,b){this.offset=Math.max(0,Math.trunc(Number(a)));return this.limit(Number(b)-this.offset+1);}
  single(){this.shape='single';return this;} maybeSingle(){this.shape='maybe';return this;}
  then(resolve,reject){return this.execute().then(resolve,reject);} catch(reject){return this.execute().catch(reject);}
  shaped(rows,count=null){if(this.shape!=='many'){if(rows.length>1||(this.shape==='single'&&rows.length!==1))throw Object.assign(new Error('EXPECTED_SINGLE_ROW'),{code:'EXPECTED_SINGLE_ROW'});rows=rows[0]||null;}return {data:rows,error:null,count};}
  async execute(){try{
    const t=ident(this.table),w=combine(this.filters,'AND'),where=` WHERE ${w.sql}`,p=project(this.columns);
    const tail=(this.sort.length?' ORDER BY '+this.sort.join(','):'')+(this.size!==null?` LIMIT ${this.size} OFFSET ${this.offset}`:'');
    if(this.action==='select'){
      let count=null;if(this.options.count==='exact'){const [r]=await this.db.query(`SELECT COUNT(*) AS n FROM ${t}${where}`,w.args);count=Number(r[0].n);}
      if(this.options.head)return {data:null,error:null,count};
      const [rows]=await this.db.query(`SELECT ${p} FROM ${t}${where}${tail}`,w.args);return this.shaped(rows.map(normalize),count);
    }
    return await this.db.transaction(async tx=>{
      const mustValidate=!!checks[this.table]&&this.action!=='delete';const keys=(this.returning||mustValidate)?await tx.primaryKeys(this.table):[];
      let returned=[],count=0;const validate=async row=>{if(!mustValidate)return;const f=combine(keys.map(k=>clause(k,'eq',row[k])),'AND');const predicates=checks[this.table].map(([name,pred])=>`NOT (${pred})`).join(' OR ');const [invalid]=await tx.query(`SELECT 1 FROM ${t} WHERE ${f.sql} AND (${predicates}) LIMIT 1`,f.args);if(invalid.length)throw new Error('CHECK_CONSTRAINT_FAILED: '+this.table);};
      const byKeys=async rows=>{ if(!keys.length)throw new Error('PRIMARY_KEY_REQUIRED');if(!rows.length)return [];const parts=rows.map(r=>combine(keys.map(k=>{if(r[k]===undefined||r[k]===null)throw new Error('PRIMARY_KEY_VALUE_REQUIRED');return clause(k,'eq',r[k]);}),'AND'));const f=combine(parts,'OR');const [found]=await tx.query(`SELECT ${p} FROM ${t} WHERE ${f.sql}`,f.args);return found.map(normalize); };
      if(this.action==='insert'||this.action==='upsert'){
        const rows=Array.isArray(this.rows)?this.rows:[this.rows];
        for(const input of rows){if(this.table==='users'&&this.action==='upsert')throw new Error('LOGIN_IMMUTABLE');const row=insertDefaults(this.table,input);if(row.id===undefined){const [fields]=await tx.query(`SHOW COLUMNS FROM ${t} LIKE 'id'`);if(fields[0]&&/^(?:var)?char\(36\)/i.test(fields[0].Type))row.id=randomUUID();}const cols=Object.keys(row).filter(k=>row[k]!==undefined);if(!cols.length)throw new Error('EMPTY_INSERT');const qcols=cols.map(ident);let suffix='';if(this.action==='upsert'){const conflict=(this.writeOptions?.onConflict||'').split(',').filter(Boolean);const updates=cols.filter(k=>!conflict.includes(k)&&input[k]!==undefined);suffix=' ON DUPLICATE KEY UPDATE '+((this.writeOptions?.ignoreDuplicates||!updates.length)?`${qcols[0]}=${qcols[0]}`:updates.map(k=>`${ident(k)}=VALUES(${ident(k)})`).join(','));}
          const [result]=await tx.query(`INSERT INTO ${t} (${qcols.join(',')}) VALUES (${placeholders(cols.length)})${suffix}`,cols.map(k=>val(row[k],k)));count+=result.affectedRows;
          if(this.returning||mustValidate){const identity={...row};if(keys.length===1&&identity[keys[0]]==null&&result.insertId)identity[keys[0]]=result.insertId;await validate(identity);if(this.returning)returned.push(...await byKeys([identity]));}
        }
      }else{
        let prior=[];if(this.returning||mustValidate){const [rows]=await tx.query(`SELECT * FROM ${t}${where} FOR UPDATE`,w.args);prior=rows;}
        if(this.action==='delete'){const [result]=await tx.query(`DELETE FROM ${t}${where}`,w.args);count=result.affectedRows;if(this.returning){returned=prior.map(r=>normalize(this.columns==='*'?r:Object.fromEntries(this.columns.split(',').map(k=>[k.trim(),r[k.trim()]]))));}}
        else {if(this.table==='users'&&('username' in this.rows||'username_key' in this.rows))throw new Error('LOGIN_IMMUTABLE');const cols=Object.keys(this.rows).filter(k=>this.rows[k]!==undefined);if(!cols.length)throw new Error('EMPTY_UPDATE');const [result]=await tx.query(`UPDATE ${t} SET ${cols.map(k=>ident(k)+'=?').join(',')}${where}`,[...cols.map(k=>val(this.rows[k],k)),...w.args]);count=result.affectedRows;const changed=prior.map(r=>({...r,...this.rows}));for(const r of changed)await validate(r);if(this.returning)returned=await byKeys(changed);}
      }
      return this.returning?this.shaped(returned,this.options.count==='exact'?count:null):{data:null,error:null,count:this.options.count==='exact'?count:null};
    });
  }catch(error){return bad(error);}}
}
const storageBuckets=new Set(['direct-chat-media','codumi-shop-public','codumi-support']);
const safeMime = /^(image\/(jpeg|png|webp|gif|avif)|audio\/[a-z0-9.+-]+|video\/[a-z0-9.+-]+|application\/octet-stream)$/i;
class Database {
  constructor(pool,config,connection=null){this.pool=pool;this.config=config;this.connection=connection;this.storage={from:bucket=>this.bucket(bucket)};}
  from(table){return new Query(this,table);}
  query(sql,args=[]){return (this.connection||this.pool).execute(sql,args);}
  async transaction(fn){if(this.connection){const sp='k_'+randomUUID().replace(/-/g,'');await this.connection.query('SAVEPOINT '+sp);try{const result=await fn(this);await this.connection.query('RELEASE SAVEPOINT '+sp);return result;}catch(e){try{await this.connection.query('ROLLBACK TO SAVEPOINT '+sp);await this.connection.query('RELEASE SAVEPOINT '+sp);}catch{}throw e;}}const c=await this.pool.getConnection();try{await c.beginTransaction();const result=await fn(new Database(this.pool,this.config,c));await c.commit();return result;}catch(e){await c.rollback();throw e;}finally{c.release();}}
  async primaryKeys(table){if(primaryKeyMap[table])return primaryKeyMap[table];const [rows]=await this.query(`SHOW KEYS FROM ${ident(table)} WHERE Key_name='PRIMARY'`);return rows.sort((a,b)=>a.Seq_in_index-b.Seq_in_index).map(r=>r.Column_name);}
  async operation(name,args={}){try{return {data:await runOperation(this,name,args),error:null};}catch(error){return bad(error);}}
  async init(){await this.query('SELECT 1');try{await this.query('SELECT 1 FROM kodumi_media_objects LIMIT 1');return;}catch(e){if(e.code!=='ER_NO_SUCH_TABLE')throw e;}await this.query('CREATE TABLE IF NOT EXISTS `kodumi_media_objects` (`bucket` VARCHAR(40) CHARACTER SET ascii NOT NULL, `object_path` VARCHAR(512) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, `mime` VARCHAR(128) NOT NULL, `content` LONGBLOB NOT NULL, PRIMARY KEY (`bucket`,`object_path`)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');}
  url(bucket,p){return `${this.config.publicUrl}/api/media/${encodeURIComponent(bucket)}/${encodeURIComponent(p)}`;}
  signature(bucket,p,exp){return createHmac('sha256',this.config.signingKey).update(JSON.stringify([bucket,p,exp])).digest('hex');}
  bucket(bucket){if(!storageBuckets.has(bucket))throw new Error('INVALID_BUCKET');const db=this;const check=p=>{if(typeof p!=='string'||!p||p.length>512||!/^[a-zA-Z0-9_./-]+$/.test(p)||p.split('/').some(s=>s==='..'||s==='.'||!s))throw new Error('INVALID_MEDIA_PATH');return p;};return {
    async upload(p,buffer,options={}){try{check(p);const mime=options.contentType||'application/octet-stream';if(!safeMime.test(mime)||!Buffer.isBuffer(buffer))throw new Error('INVALID_MEDIA');await db.query('INSERT INTO kodumi_media_objects (bucket,object_path,mime,content) VALUES (?,?,?,?)'+(options.upsert?' ON DUPLICATE KEY UPDATE mime=VALUES(mime),content=VALUES(content)':''),[bucket,p,mime,buffer]);return {data:{path:p},error:null};}catch(e){return bad(e);}},
    async download(p){try{const row=await db.readMedia(bucket,check(p));if(!row)throw new Error('MEDIA_NOT_FOUND');return {data:new Blob([row.content],{type:row.mime}),error:null};}catch(e){return bad(e);}},
    async remove(paths){try{paths.forEach(check);if(paths.length)await db.query(`DELETE FROM kodumi_media_objects WHERE bucket=? AND object_path IN (${placeholders(paths.length)})`,[bucket,...paths]);return {data:paths,error:null};}catch(e){return bad(e);}},
    getPublicUrl(p){if(bucket!=='codumi-shop-public')throw new Error('PRIVATE_MEDIA');return {data:{publicUrl:db.url(bucket,check(p))}};},
    async createSignedUrl(p,seconds){try{check(p);if(bucket!=='codumi-support')throw new Error('PRIVATE_MEDIA');const exp=Math.floor(Date.now()/1000)+Math.min(600,Math.max(1,Number(seconds)||1));return {data:{signedUrl:db.url(bucket,p)+`?exp=${exp}&sig=${db.signature(bucket,p,exp)}`},error:null};}catch(e){return bad(e);}}
  };}
  async readMedia(bucket,p){const [rows]=await this.query('SELECT mime,content FROM kodumi_media_objects WHERE bucket=? AND object_path=?',[bucket,p]);return rows[0]||null;}
  registerMediaRoutes(app){app.get('/api/media/:bucket/:object',async(req,res)=>{try{const {bucket,object:p}=req.params;if(bucket!=='codumi-shop-public'&&bucket!=='codumi-support')return res.sendStatus(404);if(bucket==='codumi-support'){const exp=Number(req.query.exp),sig=String(req.query.sig||'');if(!Number.isSafeInteger(exp)||exp<Math.floor(Date.now()/1000)||!/^[a-f0-9]{64}$/.test(sig)||!timingSafeEqual(Buffer.from(sig,'hex'),Buffer.from(this.signature(bucket,p,exp),'hex')))return res.sendStatus(403);}const row=await this.readMedia(bucket,p);if(!row||!safeMime.test(row.mime))return res.sendStatus(404);res.set({'Content-Type':row.mime,'X-Content-Type-Options':'nosniff','Cache-Control':bucket==='codumi-shop-public'?'public, max-age=300':'private, no-store'}).send(row.content);}catch(e){console.error('[media]',e.code||e.message);res.sendStatus(500);}});}
}
export { Database };
export function createDatabase(env=process.env){const {MYSQL_HOST,MYSQL_USER,MYSQL_PASSWORD,MYSQL_DATABASE}=env;if(!MYSQL_HOST||!MYSQL_USER||!MYSQL_PASSWORD||!MYSQL_DATABASE)throw new Error('MYSQL_CONFIG_REQUIRED');const publicUrl=(env.PUBLIC_API_URL||env.RENDER_EXTERNAL_URL||`http://localhost:${env.PORT||3001}`).replace(/\/$/,'');const pool=mysql.createPool({host:MYSQL_HOST,port:Number(env.MYSQL_PORT||3306),user:MYSQL_USER,password:MYSQL_PASSWORD,database:MYSQL_DATABASE,charset:'utf8mb4',timezone:'Z',dateStrings:['DATE'],decimalNumbers:true,supportBigNumbers:true,waitForConnections:true,connectionLimit:5,queueLimit:100,connectTimeout:10000,enableKeepAlive:true,...(env.MYSQL_SSL==='1'?{ssl:{rejectUnauthorized:true}}:{})});pool.on('connection', c=>{c.query("SET SESSION time_zone = '+00:00'", e=>{if(e)c.destroy();});c.query("SET SESSION sql_mode = IF(@@session.sql_mode LIKE '%STRICT_TRANS_TABLES%' OR @@session.sql_mode LIKE '%STRICT_ALL_TABLES%', @@session.sql_mode, CONCAT_WS(',',NULLIF(@@session.sql_mode,''),'STRICT_TRANS_TABLES'))", e=>{if(e)c.destroy();});});return new Database(pool,{publicUrl,signingKey:env.MEDIA_SIGNING_KEY||MYSQL_PASSWORD});}
