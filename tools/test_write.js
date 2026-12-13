const fs = require('fs');
const OUT = 'tools/test_write_output.json';
try{
  fs.writeFileSync(OUT, JSON.stringify({ok:true, ts: new Date().toISOString()}, null, 2));
  console.log('wrote', OUT);
  process.exit(0);
}catch(e){
  console.error('err', e.message);
  process.exit(1);
}
