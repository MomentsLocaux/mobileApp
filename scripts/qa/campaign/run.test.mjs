import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('./run.mjs',import.meta.url));
const lot = 'QA-V1-20261223-142001';
const env = { HOME:mkdtempSync(join(tmpdir(),'qa-fixture-')), PATH:'/usr/bin:/bin' };
const folder = join(env.HOME,'QA-MomentsLocaux',lot);
const run = (mode,...args) => execFileSync(process.execPath,[cli,mode,...args],{env,stdio:'pipe',encoding:'utf8'});

test('scoped seed, simulator preview and confirmed cleanup',async () => {
  assert.throws(()=>run('seed','../../prod'));
  assert.throws(()=>run('seed',lot,'--prod'));
  run('seed',lot);
  assert.throws(()=>run('seed',lot));
  run('verify',lot);
  const server = spawn(process.execPath,[cli,'serve',lot],{env,stdio:'pipe'});
  try {
    let output='';
    for await (const chunk of server.stdout) {
      output+=chunk;
      if(output.includes('http://')) break;
    }
    assert.match(output,/127\.0\.0\.1/);
    const data=await (await fetch('http://127.0.0.1:8789/agenda')).json();
    assert.equal(data.lot,lot);
    assert.equal(data.events.length,4);
    assert.equal(data.users,undefined);
    assert.equal((await fetch('http://127.0.0.1:8789/users')).status,404);
  } finally {server.kill();}
  writeFileSync(join(folder,'evidence.txt'),'keep');
  const preview=run('cleanup',lot);
  assert.match(preview,/Simulation/);
  const token=preview.match(/Empreinte ([a-f0-9]{64})/)[1];
  assert.throws(()=>run('cleanup',lot,'--confirm','wrong'));
  run('verify',lot);
  run('cleanup',lot,'--confirm',token);
  assert.equal(existsSync(join(folder,'fixtures')),false);
  assert.equal(readFileSync(join(folder,'evidence.txt'),'utf8'),'keep');
  assert.match(run('cleanup',lot),/0 fichier/);
});

test('unexpected file and modified data prevent removal',()=>{
  const id='QA-V1-20261223-142002';
  run('seed',id);
  const path=join(env.HOME,'QA-MomentsLocaux',id,'fixtures');
  const token=run('cleanup',id).match(/Empreinte ([a-f0-9]{64})/)[1];
  writeFileSync(join(path,'data.json'),'{}');
  assert.throws(()=>run('verify',id));
  writeFileSync(join(path,'unknown'),'keep');
  assert.throws(()=>run('cleanup',id,'--confirm',token));
  assert.equal(existsSync(join(path,'photo1.jpg')),true);
});
