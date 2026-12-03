import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { MongoClient, ObjectId } from "mongodb";
const base = process.env.AUTH_TEST_URL || "http://127.0.0.1:3001";
const uri = process.env.AUTH_TEST_MONGODB_URI || "mongodb://127.0.0.1:27028/?replicaSet=studydesk-test";
const databaseName = process.env.AUTH_TEST_MONGODB_DB || "studydesk_auth_test_planner";
assert.ok(["127.0.0.1","localhost"].includes(new URL(base).hostname)); assert.match(uri,/^mongodb:\/\/(?:127\.0\.0\.1|localhost):\d+\//); assert.ok(databaseName.startsWith("studydesk_auth_test"));
const client = new MongoClient(uri,{serverSelectionTimeoutMS:5000}), run=randomUUID(), emails=[`planner-a-${run}@example.test`,`planner-b-${run}@example.test`]; let connected=false;
function browser(suffix){const cookies=new Map();return{async request(path,method="GET",body,extra={}){const response=await fetch(base+path,{method,redirect:"manual",headers:{Origin:base,"x-forwarded-for":`127.${parseInt(run.slice(0,2),16)}.${parseInt(run.slice(2,4),16)}.${suffix}`,...(cookies.size?{Cookie:[...cookies].map(([k,v])=>`${k}=${v}`).join("; ")} :{}),...(body!==undefined?{"Content-Type":"application/json"}:{}),...extra},...(body!==undefined?{body:JSON.stringify(body)}:{})});for(const value of response.headers.getSetCookie()){const pair=value.split(";")[0],at=pair.indexOf("=");cookies.set(pair.slice(0,at),pair.slice(at+1));}return{status:response.status,data:await response.json().catch(()=>null)};}};}
function offset(day,n){const d=new Date(day+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
try{await client.connect();connected=true;const db=client.db(databaseName), a=browser(41),b=browser(42),guest=browser(43);
 assert.equal((await guest.request("/api/plans")).status,401);assert.equal((await guest.request("/api/plans","POST",{},{Origin:"https://invalid.example"})).status,403);
 for(const [i,user]of[a,b].entries())assert.equal((await user.request("/api/auth/sign-up/email","POST",{name:"Planner test",email:emails[i],password:randomUUID()+"-Password"})).status,200);
 const owner=String((await db.collection("user").findOne({email:emails[0]}))._id);
 async function subject(user,name){const r=await user.request("/api/subjects","POST",{name,description:"Planner test",colour:"sage",goal:30});assert.equal(r.status,201);return r.data.subject;}
 const own=await subject(a,"Mathematics"),other=await subject(b,"Private physics");
 const focus=await a.request("/api/focus?timezone=Asia%2FKolkata");assert.equal(focus.status,200);const today=focus.data.today.date;
 const query=`/api/plans?from=${today}&to=${offset(today,6)}&timezone=Asia%2FKolkata`;
 const body=(extra={})=>({title:"Practice five questions",notes:"Read the worked example",subjectId:own.id,dueDate:today,minutes:45,requestId:randomUUID(),...extra});
 for(const extra of[{title:" "},{dueDate:"2026-02-30"},{minutes:0},{minutes:1.5},{minutes:721},{userId:owner},{completed:true},{notes:"x".repeat(2001)}])assert.equal((await a.request("/api/plans","POST",body(extra))).status,400,JSON.stringify(extra));
 assert.equal((await a.request("/api/plans","POST",body({subjectId:other.id}))).status,404);
 const firstBody=body();let r=await a.request("/api/plans","POST",firstBody);assert.equal(r.status,201,JSON.stringify(r.data));let task=r.data.task;
 const repeated=await a.request("/api/plans","POST",firstBody);assert.equal(repeated.data.task.id,task.id);assert.equal(await db.collection("plans").countDocuments({userId:owner}),1);
 assert.equal((await b.request(`/api/plans/${task.id}`,"PATCH",{version:1,completed:true})).status,404);assert.equal((await b.request(`/api/plans/${task.id}`,"DELETE",{version:1})).status,404);assert.equal((await b.request(query)).data.tasks.length,0);
 assert.equal((await a.request(`/api/plans/${task.id}`,"PATCH",{version:1,completed:"yes"})).status,400);
 const raced=await Promise.all([true,false].map(completed=>a.request(`/api/plans/${task.id}`,"PATCH",{version:task.version,completed})));assert.equal(raced.filter(x=>x.status===200).length,1);assert.equal(raced.filter(x=>x.status===409).length,1);task=raced.find(x=>x.status===200).data.task;
 r=await a.request(`/api/plans/${task.id}`,"PATCH",{version:task.version,completed:true});assert.equal(r.status,200);assert.ok(r.data.task.completedAt);task=r.data.task;
 r=await a.request(`/api/plans/${task.id}`,"PATCH",{version:task.version,completed:false,dueDate:offset(today,1),title:"A changed intention"});assert.equal(r.status,200);assert.equal(r.data.task.completedAt,null);task=r.data.task;
 assert.equal((await a.request(`/api/plans/${task.id}`,"DELETE",{version:1})).status,409);
 const late=await a.request("/api/plans","POST",body({dueDate:offset(today,-10)})),undated=await a.request("/api/plans","POST",body({subjectId:null,dueDate:null,minutes:null}));assert.equal(undated.status,201);
 const future=await a.request("/api/plans","POST",body({dueDate:offset(today,20)}));
 let page=(await a.request(query)).data;assert.ok(page.tasks.some(t=>t.id===late.data.task.id));assert.ok(page.tasks.some(t=>t.id===undated.data.task.id));assert.ok(!page.tasks.some(t=>t.id===future.data.task.id));
 await a.request(`/api/plans/${late.data.task.id}`,"PATCH",{version:1,completed:true});page=(await a.request(query)).data;assert.ok(!page.tasks.some(t=>t.id===late.data.task.id));
 const rangePage=(await a.request(query+"&scope=range")).data;assert.ok(!rangePage.tasks.some(t=>t.dueDate===null||t.dueDate<today));
 assert.equal((await a.request(`/api/plans?from=${today}&to=${offset(today,45)}`)).status,400);assert.equal((await a.request(query+"&cursor=invalid")).status,404);
 const docs=Array.from({length:102},(_,i)=>({_id:new ObjectId(),userId:owner,requestId:randomUUID(),title:`Page task ${i}`,notes:"",subjectId:null,dueDate:today,minutes:null,completed:false,completedAt:null,version:1,createdAt:new Date(),updatedAt:new Date()}));await db.collection("plans").insertMany(docs);
 page=(await a.request(query)).data;assert.equal(page.tasks.length,100);assert.ok(page.cursor);const next=(await a.request(query+`&cursor=${page.cursor}`)).data;assert.ok(next.tasks.length>0);assert.ok(!next.tasks.some(t=>page.tasks.some(p=>p.id===t.id)));assert.equal(next.cursor,null);
 assert.equal((await a.request(`/api/subjects/${own.id}`,"DELETE")).status,200);const kept=await db.collection("plans").findOne({_id:new ObjectId(task.id),userId:owner});assert.equal(kept.subjectId,null);assert.equal(kept.title,"A changed intention");assert.equal(kept.version,task.version+1);
 const raceSubject=await subject(a,"Deletion race");const deletion=await Promise.all([a.request("/api/plans","POST",body({subjectId:raceSubject.id})),a.request(`/api/subjects/${raceSubject.id}`,"DELETE")]);assert.equal(deletion[1].status,200);assert.ok([201,404].includes(deletion[0].status));if(deletion[0].status===201)assert.equal((await db.collection("plans").findOne({_id:new ObjectId(deletion[0].data.task.id)})).subjectId,null);
 let currentPage=(await a.request(query)).data, current=currentPage.tasks.find(t=>t.id===task.id);while(!current&&currentPage.cursor){currentPage=(await a.request(query+`&cursor=${currentPage.cursor}`)).data;current=currentPage.tasks.find(t=>t.id===task.id);}assert.ok(current);assert.equal((await a.request(`/api/plans/${task.id}`,"DELETE",{version:current.version})).status,200);
 assert.equal(await db.collection("study_sessions").countDocuments({userId:owner}),0,"Task completion must not create study credit");
 console.log("Passed: private Planner CRUD, validation, idempotency, version races, dates, overdue/undated/completed visibility, pagination, subject detachment and deletion race, no false study credit.");
}finally{if(connected){const db=client.db(databaseName),users=await db.collection("user").find({email:{$in:emails}}).toArray();for(const user of users){const userId=String(user._id);for(const name of["plans","subjects","study_sessions"])await db.collection(name).deleteMany({userId});await db.collection("study_settings").deleteOne({_id:userId});for(const name of["session","account"])await db.collection(name).deleteMany({userId:{$in:[userId,user._id]}});await db.collection("user").deleteOne({_id:user._id});}}await client.close();}
