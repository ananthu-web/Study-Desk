import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { MongoClient } from "mongodb";
const base = process.env.AUTH_TEST_URL || "http://127.0.0.1:3001", uri = process.env.AUTH_TEST_MONGODB_URI || "mongodb://127.0.0.1:27028/?replicaSet=studydesk-test", databaseName = process.env.AUTH_TEST_MONGODB_DB || "studydesk_auth_test_task_focus";
assert.ok(["localhost", "127.0.0.1"].includes(new URL(base).hostname)); assert.match(uri, /^mongodb:\/\/(?:127\.0\.0\.1|localhost):\d+\//); assert.ok(databaseName.startsWith("studydesk_auth_test"));
const run = randomUUID(), emails = [`accounts-a-${run}@example.test`, `accounts-b-${run}@example.test`], password = randomUUID() + "-Password", client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
function browser(suffix) {
  const cookies = new Map();
  return { async request(path, method = "GET", body, extra = {}) {
    const r = await fetch(base + path, { method, redirect: "manual", headers: { Origin: base, "x-forwarded-for": `127.${parseInt(run.slice(0,2),16)}.${parseInt(run.slice(2,4),16)}.${suffix}`, ...(cookies.size ? { Cookie: [...cookies].map(([k,v]) => `${k}=${v}`).join("; ") } : {}), ...(body ? { "Content-Type": "application/json" } : {}), ...extra }, ...(body ? { body: JSON.stringify(body) } : {}) });
    for (const value of r.headers.getSetCookie()) { const pair = value.split(";")[0], at = pair.indexOf("="); if (/max-age=0/i.test(value)) cookies.delete(pair.slice(0,at)); else cookies.set(pair.slice(0,at),pair.slice(at+1)); }
    return { status: r.status, data: await r.json().catch(() => null) };
  } };
}
let connected = false;
try {
  await client.connect(); connected = true; const db = client.db(databaseName), a = browser(71), b = browser(72), guest = browser(73);
  const signup = async (browser, index) => { const r=await browser.request("/api/auth/sign-up/email", "POST", { name:index ? "Fresh" : "Study", email:emails[index], password }); assert.equal(r.status,200,JSON.stringify(r.data)); return r.data.user; };
  const one = await signup(a,0), two = await signup(b,1);
  const subject = await a.request("/api/subjects","POST",{name:"Private study",description:"",colour:"sage",goal:30}); assert.equal(subject.status,201);
  const started = await a.request("/api/focus","POST",{action:"start",subjectId:subject.data.subject.id,requestId:randomUUID()}); assert.equal(started.status,200);
  assert.equal((await a.request("/api/auth/multi-session/list-device-sessions")).data.length,1);
  assert.equal((await a.request("/api/auth/sign-in/email","POST",{email:emails[1],password})).status,200);
  let sessions = (await a.request("/api/auth/multi-session/list-device-sessions")).data; assert.equal(sessions.length,2);
  const token = sessions.find(row=>row.user.id===one.id).session.token;
  assert.equal((await a.request("/api/me")).data.user.id,two.id);
  assert.equal((await a.request("/api/subjects")).data.subjects.length,0); assert.equal((await a.request("/api/focus")).data.active,null);
  assert.equal((await a.request(`/api/subjects/${subject.data.subject.id}/note`)).status,404);
  assert.equal((await guest.request("/api/auth/multi-session/set-active","POST",{sessionToken:token})).status,401);
  assert.equal((await b.request("/api/auth/multi-session/set-active","POST",{sessionToken:token})).status,401,"A valid token alone is insufficient without its signed device cookie");
  assert.equal((await a.request("/api/auth/multi-session/set-active","POST",{sessionToken:token},{Origin:"https://invalid.example"})).status,403);
  assert.equal((await a.request("/api/auth/multi-session/set-active","POST",{sessionToken:token})).status,200);
  assert.equal((await a.request("/api/me")).data.user.id,one.id); assert.equal((await a.request("/api/focus")).data.active.id,started.data.active.id);
  const otherToken = sessions.find(row=>row.user.id===two.id).session.token;
  assert.equal((await a.request("/api/auth/multi-session/set-active","POST",{sessionToken:otherToken})).status,200);
  await db.collection("session").updateOne({token},{$set:{expiresAt:new Date(Date.now()-1000)}});
  assert.equal((await a.request("/api/auth/multi-session/list-device-sessions")).data.length,1);
  assert.equal((await a.request("/api/auth/multi-session/set-active","POST",{sessionToken:token})).status,401);
  assert.equal((await a.request("/api/auth/sign-out","POST",{})).status,200); assert.equal((await a.request("/api/me")).status,401); assert.equal((await a.request("/api/auth/multi-session/list-device-sessions")).data.length,0);
  assert.equal((await b.request("/api/me")).data.user.id,two.id,"Signing out device accounts must not sign out a different device");
  console.log("Passed: saved accounts, signed-cookie proof, Origin protection, ownership isolation, timer preservation, switching, expiry, all-device-account sign-out and separate-device independence.");
} finally {
  if (connected) { const db=client.db(databaseName); for(const email of emails){const u=await db.collection("user").findOne({email});if(!u)continue;const owner=String(u._id);for(const col of ["subjects","plans","notes","events","study_sessions"])await db.collection(col).deleteMany({userId:owner});await db.collection("study_settings").deleteOne({_id:owner});for(const col of ["account","session"])await db.collection(col).deleteMany({userId:{$in:[owner,u._id]}});await db.collection("user").deleteOne({_id:u._id});} }
  await client.close();
}
