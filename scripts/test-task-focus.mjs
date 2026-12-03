import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { MongoClient, ObjectId } from "mongodb";
const base = process.env.AUTH_TEST_URL || "http://127.0.0.1:3001", uri = process.env.AUTH_TEST_MONGODB_URI || "mongodb://127.0.0.1:27028/?replicaSet=studydesk-test", databaseName = process.env.AUTH_TEST_MONGODB_DB || "studydesk_auth_test_task_focus";
assert.ok(["127.0.0.1", "localhost"].includes(new URL(base).hostname)); assert.match(uri, /^mongodb:\/\/(?:127\.0\.0\.1|localhost):\d+\//); assert.ok(databaseName.startsWith("studydesk_auth_test"));
const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 }), run = randomUUID(), emails = [`task-focus-a-${run}@example.test`, `task-focus-b-${run}@example.test`];
function browser(suffix) {
  const cookies = new Map();
  return { async request(path, method = "GET", body, extra = {}) {
    const response = await fetch(base + path, { method, redirect: "manual", headers: { Origin: base, "x-forwarded-for": `127.${parseInt(run.slice(0,2),16)}.${parseInt(run.slice(2,4),16)}.${suffix}`, ...(cookies.size ? { Cookie: [...cookies].map(([k,v]) => `${k}=${v}`).join("; ") } : {}), ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...extra }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    for (const value of response.headers.getSetCookie()) { const pair = value.split(";")[0], at = pair.indexOf("="); cookies.set(pair.slice(0,at),pair.slice(at+1)); }
    return { status: response.status, data: await response.json().catch(() => null) };
  } };
}
let connected = false;
try {
  await client.connect(); connected = true; const db = client.db(databaseName), a = browser(97), b = browser(98), guest = browser(99);
  for (const [i,account] of [a,b].entries()) { const r = await account.request("/api/auth/sign-up/email", "POST", { name: "Task timer check", email: emails[i], password: randomUUID()+"-Password" }); assert.equal(r.status,200,JSON.stringify(r.data)); }
  const owner = String((await db.collection("user").findOne({ email: emails[0] }))._id);
  async function subject(account,name) { const r=await account.request("/api/subjects","POST",{name,description:"Task timer check",colour:"sage",goal:30}); assert.equal(r.status,201); return r.data.subject; }
  const own = await subject(a,"Mathematics"), other = await subject(b,"Private physics"), two = await subject(a,"Physics");
  const state = async () => { const r=await a.request("/api/focus?timezone=Asia%2FKolkata"); assert.equal(r.status,200,JSON.stringify(r.data)); return r.data; };
  const today=(await state()).today.date;
  async function task(extra={}) { const r=await a.request("/api/plans","POST",{title:"Practise integration",notes:"",subjectId:own.id,dueDate:today,minutes:30,requestId:randomUUID(),...extra}); assert.equal(r.status,201,JSON.stringify(r.data)); return r.data.task; }
  const context=async t=>{ const r=await a.request(`/api/plans/${t.id}/focus`); assert.equal(r.status,200,JSON.stringify(r.data)); return r.data; };
  const start=(t,extra={})=>a.request("/api/focus","POST",{action:"start",taskId:t.id,taskVersion:t.version,timingMode:"task",requestId:randomUUID(),...extra});
  const action=async name=>{ const s=await state(), row=name==="continue-later"?s.pendingTask:s.active; assert.ok(row); return a.request("/api/focus","POST",{action:name,sessionId:row.sessionId||row.id,version:row.sessionVersion||row.version}); };
  const end=async()=>{if((await state()).active)assert.equal((await action("end")).status,200);if((await state()).pendingTask)assert.equal((await action("continue-later")).status,200);};
  let t=await task(); assert.equal((await context(t)).taskBlockMs,30*60000);
  assert.equal((await guest.request(`/api/plans/${t.id}/focus`)).status,401); assert.equal((await b.request(`/api/plans/${t.id}/focus`)).status,404);
  assert.equal((await b.request("/api/focus","POST",{action:"start",taskId:t.id,taskVersion:t.version,timingMode:"task",requestId:randomUUID()})).status,404);
  assert.equal((await start(t,{taskVersion:99})).status,409); assert.equal((await start(t,{timingMode:"client",studyMs:20})).status,400); assert.equal((await start(t,{subjectId:other.id})).status,400);
  const key=randomUUID(); let r=await start(t,{requestId:key}); assert.equal(r.status,200,JSON.stringify(r.data)); let active=r.data.active; assert.equal(active.totalMs,30*60000); assert.equal(active.taskId,t.id); assert.equal(active.taskTitle,t.title);
  assert.equal((await start(t,{requestId:key})).data.active.id,active.id); assert.equal((await state()).settings.studyMinutes,45);
  const parallel=await task({title:"Another task"}); assert.equal((await start(parallel)).status,409);
  let now=Date.now(); await db.collection("study_sessions").updateOne({_id:new ObjectId(active.id),userId:owner},{$set:{runningSince:new Date(now-600100),endsAt:new Date(now+30*60000-600100)}});
  r=await action("pause"); assert.equal(r.status,200); active=r.data.active; const saved=active.studyMs; assert.ok(saved>=600100&&saved<605000); assert.equal(active.status,"paused");
  let info=await context(t); assert.equal(info.studiedMs,saved); assert.equal(info.taskBlockMs,30*60000-saved); assert.equal((await context(t)).studiedMs,saved);
  assert.equal((await a.request(`/api/plans/${t.id}`,"PATCH",{completed:true,version:t.version})).status,409,"Active study needs explicit settlement");
  assert.equal((await a.request(`/api/plans/${t.id}`,"PATCH",{completed:true,version:t.version,endStudy:true,sessionId:active.id,sessionVersion:active.version-1})).status,409);
  assert.equal((await state()).active.status,"paused");
  await end(); assert.equal((await context(t)).studiedMs,saved); assert.equal((await db.collection("plans").findOne({_id:new ObjectId(t.id)})).completed,false);
  r=await start(t); assert.equal(r.status,200); assert.equal(r.data.active.totalMs,30*60000-saved,"Exact remainder survives across sessions"); await end();
  r=await start(t,{timingMode:"pomodoro"}); assert.equal(r.status,200); assert.equal(r.data.active.totalMs,45*60000); await end();
  const minute=await task({minutes:1}); r=await start(minute); assert.equal(r.data.active.totalMs,60000); active=r.data.active;
  now=Date.now(); await db.collection("study_sessions").updateOne({_id:new ObjectId(active.id)},{$set:{runningSince:new Date(now-59100),endsAt:new Date(now+900)}}); await action("pause"); await end(); info=await context(minute); assert.ok(info.taskBlockMs>0&&info.taskBlockMs<1000); r=await start(minute); assert.equal(r.status,200); assert.ok(r.data.active.totalMs<1000); await end();
  const long=await task({minutes:240}); r=await start(long); assert.equal(r.data.active.totalMs,180*60000); await end();
  const personal=await task({subjectId:null,minutes:null}); assert.equal((await context(personal)).taskBlockMs,null); assert.equal((await start(personal,{timingMode:"pomodoro"})).status,404); assert.equal((await start(personal,{timingMode:"pomodoro",subjectId:other.id})).status,404);
  r=await start(personal,{timingMode:"pomodoro",subjectId:two.id}); assert.equal(r.status,200); assert.equal(r.data.active.subjectId,two.id); assert.equal((await context(personal)).task.subjectId,null); await end();
  const finish=await task({minutes:1}); r=await start(finish); active=r.data.active; now=Date.now();
  await db.collection("study_sessions").updateOne({_id:new ObjectId(active.id)},{$set:{runningSince:new Date(now-61000),endsAt:new Date(now-1000)}});
  let s=await state(); assert.equal(s.active.phase,"break"); assert.equal(s.active.studyMs,60000); assert.equal(s.pendingTask.taskId,finish.id); assert.equal((await context(finish)).studiedMs,60000); assert.equal((await start(parallel)).status,409);
  assert.equal((await start(finish)).status,409,"No zero timer after estimate reached");
  r=await a.request(`/api/plans/${finish.id}`,"PATCH",{version:finish.version,completed:true}); assert.equal(r.status,200); finish.version=r.data.task.version;
  s=await state(); assert.equal(s.active.phase,"break"); assert.equal(s.pendingTask,null); assert.equal((await context(finish)).studiedMs,60000); await end();
  r=await a.request(`/api/plans/${finish.id}`,"PATCH",{version:finish.version,completed:false}); finish.version=r.data.task.version; assert.equal((await context(finish)).studiedMs,60000); assert.equal((await start(finish)).status,409); r=await start(finish,{timingMode:"pomodoro"}); assert.equal(r.status,200); await end();
  const atomic=await task(); r=await start(atomic); active=r.data.active;
  const completion=await Promise.all([1,2].map(()=>a.request(`/api/plans/${atomic.id}`,"PATCH",{version:atomic.version,completed:true,endStudy:true,sessionId:active.id,sessionVersion:active.version})));
  assert.equal(completion.filter(x=>x.status===200).length,1); assert.equal(completion.filter(x=>x.status===409).length,1); assert.equal((await state()).active,null); assert.equal((await context(atomic)).task.completed,true);
  const edited=await task(); r=await start(edited); active=r.data.active; r=await a.request(`/api/plans/${edited.id}`,"PATCH",{version:edited.version,title:"Changed for next time",subjectId:two.id,minutes:60}); assert.equal(r.status,200); edited.version=r.data.task.version;
  s=await state(); assert.equal(s.active.subjectId,own.id); assert.equal(s.active.totalMs,30*60000); assert.equal(s.active.taskTitle,edited.title); await end(); r=await start(edited); assert.equal(r.data.active.subjectId,two.id); assert.equal(r.data.active.taskTitle,"Changed for next time"); assert.ok(r.data.active.totalMs>59*60000); await end();
  const deleted=await task(); r=await start(deleted); active=r.data.active; r=await a.request(`/api/plans/${deleted.id}`,"DELETE",{version:deleted.version}); assert.equal(r.status,200); s=await state(); assert.equal(s.active,null); assert.equal(s.pendingTask,null); assert.ok(s.recent.some(row=>row.taskId===deleted.id)); assert.equal((await a.request(`/api/plans/${deleted.id}/focus`)).status,404);
  const races=await task(); const race=await Promise.all([start(races),a.request(`/api/plans/${races.id}`,"DELETE",{version:races.version})]); assert.equal(race[1].status,200); assert.ok([200,404].includes(race[0].status)); assert.equal((await state()).active,null);
  const unatt=await task({minutes:1}); r=await start(unatt); active=r.data.active; now=Date.now(); await db.collection("study_sessions").updateOne({_id:new ObjectId(active.id)},{$set:{runningSince:new Date(now-3600000),endsAt:new Date(now-3540000)}});
  assert.equal((await start(parallel)).status,409,"An unattended task must not bypass its saved completion choice");
  s=await state(); assert.equal(s.active.status,"ready"); assert.equal(s.active.studyMs,60000); assert.equal(s.pendingTask.taskId,unatt.id); assert.equal((await state()).pendingTask.sessionVersion,s.pendingTask.sessionVersion); await end();
  s=await state(); const rows=await db.collection("study_sessions").find({userId:owner}).toArray(), total=rows.reduce((sum,row)=>sum+row.studyMs,0);
  assert.equal(s.today.totalSeconds,Math.floor(total/1000));
  const page=await a.request(`/api/plans?from=${today}&to=${today}`); assert.equal(page.status,200); assert.equal(page.data.tasks.find(x=>x.id===t.id).studiedMs,(await context(t)).studiedMs);
  // A subject deletion settles its active task timer and detaches the retained task.
  const det=await task({subjectId:two.id}); await start(det); assert.equal((await a.request(`/api/subjects/${two.id}`,"DELETE")).status,200); assert.equal((await state()).active,null); assert.equal((await context(det)).task.subjectId,null); await end();
  console.log("Passed task-linked Focus: ownership/Origin-compatible APIs, exact remainder, 1min/subminute/long/no estimate, explicit personal subject, idempotency, conflicts, pause recovery, break completion, atomic completion races, edits, deletion races, unattended caps, shared totals and subject detachment.");
} finally {
  if (connected) { const db=client.db(databaseName), users=await db.collection("user").find({email:{$in:emails}}).toArray(); for(const user of users){const owner=String(user._id);for(const name of ["plans","subjects","study_sessions"])await db.collection(name).deleteMany({userId:owner});await db.collection("study_settings").deleteOne({_id:owner});for(const name of ["account","session"])await db.collection(name).deleteMany({userId:{$in:[owner,user._id]}});await db.collection("user").deleteOne({_id:user._id});} }
  await client.close();
}
