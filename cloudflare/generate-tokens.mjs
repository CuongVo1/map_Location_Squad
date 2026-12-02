import {randomBytes} from 'node:crypto';
import {writeFileSync} from 'node:fs';
const tokens=Object.fromEntries(Array.from({length:10},(_,i)=>[`member-${i+1}`,randomBytes(24).toString('hex')]));
writeFileSync('member-tokens.json',JSON.stringify(tokens),{flag:'wx',mode:0o600});
console.log('Created member-tokens.json; keep private.');
