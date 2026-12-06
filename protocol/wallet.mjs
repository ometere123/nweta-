// Encrypted agent signer creation, dependency-free.
// Produces a Web3 Secret Storage v3 keystore (scrypt + AES-128-CTR + Keccak-256 MAC), the format
// read by Foundry (`cast --keystore`), viem/ethers tooling and most wallets. The private key is
// generated in memory, encrypted immediately and never printed, logged or returned by the CLI.
import {createCipheriv,createDecipheriv,createECDH,randomBytes,scryptSync,timingSafeEqual,randomUUID} from 'node:crypto';

// ---- Keccak-256 (Ethereum's pre-standard SHA-3 padding) ----
const RC=[0x0000000000000001n,0x0000000000008082n,0x800000000000808an,0x8000000080008000n,0x000000000000808bn,0x0000000080000001n,
  0x8000000080008081n,0x8000000000008009n,0x000000000000008an,0x0000000000000088n,0x0000000080008009n,0x000000008000000an,
  0x000000008000808bn,0x800000000000008bn,0x8000000000008089n,0x8000000000008003n,0x8000000000008002n,0x8000000000000080n,
  0x000000000000800an,0x800000008000000an,0x8000000080008081n,0x8000000000008080n,0x0000000080000001n,0x8000000080008008n];
const ROT=[0,1,62,28,27,36,44,6,55,20,3,10,43,25,39,41,45,15,21,8,18,2,61,56,14];
const M=(1n<<64n)-1n,rotl=(x,n)=>n===0?x:((x<<BigInt(n))|(x>>BigInt(64-n)))&M;
function f1600(s){
  for(let round=0;round<24;round++){
    const C=[0,1,2,3,4].map(x=>s[x]^s[x+5]^s[x+10]^s[x+15]^s[x+20]);
    const D=[0,1,2,3,4].map(x=>C[(x+4)%5]^rotl(C[(x+1)%5],1));
    for(let i=0;i<25;i++)s[i]^=D[i%5];
    const B=new Array(25);
    for(let x=0;x<5;x++)for(let y=0;y<5;y++)B[y+5*((2*x+3*y)%5)]=rotl(s[x+5*y],ROT[x+5*y]);
    for(let x=0;x<5;x++)for(let y=0;y<5;y++)s[x+5*y]=B[x+5*y]^((~B[(x+1)%5+5*y])&M&B[(x+2)%5+5*y]);
    s[0]^=RC[round];
  }
}
export function keccak256(data){
  const rate=136,msg=Buffer.from(data),padded=Buffer.alloc(Math.ceil((msg.length+1)/rate)*rate);
  msg.copy(padded);padded[msg.length]^=0x01;padded[padded.length-1]^=0x80;
  const s=new Array(25).fill(0n);
  for(let off=0;off<padded.length;off+=rate){
    for(let i=0;i<rate/8;i++)s[i]^=padded.readBigUInt64LE(off+i*8);
    f1600(s);
  }
  const out=Buffer.alloc(32);for(let i=0;i<4;i++)out.writeBigUInt64LE(s[i],i*8);return out;
}

const ORDER=BigInt('0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141');
export function addressOf(privateKey){
  const ecdh=createECDH('secp256k1');ecdh.setPrivateKey(privateKey);
  const pub=ecdh.getPublicKey(null,'uncompressed').subarray(1);
  return checksum('0x'+keccak256(pub).subarray(12).toString('hex'));
}
export function checksum(address){
  const a=address.toLowerCase().replace(/^0x/,''),h=keccak256(Buffer.from(a,'ascii')).toString('hex');
  return '0x'+[...a].map((c,i)=>parseInt(h[i],16)>=8?c.toUpperCase():c).join('');
}
function newKey(){for(;;){const k=randomBytes(32),v=BigInt('0x'+k.toString('hex'));if(v>0n&&v<ORDER)return k;}}

const SCRYPT={n:262144,r:8,p:1,dklen:32};
function derive(password,salt,{n,r,p,dklen}){
  return scryptSync(Buffer.from(password.normalize('NFKC'),'utf8'),salt,dklen,{N:n,r,p,maxmem:256*n*r+(1<<24)});
}
/** Create a new encrypted keystore. Returns {address, keystore}; the plaintext key is discarded. */
export function createKeystore(password,{kdf=SCRYPT}={}){
  if(typeof password!=='string'||password.length<12)throw Error('Use a passphrase of at least 12 characters');
  const key=newKey();
  try{return {address:addressOf(key),keystore:encrypt(key,password,kdf)};}finally{key.fill(0);}
}
function encrypt(key,password,kdf){
  const salt=randomBytes(32),iv=randomBytes(16),dk=derive(password,salt,kdf);
  const cipher=createCipheriv('aes-128-ctr',dk.subarray(0,16),iv),ciphertext=Buffer.concat([cipher.update(key),cipher.final()]);
  const mac=keccak256(Buffer.concat([dk.subarray(16,32),ciphertext]));dk.fill(0);
  return {version:3,id:randomUUID(),address:addressOf(key).slice(2).toLowerCase(),
    crypto:{cipher:'aes-128-ctr',cipherparams:{iv:iv.toString('hex')},ciphertext:ciphertext.toString('hex'),
      kdf:'scrypt',kdfparams:{...kdf,salt:salt.toString('hex')},mac:mac.toString('hex')}};
}
/** Decrypt in memory for the caller's own signer (e.g. viem privateKeyToAccount). Never log the result. */
export function decryptKeystore(keystore,password){
  const c=keystore?.crypto??keystore?.Crypto;
  if(keystore?.version!==3||c?.kdf!=='scrypt'||c.cipher!=='aes-128-ctr')throw Error('Unsupported keystore');
  const {n,r,p,dklen}=c.kdfparams??{};
  // Bound attacker-controlled KDF parameters (memory/CPU exhaustion) and reject malformed fields.
  if(!Number.isInteger(n)||n<2||n>(1<<20)||(n&(n-1))!==0||!Number.isInteger(r)||r<1||r>32||!Number.isInteger(p)||p<1||p>16||dklen!==32)throw Error('Unsupported keystore');
  if(!/^[0-9a-f]{64}$/i.test(c.ciphertext??'')||!/^[0-9a-f]{64}$/i.test(c.mac??'')||!/^[0-9a-f]{32}$/i.test(c.cipherparams?.iv??'')||!/^[0-9a-f]+$/i.test(c.kdfparams.salt??''))throw Error('Corrupted keystore');
  const dk=derive(password,Buffer.from(c.kdfparams.salt,'hex'),c.kdfparams),ct=Buffer.from(c.ciphertext,'hex');
  const mac=keccak256(Buffer.concat([dk.subarray(16,32),ct]));
  if(!timingSafeEqual(mac,Buffer.from(c.mac,'hex'))){dk.fill(0);throw Error('Wrong passphrase or corrupted keystore');}
  const d=createDecipheriv('aes-128-ctr',dk.subarray(0,16),Buffer.from(c.cipherparams.iv,'hex'));dk.fill(0);
  const key=Buffer.concat([d.update(ct),d.final()]);
  if(keystore.address&&addressOf(key).slice(2).toLowerCase()!==keystore.address.toLowerCase())throw Error('Keystore address mismatch');
  return '0x'+key.toString('hex');
}
/** Public address recorded in a keystore file (no passphrase needed). */
export const keystoreAddress=keystore=>checksum('0x'+String(keystore.address).replace(/^0x/,''));
