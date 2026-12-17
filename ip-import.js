const {isValidIPv4}=require('./public/ipv4');
const normalize=s=>s.trim().toLowerCase();
function distance(a,b){let p=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const n=[i];for(let j=1;j<=b.length;j++)n[j]=Math.min(n[j-1]+1,p[j]+1,p[j-1]+Number(a[i-1]!==b[j-1]));p=n;}return p[b.length];}
function planIpImport(rows,devices){
 if(!Array.isArray(rows)||rows.length>500||rows.some(r=>!r||typeof r.hostName!=='string'||typeof r.ip!=='string'||r.hostName.length>255||r.ip.length>255))throw Object.assign(new Error('Nieprawidłowe dane importu (limit 500 wierszy).'),{status:400});
 const hosts=new Map(devices.map(d=>[normalize(d.hostName),d])), counts=new Map(), ips=new Map();
 for(const r of rows){const key=normalize(r.hostName),ip=r.ip.trim();if(key)counts.set(key,(counts.get(key)||0)+1);if(isValidIPv4(ip))ips.set(ip,(ips.get(ip)||0)+1);}
 return rows.map((r,i)=>{
  const hostName=r.hostName.trim(),ip=r.ip.trim(),key=normalize(hostName),d=hosts.get(key),base={row:i+1,hostName,ip,oldIp:d?.ip||'',id:d?.id};
  const suggestions=()=>devices.map(x=>({name:x.hostName,score:distance(key,normalize(x.hostName))})).filter(x=>x.score<=Math.min(3,Math.max(1,Math.floor(key.length/4)))).sort((a,b)=>a.score-b.score||a.name.localeCompare(b.name)).slice(0,3).map(x=>x.name);
  if(!key)return {...base,status:'empty'};
  if(counts.get(key)>1)return {...base,status:'duplicate'};
  if(!ip)return {...base,status:d?'empty':'unknown',...(!d?{suggestions:suggestions()}: {})};
  if(!isValidIPv4(ip))return {...base,status:'invalid',...(!d?{suggestions:suggestions()}: {})};
  if(ips.get(ip)>1||devices.some(x=>x.id!==d?.id&&x.ip===ip))return {...base,status:'conflict',...(!d?{suggestions:suggestions()}: {})};
  if(!d)return {...base,status:'new',suggestions:suggestions()};
  if(d.ip===ip)return {...base,status:'unchanged'};
  return {...base,status:d.ip?'update':'add'};
 });
}
module.exports={planIpImport};
