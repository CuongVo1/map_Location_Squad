export default {async fetch(req,env){
 const url=new URL(req.url);
 if(url.pathname!='/ws'||req.headers.get('Upgrade')?.toLowerCase()!=='websocket') return new Response('Squad online',{status:200});
 return env.SQUAD.get(env.SQUAD.idFromName('private-squad')).fetch(req);
}};
export class Squad {
 constructor(ctx,env){this.ctx=ctx;this.env=env;}
 async fetch(req){
  const pair=new WebSocketPair();const [client,server]=Object.values(pair);
  if(this.ctx.getWebSockets().length>=20)return new Response('Busy',{status:429});
  this.ctx.acceptWebSocket(server);server.serializeAttachment({created:Date.now()});
  return new Response(null,{status:101,webSocket:client});
 }
 send(ws,data){try{ws.send(JSON.stringify(data));}catch{}}
 async webSocketMessage(ws,raw){
  if(typeof raw!=='string'||raw.length>2048){ws.close(1008,'Invalid');return;}
  let m;try{m=JSON.parse(raw);}catch{return;}
  if(!m||typeof m!=='object')return;
  let a=ws.deserializeAttachment();
  if(!a.id){
   let tokens;try{tokens=JSON.parse(this.env.MEMBER_TOKENS);}catch{ws.close(1008,'Not configured');return;}
   const id=Object.keys(tokens).find(k=>typeof m.token==='string'&&tokens[k]===m.token);
   if(m.type!=='join'||!id||typeof m.name!=='string'||typeof m.server!=='string'||!m.name.trim()||!m.server.trim()){ws.close(1008,'Invalid membership');return;}
   for(const other of this.ctx.getWebSockets())if(other!==ws&&other.deserializeAttachment()?.id===id)other.close(4001,'Replaced');
   a={id,name:m.name.trim().slice(0,24),server:m.server.trim().toLowerCase().slice(0,64),last:0};ws.serializeAttachment(a);
   this.send(ws,{type:'joined',id});return;
  }
  if(m.type==='ping'){this.send(ws,{type:'pong'});return;}
  if(m.type!=='pos'||Date.now()-a.last<80)return;
  if(!['x','y','z','yaw'].every(k=>typeof m[k]==='number'&&Number.isFinite(m[k])&&Math.abs(m[k])<1e8))return;
  a.last=Date.now();ws.serializeAttachment(a);
  const msg={type:'pos',id:a.id,name:a.name,x:m.x,y:m.y,z:m.z,yaw:m.yaw};
  for(const other of this.ctx.getWebSockets())if(other!==ws&&other.deserializeAttachment()?.server===a.server)this.send(other,msg);
 }
 webSocketClose(ws){const a=ws.deserializeAttachment();if(!a?.id)return;for(const other of this.ctx.getWebSockets())if(other!==ws&&other.deserializeAttachment()?.server===a.server)this.send(other,{type:'leave',id:a.id});}
 webSocketError(ws){try{ws.close(1011,'Error');}catch{}}
}
