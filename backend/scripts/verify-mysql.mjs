// Read-only verification: does not create, delete or update database rows.
import { createDatabase } from '../src/core/mysqlDatabase.js';
import { checks } from '../src/core/mysqlChecks.js';
import columns from './mysql-schema-columns.json' with {type:'json'};
import { operationNames } from '../src/core/mysqlOperations.js';
const db=createDatabase();
try {
 const [[info]]=await db.query('SELECT VERSION() AS version,DATABASE() AS db,@@session.time_zone AS timezone,@@session.sql_mode AS sql_mode,@@max_allowed_packet AS max_allowed_packet');
 console.log(info);
 let failures=0;
 if(!String(info.version).startsWith('5.7.44'))console.warn('Expected MySQL 5.7.44, actual version:',info.version);
 if(info.timezone!=='+00:00'){console.error('Session time_zone is not UTC');failures++;}
 if(!/STRICT_(TRANS|ALL)_TABLES/.test(info.sql_mode||'')){console.error('Enable strict SQL mode');failures++;}
 const [actual]=await db.query('SELECT TABLE_NAME AS t,COLUMN_NAME AS c FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE()');
 const known=new Set(actual.map(x=>`${x.t}.${x.c}`));
 for(const [table,fields] of Object.entries(columns))for(const field of fields)if(!known.has(`${table}.${field}`)){console.error('Missing:',table+'.'+field);failures++;}
 if(!failures){for(const [table,rules] of Object.entries(checks))for(const [name,predicate] of rules){const [[row]]=await db.query(`SELECT COUNT(*) AS invalid FROM \`${table}\` WHERE NOT (${predicate})`);if(Number(row.invalid)){console.error(name,': invalid rows',row.invalid);failures++;}}}
 console.log(`Server operations: ${operationNames.length}; schema tables: ${Object.keys(columns).length}; constraint rules: ${Object.values(checks).flat().length}`);
 if(failures){console.error('FAILED:',failures,'issues');process.exitCode=1;}else console.log('PASS: schema and stored data checks. This is not an end-to-end test.');
} catch(error){console.error('MySQL verification failed:',error.code||error.message);process.exitCode=1;} finally {await db.pool.end();}
