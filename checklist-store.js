const {randomUUID}=require("node:crypto");
function fail(status,message){throw Object.assign(new Error(message),{status});}
const MAX_IMAGE_BYTES=750*1024,MAX_CHECKLIST_IMAGES=8,MAX_TOTAL_IMAGE_BYTES=5*1024*1024;
function validateChecklist(input){
 if(!input||typeof input!=="object"||Array.isArray(input))fail(400,"Nieprawidłowe dane checklisty.");
 if(typeof input.title!=="string"||!input.title.trim()||input.title.trim().length>120)fail(400,"Podaj tytuł checklisty (maksymalnie 120 znaków).");
 const description=input.description===undefined?"":input.description;
 if(typeof description!=="string"||description.length>1000)fail(400,"Opis może mieć maksymalnie 1000 znaków.");
 if(!Array.isArray(input.steps)||input.steps.length>100)fail(400,"Checklista może zawierać maksymalnie 100 kroków.");
 const seen=new Set();let imageCount=0,totalImageBytes=0;
 const steps=input.steps.map(step=>{
  if(!step||typeof step!=="object"||Array.isArray(step)||typeof step.text!=="string"||!step.text.trim()||step.text.trim().length>300)fail(400,"Każdy krok musi mieć treść (maksymalnie 300 znaków).");
  const id=typeof step.id==="string"&&/^[a-f0-9-]{1,50}$/i.test(step.id)?step.id:randomUUID();
  if(seen.has(id))fail(400,"Kroki muszą mieć unikalne identyfikatory.");seen.add(id);
  if(step.checked!==undefined&&typeof step.checked!=="boolean")fail(400,"Nieprawidłowy stan kroku.");
  let image;
  if(step.image!==undefined&&step.image!==null&&step.image!==""){
   if(typeof step.image!=="string")fail(400,"Nieprawidłowe zdjęcie kroku.");
   const match=step.image.match(/^data:image\\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
   if(!match)fail(400,"Zdjęcie musi być w formacie JPG, PNG lub WebP.");
   const bytes=Buffer.from(match[2],"base64");
   if(bytes.length>MAX_IMAGE_BYTES||bytes.length===0||bytes.toString("base64")!==match[2])fail(400,"Zdjęcie jest za duże lub uszkodzone (maks. 750 KB).");
   if(++imageCount>MAX_CHECKLIST_IMAGES)fail(400,"Jedna checklista może zawierać maksymalnie 8 zdjęć.");
   totalImageBytes+=bytes.length;if(totalImageBytes>MAX_TOTAL_IMAGE_BYTES)fail(400,"Łączny rozmiar zdjęć przekracza 5 MB.");
   image=step.image;
  }
  return{id,text:step.text.trim(),checked:Boolean(step.checked),...(image?{image}:{})};
 });
 return{title:input.title.trim(),description:description.trim(),steps};
}
function createChecklistStore(db){
 db.exec("CREATE TABLE IF NOT EXISTS checklists(id TEXT PRIMARY KEY,title TEXT NOT NULL,description TEXT NOT NULL DEFAULT '',steps TEXT NOT NULL,created_at TEXT NOT NULL,updated_at TEXT NOT NULL); CREATE INDEX IF NOT EXISTS checklists_updated ON checklists(updated_at DESC);");
 const map=r=>({id:r.id,title:r.title,description:r.description,steps:JSON.parse(r.steps),createdAt:r.created_at,updatedAt:r.updated_at}),get=db.prepare("SELECT * FROM checklists WHERE id=?");
 return{
  list:()=>db.prepare("SELECT * FROM checklists ORDER BY updated_at DESC,title COLLATE NOCASE").all().map(map),
  create(input){const v=validateChecklist(input),id=randomUUID(),now=new Date().toISOString();db.prepare("INSERT INTO checklists VALUES(?,?,?,?,?,?)").run(id,v.title,v.description,JSON.stringify(v.steps),now,now);return map(get.get(id));},
  update(id,input){if(!get.get(id))fail(404,"Checklista już nie istnieje.");const v=validateChecklist(input),now=new Date().toISOString();db.prepare("UPDATE checklists SET title=?,description=?,steps=?,updated_at=? WHERE id=?").run(v.title,v.description,JSON.stringify(v.steps),now,id);return map(get.get(id));},
  delete(id){if(!db.prepare("DELETE FROM checklists WHERE id=?").run(id).changes)fail(404,"Checklista już nie istnieje.");}
 };
}
module.exports={createChecklistStore,validateChecklist};
