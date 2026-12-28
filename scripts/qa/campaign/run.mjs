import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, lstatSync, existsSync, readdirSync, unlinkSync, rmdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

const [mode, lot, ...args] = process.argv.slice(2);
assert(['seed','verify','cleanup','serve'].includes(mode), 'Commande inconnue');
assert(/^QA-V1-\d{8}-\d{6}$/.test(lot ?? ''), 'Lot attendu QA-V1-AAAAMMJJ-HHMMSS');
assert(!args.length || (mode === 'cleanup' && args.length === 2 && args[0] === '--confirm'), 'Arguments refusés');
const root = join(homedir(), 'QA-MomentsLocaux');
const folder = join(root, lot);
const dir = join(folder, 'fixtures');
const manifest = join(folder, 'manifest.json');
const digest = data => createHash('sha256').update(data).digest('hex');
const write = (file, data) => writeFileSync(file, data, { mode: 0o600, flag: 'wx' });
const json = data => JSON.stringify(data, null, 2) + '\n';
const read = file => {
  const stat = lstatSync(file);
  assert(stat.isFile() && stat.nlink === 1, 'Fichier non ordinaire ou partagé');
  return readFileSync(file);
};
function checkDir(path) {
  const stat = lstatSync(path);
  assert(stat.isDirectory() && stat.uid === process.getuid() && !(stat.mode & 0o077), 'Dossier non privé ou lien refusé');
}
function build(now, ids) {
  const hour = n => new Date(Date.parse(now) + n * 3600000).toISOString();
  const users = ['A','B','C','D'].map((alias,i) => ({
    lot, alias, id: ids[i], display_name: 'QA ' + alias, frequency: ['daily','weekly','off','off'][i],
    push: false, marketing: false, travel: false, proximity: false,
  }));
  const events = [['Atelier découverte',6,8],['Festival sur trois jours',30,80],
    ['Concert souvenir',-26,-24],['Marché annulé',12,16]].map(([title,start,end],i) => ({
    lot, alias:'E'+(i+1), id:ids[i+4], creator_id:users[1].id, title:'QA · '+title,
    status:'published', visibility:'public', cancelled_at:i===3 ? now : null,
    starts_at:hour(start), ends_at:hour(end), is_free:i!==1, city:'Lyon', latitude:45.764+i/1000,
    longitude:4.835, category:'arts-culture', cover_url:null,
  }));
  return {
    lot, now, expiresAt:hour(240), target:'offline', users, events,
    follows:[['A','B'],['B','A']], favorites:[['A','E1'],['A','E3']], lived:[['A','E3']],
    thread:{members:['A','B'],messages:Array.from({length:81},(_,i)=>({from:i%2?'A':'B',text:'Message QA '+(i+1)}))},
    comments:[['A','E3','Belle soirée'],['B','E3','Merci']],
    album:{event:'E3',members:['A','B'],photos:['photo1.jpg','photo2.heic']},
    poster:{event:'E1',file:'affiche.jpg',review:'pending'},
    reports:['event','comment','profile'].map(type=>({type,state:'local'})),
    suggestion:{author:'A',state:'draft'}, correction:{author:'A',event:'E2',state:'pending'},
    export:{owner:'A',state:'simulated'}, outbound:[], analytics:[],
  };
}
const names = ['affiche.jpg','data.json','photo1.jpg','photo2.heic'];
function seed() {
  if (!existsSync(root)) mkdirSync(root,{mode:0o700});
  checkDir(root);
  mkdirSync(folder,{mode:0o700});
  mkdirSync(dir,{mode:0o700});
  const now = new Date().toISOString();
  const ids = Array.from({length:8},()=>randomUUID());
  write(join(dir,'data.json'),json(build(now,ids)));
  for (const [file,source] of [['photo1.jpg','territory-gauge-landscape'],['photo2.heic','territory-gauge-landscape-v2'],['affiche.jpg','daily-gem-gift-v2']]) {
    const input = join('assets/images/home',source+'.png');
    const format = file.endsWith('jpg') ? 'jpeg' : 'heic';
    execFileSync('/usr/bin/sips',['-s','format',format,'-Z','960',input,'--out',join(dir,file)],{stdio:'pipe'});
  }
  const hashes = Object.fromEntries(names.map(name=>[name,digest(read(join(dir,name)))]));
  write(manifest,json({lot,now,ids,hashes}));
}
function verify() {
  [root,folder,dir].forEach(checkDir);
  const bytes = read(manifest);
  const m = JSON.parse(bytes);
  assert.equal(m.lot,lot);
  assert.equal(m.ids.length,8);
  assert.equal(new Set(m.ids).size,8);
  assert(m.ids.every(id=>/^[a-f0-9-]{36}$/.test(id)));
  assert.deepEqual(readdirSync(dir).sort(),names);
  assert.deepEqual(Object.keys(m.hashes).sort(),names);
  for (const name of names) {
    const data = read(join(dir,name));
    assert.equal(digest(data),m.hashes[name], 'Fichier modifié '+name);
    if (name.endsWith('.jpg')) assert.equal(data.readUInt16BE(),0xffd8);
    if (name.endsWith('.heic')) assert.equal(data.toString('ascii',4,8),'ftyp');
  }
  const data = JSON.parse(read(join(dir,'data.json')));
  assert.deepEqual(data,build(m.now,m.ids));
  if (mode!=='cleanup') assert(Date.parse(data.expiresAt)>Date.now(), 'Lot expiré');
  return {data,token:digest(bytes)};
}
if (mode==='seed') seed();
if (mode==='cleanup' && !existsSync(dir) && !args.length) {
  checkDir(root); checkDir(folder);
  assert.equal(JSON.parse(read(manifest)).lot,lot);
  console.log('0 fichier local candidat');
} else {
  const {data,token}=verify();
  console.log(lot,'• 4 profils fictifs, 4 événements, 3 médias • hors ligne',dir);
  if (mode==='serve') {
    const server = createServer((req,res)=>{
      if (req.method!=='GET'||req.url!=='/agenda'||Date.now()>=Date.parse(data.expiresAt)) {
        res.writeHead(404).end(); return;
      }
      res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});
      res.end(json({lot,now:data.now,events:data.events,livedIds:[data.events[2].id]}));
    });
    server.listen(8789,'127.0.0.1',()=>console.log('Agenda QA • http://127.0.0.1:8789/agenda'));
  }
  if (mode==='cleanup') {
    console.log('Périmètre local',names,'Empreinte',token);
    if (args.length) {
      assert.equal(args[1],token,'Empreinte incorrecte');
      verify();
      for (const name of names) unlinkSync(join(dir,name));
      rmdirSync(dir);
      console.log('Fixtures retirées. Manifeste et preuves conservés.');
    } else console.log('Simulation uniquement');
  }
}
