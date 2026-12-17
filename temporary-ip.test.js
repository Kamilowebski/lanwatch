const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),vm=require('node:vm'),{execFileSync}=require('node:child_process');
function fixture(callback){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lanwatch-resolved-'));const env={...process.env,DB_PATH:path.join(dir,'test.sqlite')};const run=script=>execFileSync(process.execPath,['-e',script],{cwd:__dirname,env,encoding:'utf8'}).trim();try{callback(run);}finally{fs.rmSync(dir,{recursive:true,force:true});}}
const setup=`const assert=require('node:assert/strict'),d=require('./database');d.createLocation('Hala');const base={hostName:'T-DNS',ip:'',groupName:'',location:'Hala',categoryId:d.getCategories()[0].id,description:'',lineNumber:'',numerator:''};const a=d.createDevice(base);const save=(target,status,time)=>d.saveDeviceStatus(a.id,{target,status,checkedAt:time,replies:status==='online'?3:0,message:''});`;
test('temporary DNS IP persists independently, refreshes on offline responses, survives DNS failure and resets on edit',()=>fixture(run=>{
 run(setup+`save('192.168.1.20','online','2026-11-30T10:00:00Z');assert.equal(d.getDevice(a.id).ip,'');assert.equal(d.getDevice(a.id).temporaryIp,'192.168.1.20');save('192.168.1.21','offline','2026-11-30T10:01:00Z');save('T-DNS','unknown','2026-11-30T10:02:00Z');assert.equal(d.getDevice(a.id).temporaryIp,'192.168.1.21');assert.equal(d.getDevice(a.id).temporaryIpCheckedAt,'2026-11-30T10:01:00Z');assert.equal(d.getDevices()[0].temporaryIp,'192.168.1.21');`);
 const persisted=JSON.parse(run(`const d=require('./database');console.log(JSON.stringify(d.getDevices()[0]));`));assert.equal(persisted.temporaryIp,'192.168.1.21');assert.equal(persisted.ip,'');
 run(`const assert=require('node:assert/strict'),d=require('./database');const a=d.getDevices()[0];d.updateDevice(a.id,{...a,hostName:'T-NEW'});assert.equal(d.getDevice(a.id).temporaryIp,'');d.saveDeviceStatus(a.id,{target:'192.168.1.22',status:'offline',checkedAt:new Date().toISOString(),replies:0,message:''});d.updateDevice(a.id,{...d.getDevice(a.id),ip:'192.168.1.99'});assert.equal(d.getDevice(a.id).temporaryIp,'');`);
}));
test('public targets and explicit inventory IP never become temporary DNS addresses',()=>fixture(run=>{
 run(setup+`save('8.8.8.8','unknown',new Date().toISOString());assert.equal(d.getDevice(a.id).temporaryIp,'');d.updateDevice(a.id,{...a,ip:'192.168.1.40'});save('192.168.1.40','online',new Date().toISOString());assert.equal(d.getDevice(a.id).temporaryIp,'');`);
}));
test('migration can recover the last private DNS target from an older status schema',()=>fixture(run=>{
 run(setup+`save('192.168.1.33','offline',new Date().toISOString());const {DatabaseSync}=require('node:sqlite');const raw=new DatabaseSync(process.env.DB_PATH);raw.exec('ALTER TABLE device_status DROP COLUMN resolved_ip;ALTER TABLE device_status DROP COLUMN resolved_at;');raw.close();`);
 assert.equal(run(`const d=require('./database');console.log(d.getDevices()[0].temporaryIp);`),'192.168.1.33');
}));
test('subsequent hostname probes never use the discovered temporary IP as their target',async()=>{
 const source=fs.readFileSync(require.resolve('./server.js'),'utf8'),calls=[];
 const device={id:1,hostName:'T-DNS',ip:'',temporaryIp:'192.168.1.10'};
 const context={diagnostics:{log(){}},getDevice:()=>device,saveDeviceStatus:()=>{device.temporaryIp='192.168.1.11';},pingLocalTarget:async target=>{calls.push(target);return {status:'online',target:'192.168.1.11'};}};
 vm.createContext(context);vm.runInContext(source.slice(source.indexOf('const activePings'),source.indexOf('\nclass HttpError')),context);
 await context.checkDevice(device,true);await context.checkDevice(device,true);assert.deepEqual(calls,['T-DNS','T-DNS']);
});
test('system ping resolves the hostname anew and uses the newly resolved private address',async()=>{
 const {EventEmitter}=require('node:events'),dnsCalls=[],addresses=[];const nativeRequire=require;
 const context={module:{exports:{}},process:{platform:'win32'},setTimeout,clearTimeout,require:name=>name==='node:dns'?{promises:{lookup:async host=>{dnsCalls.push(host);return [{address:`192.168.1.${20+dnsCalls.length}`}];}}}:name==='node:child_process'?{spawn:(_command,args)=>{addresses.push(args.at(-1));const child=new EventEmitter();child.stdout=new EventEmitter();child.stderr=new EventEmitter();child.kill=()=>{};setImmediate(()=>{child.stdout.emit('data','Reply: time=1ms TTL=64');child.emit('close',0);});return child;}}:nativeRequire(name)};
 vm.createContext(context);vm.runInContext(fs.readFileSync(require.resolve('./ping.js'),'utf8'),context);await context.module.exports.pingLocalTarget('T-DNS');await context.module.exports.pingLocalTarget('T-DNS');assert.deepEqual(dnsCalls,['T-DNS','T-DNS']);assert.deepEqual(addresses,['192.168.1.21','192.168.1.22']);
});
test('restoring older trash data recovers a private target without promoting it to permanent IP',()=>fixture(run=>{
 run(setup+`save('192.168.1.44','offline',new Date().toISOString());const archived=d.trashDevice(a.id);const {DatabaseSync}=require('node:sqlite');const raw=new DatabaseSync(process.env.DB_PATH);const payload=JSON.parse(raw.prepare('SELECT payload FROM device_trash WHERE id=?').get(archived.id).payload);delete payload.rows.device_status[0].resolved_ip;delete payload.rows.device_status[0].resolved_at;raw.prepare('UPDATE device_trash SET payload=? WHERE id=?').run(JSON.stringify(payload),archived.id);raw.close();const restored=d.restoreDevice(archived.id);assert.equal(restored.temporaryIp,'192.168.1.44');assert.equal(restored.ip,'');`);
}));
test('in-flight results cannot populate the temporary address of a replacement device with a reused id',async()=>{
 const source=fs.readFileSync(require.resolve('./server.js'),'utf8'),releases=[],saved=[];
 const old={id:1,auditUid:'old-identity',hostName:'T-SAME',ip:''},replacement={...old,auditUid:'new-identity'};
 const context={diagnostics:{log(){}},getDevice:()=>replacement,saveDeviceStatus:(_id,result)=>saved.push(result.target),pingLocalTarget:()=>new Promise(resolve=>releases.push(resolve))};
 vm.createContext(context);vm.runInContext(source.slice(source.indexOf('const activePings'),source.indexOf('\nclass HttpError')),context);
 const first=context.checkDevice(old,true),second=context.checkDevice(replacement,true);assert.equal(releases.length,2);releases[0]({status:'online',target:'192.168.1.20'});releases[1]({status:'online',target:'192.168.1.21'});await Promise.all([first,second]);assert.deepEqual(saved,['192.168.1.21']);
});
