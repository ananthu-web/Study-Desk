import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { MongoClient, ObjectId } from "mongodb";
const base = process.env.AUTH_TEST_URL || "http://127.0.0.1:3001";
const uri = process.env.AUTH_TEST_MONGODB_URI || "mongodb://127.0.0.1:27028/?replicaSet=studydesk-test";
const databaseName = process.env.AUTH_TEST_MONGODB_DB || "studydesk_auth_test_focus";
assert.ok(["127.0.0.1", "localhost"].includes(new URL(base).hostname));
assert.match(uri, /^mongodb:\/\/(?:127\.0\.0\.1|localhost):\d+\//);
assert.ok(databaseName.startsWith("studydesk_auth_test"));
const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
const run = randomUUID(), emails = [`focus-a-${run}@example.test`, `focus-b-${run}@example.test`];
let connected = false;
function browser(suffix) {
  const cookies = new Map();
  return { async request(path, method = "GET", body, extra = {}) {
    const response = await fetch(base + path, { method, redirect: "manual", headers: { Origin: base, "x-forwarded-for": `127.${parseInt(run.slice(0, 2), 16)}.${parseInt(run.slice(2, 4), 16)}.${suffix}`, ...(cookies.size ? { Cookie: [...cookies].map(([k,v]) => `${k}=${v}`).join("; ") } : {}), ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...extra }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
    for (const value of response.headers.getSetCookie()) { const pair = value.split(";")[0], split = pair.indexOf("="); cookies.set(pair.slice(0, split), pair.slice(split + 1)); }
    const data = await response.json().catch(() => null);
    return { status: response.status, data };
  } };
}
try {
  await client.connect(); connected = true; const db = client.db(databaseName);
  const a = browser(31), b = browser(32), guest = browser(33);
  assert.equal((await guest.request("/api/focus")).status, 401);
  assert.equal((await guest.request("/api/focus", "POST", {}, { Origin: "https://invalid.example" })).status, 403);
  for (const [i, account] of [a,b].entries()) assert.equal((await account.request("/api/auth/sign-up/email", "POST", { name: "Focus test", email: emails[i], password: randomUUID() + "-Password" })).status, 200);
  const user = await db.collection("user").findOne({ email: emails[0] }); const owner = String(user._id);
  async function subject(account, name) { const result = await account.request("/api/subjects", "POST", { name, description: "Focus test", colour: "sage", goal: 30 }); assert.equal(result.status, 201); return result.data.subject; }
  const one = await subject(a, "Mathematics"), other = await subject(b, "Private subject");
  const state = async () => { const r = await a.request("/api/focus?timezone=Asia%2FKolkata"); assert.equal(r.status,200); return r.data; };
  let data = await state(); assert.equal(data.settings.goalMinutes,120); assert.equal(data.settings.timezone,"Asia/Kolkata"); assert.equal(data.active,null);
  assert.equal((await a.request("/api/focus", "PATCH", { goalMinutes: 90, timezone: "Asia/Kolkata" })).status,200);
  assert.equal((await state()).settings.goalMinutes,90);
  assert.equal((await a.request("/api/focus", "PATCH", { goalMinutes: 0, timezone: "Mars/Nope" })).status,400);
  assert.equal((await a.request("/api/focus", "POST", { action:"start",subjectId:other.id,requestId:randomUUID() })).status,404);
  assert.equal((await a.request("/api/focus", "POST", { action:"start",subjectId:one.id,requestId:randomUUID(),studyMs:999999 })).status,400);
  const key = randomUUID(); const start = () => a.request("/api/focus", "POST", { action:"start",subjectId:one.id,requestId:key });
  let result = await start(); assert.equal(result.status,200); data=result.data; const firstId=data.active.id;
  assert.equal((await start()).data.active.id,firstId); assert.equal(await db.collection("study_sessions").countDocuments({userId:owner}),1);
  assert.equal((await a.request("/api/focus", "POST", { action:"start",subjectId:one.id,requestId:randomUUID() })).status,409);
  assert.equal((await b.request("/api/focus", "POST", {action:"end",sessionId:firstId,version:data.active.version})).status,404);
  assert.equal((await b.request("/api/focus")).data.active,null);
  const now=Date.now(); await db.collection("study_sessions").updateOne({_id:new ObjectId(firstId),userId:owner},{$set:{startedAt:new Date(now-65000),runningSince:new Date(now-65000),endsAt:new Date(now+2700000-65000)}});
  const action = async name => { const current=(await state()).active; return a.request("/api/focus","POST",{action:name,sessionId:current.id,version:current.version}); };
  result=await action("pause"); assert.equal(result.status,200); assert.equal(result.data.active.status,"paused"); const partial=result.data.active.studyMs; assert.ok(partial>=65000&&partial<70000);
  assert.equal((await state()).active.studyMs,partial); const pausedVersion=result.data.active.version;
  assert.equal((await a.request("/api/focus","POST",{action:"pause",sessionId:firstId,version:pausedVersion-1})).status,409);
  assert.equal((await action("resume")).status,200); const running=(await state()).active;
  const races=await Promise.all([1,2,3].map(()=>a.request("/api/focus","POST",{action:"pause",sessionId:firstId,version:running.version})));
  assert.equal(races.filter(r=>r.status===200).length,1); assert.ok(races.filter(r=>r.status===409).length===2);
  assert.equal((await action("end")).status,200); assert.equal((await state()).active,null);
  assert.equal((await start()).data.active,null,"Retrying an ended start must not create another session");
  async function fresh() { const r=await a.request("/api/focus","POST",{action:"start",subjectId:one.id,requestId:randomUUID()}); assert.equal(r.status,200,JSON.stringify(r.data)); return r.data.active; }
  let active=await fresh();
  // Only this isolated test DB is edited to reach a boundary without a 45-minute wait.
  let fixtureNow=Date.now(); await db.collection("study_sessions").updateOne({_id:new ObjectId(active.id),userId:owner},{$set:{studyDurationMs:2000,runningSince:new Date(fixtureNow-2500),endsAt:new Date(fixtureNow-500)}});
  data=await state(); assert.equal(data.active.phase,"break"); assert.equal(data.active.studyMs,2000);
  result=await action("pause"); assert.equal(result.status,200); assert.equal(result.data.active.studyMs,2000);
  assert.equal((await action("resume")).status,200); assert.equal((await action("skip-break")).status,200); assert.equal((await state()).active.status,"ready");
  active=await fresh(); // The ready cycle must close and the next session must start safely.
  fixtureNow=Date.now(); await db.collection("study_sessions").updateOne({_id:new ObjectId(active.id),userId:owner},{$set:{studyDurationMs:2000,breakDurationMs:1000,runningSince:new Date(fixtureNow-3600000),endsAt:new Date(fixtureNow-3600000+2000)}});
  data=await state(); assert.equal(data.active.status,"ready"); assert.equal(data.active.studyMs,2000); const readyVersion=data.active.version;
  assert.equal((await state()).active.version,readyVersion,"Reconciliation must not write repeatedly");
  assert.equal((await a.request(`/api/subjects/${one.id}`,"DELETE")).status,200); data=await state(); assert.equal(data.active,null); assert.ok(data.recent.some(row=>row.name==="Mathematics"));
  const two=await subject(a,"Physics"),three=await subject(a,"Chemistry");
  const starts=await Promise.all([two,three].map(s=>a.request("/api/focus","POST",{action:"start",subjectId:s.id,requestId:randomUUID()})));
  assert.equal(starts.filter(r=>r.status===200).length,1); assert.equal(starts.filter(r=>r.status===409).length,1);
  assert.equal(await db.collection("study_sessions").countDocuments({userId:owner,active:true}),1);
  assert.equal((await action("end")).status,200);
  const privateCheck=await a.request(`/api/focus?userId=${String((await db.collection("user").findOne({email:emails[1]}))._id)}`);
  assert.ok(privateCheck.data.subjects.every(s=>s.id!==other.id));
  console.log("Passed: authenticated private timer, settings, idempotent starts, single-active races, CAS actions, partial saving, pause/break exclusion, phase reconciliation, next cycle, deletion/history and ownership isolation.");
} finally {
  if (connected) { const db=client.db(databaseName); const users=await db.collection("user").find({email:{$in:emails}}).toArray(); const ids=users.map(u=>u._id), owners=ids.map(String); for(const name of ["study_sessions","subjects","notes"]) await db.collection(name).deleteMany({userId:{$in:owners}}); await db.collection("study_settings").deleteMany({_id:{$in:owners}}); for(const name of ["account","session"]) await db.collection(name).deleteMany({userId:{$in:ids}}); await db.collection("user").deleteMany({_id:{$in:ids}}); }
  await client.close();
}
