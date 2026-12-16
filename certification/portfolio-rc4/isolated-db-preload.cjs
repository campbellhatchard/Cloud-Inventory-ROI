// Strict local unit harness only. Any unexpected DB call fails immediately.
const p=require('node:path').resolve(process.cwd(),'src/db.js');
require.cache[p]={id:p,filename:p,loaded:true,exports:{query(){throw new Error('DB must not be used by these isolated tests');},transaction(){throw new Error('DB must not be used by these isolated tests');}}};
