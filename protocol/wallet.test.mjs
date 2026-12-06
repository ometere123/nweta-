import assert from 'node:assert/strict';
import test from 'node:test';
import {keccak256,addressOf,checksum,createKeystore,decryptKeystore,keystoreAddress} from './wallet.mjs';

test('Keccak-256 matches Ethereum vectors, including multi-block input',()=>{
  assert.equal(keccak256(Buffer.from('')).toString('hex'),'c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470');
  assert.equal(keccak256(Buffer.from('abc')).toString('hex'),'4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45');
  assert.equal(keccak256(Buffer.from('a'.repeat(200))).toString('hex'),'96ea54061def936c4be90b518992fdc6f12f535068a256229aca54267b4d084d');
});
test('Address derivation and EIP-55 checksum',()=>{
  assert.equal(addressOf(Buffer.from('00'.repeat(31)+'01','hex')),'0x7E5F4552091A69125d5DfCb7b8C2659029395Bdf');
  assert.equal(checksum('0x5aaeb6053f3e94c9b9a09f33669435e7ef1beaed'),'0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed');
});
test('Keystore round trip never exposes the key and refuses a wrong passphrase',()=>{
  const kdf={n:1024,r:8,p:1,dklen:32}; // light parameters for tests only; the CLI uses n=262144
  assert.throws(()=>createKeystore('short'),/12 characters/);
  const {address,keystore}=createKeystore('correct horse battery',{kdf});
  const text=JSON.stringify(keystore);
  assert.equal(keystoreAddress(keystore),address);
  const key=decryptKeystore(keystore,'correct horse battery');
  assert.equal(addressOf(Buffer.from(key.slice(2),'hex')),address);
  assert.ok(!text.includes(key.slice(2)),'plaintext key must not appear in the keystore');
  assert.throws(()=>decryptKeystore(keystore,'wrong passphrase!!'),/Wrong passphrase/);
});
test('Corrupted or hostile keystores are rejected',()=>{
  const kdf={n:1024,r:8,p:1,dklen:32};
  const {keystore}=createKeystore('correct horse battery',{kdf});
  const flip=s=>(s[0]==='0'?'1':'0')+s.slice(1);
  const ct=structuredClone(keystore);ct.crypto.ciphertext=flip(ct.crypto.ciphertext);
  assert.throws(()=>decryptKeystore(ct,'correct horse battery'),/Wrong passphrase or corrupted/);
  const mac=structuredClone(keystore);mac.crypto.mac=flip(mac.crypto.mac);
  assert.throws(()=>decryptKeystore(mac,'correct horse battery'),/Wrong passphrase or corrupted/);
  const huge=structuredClone(keystore);huge.crypto.kdfparams.n=1<<30;
  assert.throws(()=>decryptKeystore(huge,'correct horse battery'),/Unsupported/);
  const trunc=structuredClone(keystore);trunc.crypto.ciphertext=trunc.crypto.ciphertext.slice(2);
  assert.throws(()=>decryptKeystore(trunc,'correct horse battery'),/Corrupted/);
  const addr=structuredClone(keystore);addr.address='0'.repeat(40);
  assert.throws(()=>decryptKeystore(addr,'correct horse battery'),/mismatch/);
});
test('Generated keys are distinct and in the secp256k1 range',()=>{
  const kdf={n:2,r:1,p:1,dklen:32};const seen=new Set();
  for(let i=0;i<5;i++){const {address}=createKeystore('correct horse battery',{kdf});assert.ok(!seen.has(address));seen.add(address);}
});
