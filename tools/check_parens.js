const fs = require('fs');
const path = process.argv[2] || 'backend/routes/auth.js';
const s = fs.readFileSync(path, 'utf8');
let stack=[]; // will hold {index,line}
const lines = s.split('\n');
for(let i=0;i<lines.length;i++){
  const line = lines[i];
  for(let j=0;j<line.length;j++){
    const ch = line[j];
    if(ch === '(') stack.push({index: j, line: i+1});
    else if(ch === ')') {
      if(stack.length) stack.pop();
      else { console.log('Unmatched ) at line', i+1); process.exit(0); }
    }
  }
}
console.log('Unmatched ( count:', stack.length);
if(stack.length){
  console.log('Unmatched ( at lines:', stack.map(x=>x.line).join(', '));
} else console.log('No unmatched (');
