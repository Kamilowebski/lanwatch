const {randomUUID}=require("node:crypto");
function fail(status,message){throw Object.assign(new Error(message),{status});}
const MAX_IMAGE_BYTES=750*1024,MAX_CHECKLIST_IMAGES=20,MAX_TOTAL_IMAGE_BYTES=10*1024*1024;
function validateChecklist(input){
 if(!input||typeof input!=="object"||Array.isArray(input))fail(400,"Nieprawidłowe dane checklisty.");
 if(typeof input.title!=="string"||!input.title.trim()||input.title.trim().length>120)fail(400,"Podaj tytuł checklisty (maksymalnie 120 znaków).");
 const description=input.description===undefined?"":input.description,category=input.category===undefined?"Ogólne":input.category;
 if(typeof description!=="string"||description.length>3000)fail(400,"Opis może mieć maksymalnie 3000 znaków.");
 if(typeof category!=="string"||category.trim().length>60)fail(400,"Kategoria może mieć maksymalnie 60 znaków.");
 if(!Array.isArray(input.steps)||input.steps.length>100)fail(400,"Checklista może zawierać maksymalnie 100 kroków.");
 const seen=new Set();let imageCount=0,totalImageBytes=0;
 const steps=input.steps.map(step=>{
  if(!step||typeof step!=="object"||Array.isArray(step)||typeof step.text!=="string"||!step.text.trim()||step.text.trim().length>1000)fail(400,"Każdy krok musi mieć treść (maksymalnie 1000 znaków).");
  const id=typeof step.id==="string"&&/^[a-f0-9-]{1,50}$/i.test(step.id)?step.id:randomUUID();
  if(seen.has(id))fail(400,"Kroki muszą mieć unikalne identyfikatory.");seen.add(id);
  const code=step.code===undefined?"":step.code,warning=step.warning===undefined?"":step.warning;
  if(typeof code!=="string"||code.length>12000||typeof warning!=="string"||warning.length>2000)fail(400,"Nieprawidłowy kod lub ostrzeżenie w kroku.");
  const estimatedMinutes=step.estimatedMinutes===undefined?0:Number(step.estimatedMinutes);
  if(!Number.isInteger(estimatedMinutes)||estimatedMinutes<0||estimatedMinutes>1440)fail(400,"Czas kroku musi wynosić od 0 do 1440 minut.");
  const rawImages=Array.isArray(step.images)?step.images:(step.image?[step.image]:[]);
  if(rawImages.length>MAX_CHECKLIST_IMAGES)fail(400,"Maksymalnie 20 zdjęć na checklistę.");
  const images=rawImages.map(image=>{
   if(typeof image!=="string")fail(400,"Nieprawidłowe zdjęcie kroku.");
   const match=image.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
   if(!match)fail(400,"Zdjęcie musi być w formacie JPG, PNG lub WebP.");
   const bytes=Buffer.from(match[2],"base64");
   if(bytes.length>MAX_IMAGE_BYTES||bytes.length===0||bytes.toString("base64")!==match[2])fail(400,"Zdjęcie jest za duże lub uszkodzone (maks. 750 KB).");
   imageCount++;totalImageBytes+=bytes.length;
   if(imageCount>MAX_CHECKLIST_IMAGES)fail(400,"Maksymalnie 20 zdjęć na checklistę.");
   if(totalImageBytes>MAX_TOTAL_IMAGE_BYTES)fail(400,"Łączny rozmiar zdjęć przekracza 10 MB.");
   return image;
  });
  return{id,text:step.text.trim(),code:code.trim(),warning:warning.trim(),estimatedMinutes,images,...(step.image?{image:images[0]}:{}),checked:Boolean(step.checked)};
 });
 return{title:input.title.trim(),description:description.trim(),category:category.trim()||"Ogólne",favorite:Boolean(input.favorite),archived:Boolean(input.archived),steps};
}
function createChecklistStore(db){
 db.exec("CREATE TABLE IF NOT EXISTS checklists(id TEXT PRIMARY KEY,title TEXT NOT NULL,description TEXT NOT NULL DEFAULT '',steps TEXT NOT NULL,created_at TEXT NOT NULL,updated_at TEXT NOT NULL); CREATE INDEX IF NOT EXISTS checklists_updated ON checklists(updated_at DESC);");
 const columns=db.prepare("PRAGMA table_info(checklists)").all().map(x=>x.name);
 for(const [name,sql] of [["category","ALTER TABLE checklists ADD COLUMN category TEXT NOT NULL DEFAULT 'Ogólne'"],["favorite","ALTER TABLE checklists ADD COLUMN favorite INTEGER NOT NULL DEFAULT 0"],["archived","ALTER TABLE checklists ADD COLUMN archived INTEGER NOT NULL DEFAULT 0"],["version","ALTER TABLE checklists ADD COLUMN version INTEGER NOT NULL DEFAULT 1"]])if(!columns.includes(name))db.exec(sql);
 db.exec("CREATE TABLE IF NOT EXISTS checklist_versions(id INTEGER PRIMARY KEY AUTOINCREMENT,checklist_id TEXT NOT NULL,version INTEGER NOT NULL,snapshot TEXT NOT NULL,created_at TEXT NOT NULL,UNIQUE(checklist_id,version)); CREATE INDEX IF NOT EXISTS checklist_versions_lookup ON checklist_versions(checklist_id,version DESC); CREATE TABLE IF NOT EXISTS checklist_runs(id TEXT PRIMARY KEY,checklist_id TEXT NOT NULL,title TEXT NOT NULL,description TEXT NOT NULL DEFAULT '',category TEXT NOT NULL DEFAULT 'Ogólne',steps TEXT NOT NULL,device_id INTEGER,machine_name TEXT NOT NULL DEFAULT '',machine_ip TEXT NOT NULL DEFAULT '',notes TEXT NOT NULL DEFAULT '',status TEXT NOT NULL CHECK(status IN ('active','paused','completed','cancelled')),started_at TEXT NOT NULL,updated_at TEXT NOT NULL,completed_at TEXT); CREATE INDEX IF NOT EXISTS checklist_runs_status ON checklist_runs(status,updated_at DESC); CREATE INDEX IF NOT EXISTS checklist_runs_device ON checklist_runs(device_id,updated_at DESC);");
 const map=r=>({id:r.id,title:r.title,description:r.description,category:r.category||"Ogólne",favorite:Boolean(r.favorite),archived:Boolean(r.archived),version:r.version||1,steps:JSON.parse(r.steps),createdAt:r.created_at,updatedAt:r.updated_at});
 const runMap=r=>({id:r.id,checklistId:r.checklist_id,title:r.title,description:r.description,category:r.category,steps:JSON.parse(r.steps),deviceId:r.device_id,machineName:r.machine_name,machineIp:r.machine_ip,notes:r.notes,status:r.status,startedAt:r.started_at,updatedAt:r.updated_at,completedAt:r.completed_at});
 const get=db.prepare("SELECT * FROM checklists WHERE id=?"),getRunStmt=db.prepare("SELECT * FROM checklist_runs WHERE id=?");
 const runInTransaction=fn=>{db.exec("BEGIN IMMEDIATE");try{fn();db.exec("COMMIT")}catch(error){db.exec("ROLLBACK");throw error}};
 function saveVersion(row){db.prepare("INSERT OR IGNORE INTO checklist_versions(checklist_id,version,snapshot,created_at) VALUES(?,?,?,?)").run(row.id,row.version,JSON.stringify(map(row)),row.updated_at);}
 function list(){return db.prepare("SELECT * FROM checklists ORDER BY archived,favorite DESC,updated_at DESC,title COLLATE NOCASE").all().map(map);}
 function create(input){const v=validateChecklist(input),id=randomUUID(),now=new Date().toISOString();db.prepare("INSERT INTO checklists(id,title,description,steps,created_at,updated_at,category,favorite,archived,version) VALUES(?,?,?,?,?,?,?,?,?,1)").run(id,v.title,v.description,JSON.stringify(v.steps),now,now,v.category,v.favorite?1:0,v.archived?1:0);return map(get.get(id));}
 function update(id,input){const old=get.get(id);if(!old)fail(404,"Checklista już nie istnieje.");const v=validateChecklist(input),now=new Date().toISOString(),version=(old.version||1)+1;runInTransaction(()=>{saveVersion(old);db.prepare("UPDATE checklists SET title=?,description=?,steps=?,updated_at=?,category=?,favorite=?,archived=?,version=? WHERE id=?").run(v.title,v.description,JSON.stringify(v.steps),now,v.category,v.favorite?1:0,v.archived?1:0,version,id);});return map(get.get(id));}
 function duplicate(id){const row=get.get(id);if(!row)fail(404,"Checklista już nie istnieje.");const x=map(row);return create({...x,title:x.title+" — kopia",favorite:false,archived:false,steps:x.steps.map(s=>({...s,checked:false}))});}
 function deleteChecklist(id){if(!db.prepare("DELETE FROM checklists WHERE id=?").run(id).changes)fail(404,"Checklista już nie istnieje.");}
 function getDevices(){return db.prepare("SELECT id,host_name AS hostName,ip FROM devices ORDER BY host_name COLLATE NOCASE").all();}
 function startRun(checklistId,input={}){const row=get.get(checklistId);if(!row)fail(404,"Checklista już nie istnieje.");if(row.archived)fail(409,"Zarchiwizowanej checklisty nie można uruchomić.");if(!input||typeof input!=="object"||Array.isArray(input))fail(400,"Nieprawidłowe dane wykonania.");const deviceId=input.deviceId===undefined||input.deviceId===null||input.deviceId===""?null:Number(input.deviceId);if(deviceId!==null&&(!Number.isSafeInteger(deviceId)||deviceId<1))fail(400,"Nieprawidłowa maszyna.");const device=deviceId===null?null:db.prepare("SELECT id,host_name,ip FROM devices WHERE id=?").get(deviceId);if(deviceId!==null&&!device)fail(404,"Wybrana maszyna nie istnieje.");const notes=input.notes===undefined?"":input.notes;if(typeof notes!=="string"||notes.length>3000)fail(400,"Notatka może mieć maksymalnie 3000 znaków.");const source=map(row),steps=source.steps.map(s=>({...s,checked:false})),id=randomUUID(),now=new Date().toISOString();db.prepare("INSERT INTO checklist_runs(id,checklist_id,title,description,category,steps,device_id,machine_name,machine_ip,notes,status,started_at,updated_at,completed_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,NULL)").run(id,row.id,source.title,source.description,source.category,JSON.stringify(steps),device?.id??null,device?.host_name??"",device?.ip??"",notes.trim(),"active",now,now);return runMap(getRunStmt.get(id));}
 function listRuns(filter="all"){const where=filter==="active"?"WHERE status IN ('active','paused')":filter==="history"?"WHERE status IN ('completed','cancelled')":"";return db.prepare("SELECT * FROM checklist_runs "+where+" ORDER BY CASE status WHEN 'active' THEN 0 WHEN 'paused' THEN 1 ELSE 2 END,updated_at DESC").all().map(runMap);}
 function getRun(id){const row=getRunStmt.get(id);if(!row)fail(404,"Nie znaleziono wykonania checklisty.");return runMap(row);}
 function updateRun(id,input){const row=getRunStmt.get(id);if(!row)fail(404,"Nie znaleziono wykonania checklisty.");if(!input||typeof input!=="object"||Array.isArray(input))fail(400,"Nieprawidłowe dane wykonania.");if(["completed","cancelled"].includes(row.status))fail(409,"Zakończone wykonanie jest tylko do odczytu.");let steps=JSON.parse(row.steps);if(input.steps!==undefined){if(!Array.isArray(input.steps)||input.steps.length!==steps.length)fail(400,"Nieprawidłowa lista kroków wykonania.");const ids=new Set(steps.map(s=>s.id));if(input.steps.some(s=>!s||!ids.has(s.id)||typeof s.checked!=="boolean"))fail(400,"Nieprawidłowy stan kroku.");steps=steps.map(s=>({...s,checked:input.steps.find(n=>n.id===s.id).checked}));}const notes=input.notes===undefined?row.notes:input.notes;if(typeof notes!=="string"||notes.length>3000)fail(400,"Notatka może mieć maksymalnie 3000 znaków.");const status=input.status===undefined?row.status:input.status;if(!["active","paused","completed","cancelled"].includes(status))fail(400,"Nieprawidłowy status wykonania.");if(status==="completed"&&steps.some(s=>!s.checked))fail(409,"Zaznacz wszystkie kroki przed zakończeniem.");const now=new Date().toISOString(),completedAt=status==="completed"?now:row.completed_at;db.prepare("UPDATE checklist_runs SET steps=?,notes=?,status=?,updated_at=?,completed_at=? WHERE id=?").run(JSON.stringify(steps),notes.trim(),status,now,completedAt,id);return runMap(getRunStmt.get(id));}
 function versions(id){if(!get.get(id))fail(404,"Checklista już nie istnieje.");return db.prepare("SELECT version,snapshot,created_at AS createdAt FROM checklist_versions WHERE checklist_id=? ORDER BY version DESC").all(id).map(v=>({...JSON.parse(v.snapshot),createdAt:v.createdAt}));}
 for(const row of db.prepare("SELECT * FROM checklists").all()){const oldSteps=JSON.parse(row.steps);if(oldSteps.some(s=>s.checked)){const id=randomUUID(),now=row.updated_at||new Date().toISOString();db.prepare("INSERT INTO checklist_runs(id,checklist_id,title,description,category,steps,device_id,machine_name,machine_ip,notes,status,started_at,updated_at,completed_at) VALUES(?,?,?,?,?,?,NULL,'','','Migracja wcześniejszego postępu','active',?,?,NULL)").run(id,row.id,row.title,row.description,row.category||"Ogólne",JSON.stringify(oldSteps),row.created_at||now,now);db.prepare("UPDATE checklists SET steps=? WHERE id=?").run(JSON.stringify(oldSteps.map(s=>({...s,checked:false}))),row.id);}}
 return{list,create,update,duplicate,delete:deleteChecklist,getDevices,startRun,listRuns,getRun,updateRun,versions};
}
module.exports={createChecklistStore,validateChecklist};
