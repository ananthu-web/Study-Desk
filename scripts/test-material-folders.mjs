import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { MongoClient, ObjectId } from "mongodb";
const base = process.env.AUTH_TEST_URL || "http://127.0.0.1:3001";
const uri = process.env.AUTH_TEST_MONGODB_URI || "mongodb://127.0.0.1:27028/?replicaSet=studydesk-test";
const databaseName = process.env.AUTH_TEST_MONGODB_DB || "studydesk_auth_test_folder_rule";
assert.ok(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
assert.match(uri, /^mongodb:\/\/(?:127\.0\.0\.1|localhost):\d+\//);
assert.ok(databaseName.startsWith("studydesk_auth_test"));
const mongo = new MongoClient(uri), run = randomUUID(), emails = [0,1].map(i=>`folder-rule-${i}-${run}@example.test`), owners=[];
let checks=0;
function browser(index) { const cookies=new Map();return async(path,method="GET",body,status=200)=>{
 const response=await fetch(base+path,{method,headers:{Origin:base,"x-forwarded-for":`127.${parseInt(run.slice(0,2),16)}.${parseInt(run.slice(2,4),16)}.${71+index}`,Cookie:[...cookies].map(([k,v])=>`${k}=${v}`).join("; "),...(body!==undefined?{"Content-Type":"application/json"}:{})},body:body===undefined?undefined:JSON.stringify(body)});
 for(const cookie of response.headers.getSetCookie()){const first=cookie.split(";")[0],i=first.indexOf("=");cookies.set(first.slice(0,i),first.slice(i+1));}
 const value=await response.json();assert.equal(response.status,status,`${method} ${path}: ${value.code||value.message||""}`);checks++;return value;
};}
try{
 await mongo.connect();const db=mongo.db(databaseName),a=browser(0),b=browser(1);
 for(const [i,client]of[a,b].entries()){const result=await client('/api/auth/sign-up/email','POST',{name:'Folder rule review',email:emails[i],password:randomUUID()+'-Password'});owners.push(result.user.id);}
 const create=async(client,name)=>(await client('/api/subjects','POST',{name,description:'',colour:'sage',goal:null},201)).subject;
 const subject=await create(a,'Folder rules'),root=`/api/subjects/${subject.id}`;
 for(const type of['pdf','link'])for(const folderId of[null,undefined]){const result=await a(root+'/resources','POST',{title:'Root forbidden',type,...(folderId!==undefined?{folderId}:{}),url:'https://example.com',size:40},400);if(folderId===null)assert.equal(result.code,'FOLDER_REQUIRED');}
 const folder=(await a(root+'/folders','POST',{name:'Chapter one',parentId:null},201)).folder;
 const child=(await a(root+'/folders','POST',{name:'Subchapter',parentId:folder.id},201)).folder;
 const link=(await a(root+'/resources','POST',{type:'link',title:'Lecture',url:'https://example.com/class',folderId:child.id},201)).resource;
 await a(root+`/resources/${link.id}`,'PATCH',{title:'Lecture',url:link.url,folderId:null},400);
 await a(root+`/resources/${link.id}`,'PATCH',{title:'Lecture renamed',url:link.url,folderId:folder.id});
 assert.equal((await a(root+'/workspace')).resources.length,0);
 assert.equal((await a(root+`/workspace?folder=${folder.id}`)).resources[0].title,'Lecture renamed');
 await a(root+`/folders/${child.id}`,'PATCH',{name:'Subchapter',parentId:null});
 const foreign=await create(b,'Foreign subject'),foreignRoot=`/api/subjects/${foreign.id}`;
 const foreignFolder=(await b(foreignRoot+'/folders','POST',{name:'Private',parentId:null},201)).folder;
 await a(root+'/resources','POST',{type:'link',title:'Foreign',url:link.url,folderId:foreignFolder.id},404);
 await b(root+'/workspace','GET',undefined,404);
 // Seed a legacy PDF and link directly into the isolated DB. No object-store calls are made.
 const legacy=await create(a,'Legacy materials'),legacyRoot=`/api/subjects/${legacy.id}`;
 const legacyRecords=[{_id:new ObjectId(),userId:owners[0],subjectId:legacy.id,folderId:null,title:'Existing PDF',type:'pdf',size:123,status:'ready',key:'isolated-fixture.pdf',versionId:'pinned-version'}, {_id:new ObjectId(),userId:owners[0],subjectId:legacy.id,folderId:null,title:'Existing link',type:'link',size:0,status:'ready',url:'https://example.com/legacy'}];
 legacyRecords.push({...legacyRecords[0],_id:new ObjectId(),title:'Pending upload',status:'uploading',expiresAt:new Date(Date.now()+600000)},{...legacyRecords[0],_id:new ObjectId(),title:'Pending cleanup',status:'deleting'});
 await db.collection('resources').insertMany(legacyRecords);await db.collection('storage_usage').updateOne({_id:owners[0]},{$set:{bytes:legacyRecords.reduce((sum,item)=>sum+item.size,0)}},{upsert:true});
 const snapshots=await Promise.all(Array.from({length:4},()=>a(legacyRoot+'/workspace')));
 assert.ok(snapshots.every(s=>s.resources.length===0&&s.folders.length===1&&s.folders[0].name==='General'));
 const completed=await a(legacyRoot+`/resources/${legacyRecords[0]._id}/complete`,'POST');assert.equal(completed.resource.folderId,snapshots[0].folders[0].id);
 const general=snapshots[0].folders[0];assert.equal((await a(legacyRoot+`/workspace?folder=${general.id}`)).resources.length,4);
 for(const record of legacyRecords){const stored=await db.collection('resources').findOne({_id:record._id});assert.deepEqual(stored,{...record,folderId:general.id});}
 assert.equal((await db.collection('storage_usage').findOne({_id:owners[0]})).bytes,legacyRecords.reduce((sum,item)=>sum+item.size,0));
 // Reuse General, including when it already contains other materials.
 const second=new ObjectId();await db.collection('resources').insertOne({...legacyRecords[1],_id:second});
 assert.equal((await a(legacyRoot+'/workspace')).folders.length,1);assert.equal((await db.collection('resources').findOne({_id:second})).folderId,general.id);
 // Never place recovered resources into a folder currently being deleted.
 await db.collection('folders').updateOne({_id:new ObjectId(general.id)},{$set:{deleting:true}});
 await db.collection('resources').insertOne({...legacyRecords[1],_id:new ObjectId()});
 const collision=await a(legacyRoot+'/workspace');assert.ok(collision.folders.some(f=>f.name==='General (2)'&&!f.deleting));
 const capped=await create(a,'At folder limit'),capRoot=`/api/subjects/${capped.id}`;
 await db.collection('folders').insertMany(Array.from({length:100},(_,i)=>({_id:new ObjectId(),userId:owners[0],subjectId:capped.id,parentId:null,name:`Chapter ${i}`,normalisedName:`chapter ${i}`})));
 await db.collection('resources').insertOne({...legacyRecords[1],_id:new ObjectId(),subjectId:capped.id});
 const recovered=await a(capRoot+'/workspace');assert.equal(recovered.folders.length,101);assert.equal(recovered.resources.length,0);
 await a(capRoot+'/folders','POST',{name:'Beyond normal cap',parentId:null},400);
 // A foreign access must never organise another student's legacy resources.
 const foreignResource=new ObjectId();await db.collection('resources').insertOne({...legacyRecords[1],_id:foreignResource,userId:owners[1],subjectId:foreign.id});
 await a(foreignRoot+'/workspace','GET',undefined,404);assert.equal((await db.collection('resources').findOne({_id:foreignResource})).folderId,null);
 console.log(`Passed ${checks} API responses plus migration integrity, concurrency, reuse, deleting-name collision, folder-cap recovery, owner isolation and quota assertions.`);
}finally{
 const db=mongo.db(databaseName),users=await db.collection('user').find({email:{$in:emails}}).toArray(),ids=users.map(u=>u._id),keys=[...new Set([...owners,...ids.map(String)])];
 for(const name of['subjects','folders','resources','notes','storage_cleanup'])await db.collection(name).deleteMany({userId:{$in:keys}});
 await db.collection('storage_usage').deleteMany({_id:{$in:keys}});
 for(const name of['session','account'])await db.collection(name).deleteMany({userId:{$in:[...ids,...keys]}});
 await db.collection('user').deleteMany({_id:{$in:ids}});await mongo.close();
}
