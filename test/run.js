const fs=require('fs'),vm=require('vm'),assert=require('assert');
// The script's own clock, for any time zone.
let ZONE='Asia/Kolkata';
const D=(d,p)=>{const f=o=>new Intl.DateTimeFormat('en-US',{timeZone:ZONE,...o}).formatToParts(d), g=(o,k)=>f(o).find(x=>x.type===k).value, h=+g({hour:'numeric',hourCycle:'h23'},'hour');
 if(p==='Z'){const z=/GMT(?:([+-])(\d\d):(\d\d))?/.exec(g({timeZoneName:'longOffset'},'timeZoneName')); return z[1]?z[1]+z[2]+z[3]:'+0000'}
 return p.replace(/EEEE|EEE|MMMM|MMM|mm|d|h|a/g,k=>({EEEE:()=>g({weekday:'long'},'weekday'),EEE:()=>g({weekday:'short'},'weekday'),MMMM:()=>g({month:'long'},'month'),MMM:()=>g({month:'short'},'month'),mm:()=>String(d.getUTCMinutes()+(/30$/.test(D(d,'Z'))?30:0)).slice(-2)%60+'',d:()=>g({day:'numeric'},'day'),h:()=>h%12||12,a:()=>h<12?'AM':'PM'}[k]())).replace(/:(\d)(?!\d)/,':0$1')};
const store={},sent=[];
const ctx={console,Utilities:{formatDate:(d,t,p)=>D(d,p),base64Decode:s=>Buffer.from(s,'base64'),newBlob:(b,t,n)=>({b,t,n})},Session:{getScriptTimeZone:()=>ZONE,getEffectiveUser:()=>({getEmail:()=>'me@example.com'})},
 PropertiesService:{getUserProperties:()=>({getProperty:k=>store[k]??null,setProperty:(k,v)=>{assert(v.length<9000,'property too big '+k+' '+v.length);store[k]=v},getProperties:()=>store,deleteProperty:k=>delete store[k]})},
 ScriptApp:{getService:()=>({getUrl:()=>'https://script.google.com/macros/s/TEST/exec'})},GmailApp:{sendEmail:(to,s,t,o)=>sent.push({to,s,t,o}),search:()=>[]},
 HtmlService:{createHtmlOutput:h=>({h,setTitle(){return this},addMetaTag(){return this}})}};
vm.createContext(ctx); for(const f of ['Config.gs','LetterArt.gs','Letter.gs','Code.gs']) vm.runInContext(fs.readFileSync(require('path').join(__dirname,'..',f),'utf8'),ctx,{filename:f});
const now=Date.UTC(2027,0,4,2,34); // Mon 4 Jan 8:04 AM IST
const run=c=>vm.runInContext(c,ctx); ctx.NOW=now; ctx.ME.emails=['me@example.com'];
// Config.gs ships empty: the script says so, and an empty page still draws.
assert.throws(()=>run('buildBrief()'),/Config\.gs/); assert.equal(run('CATEGORIES.length+JOB_TRACKS.length+WATCHLIST.length+KNOWN_ORGS.length'),0); assert.equal(run('hey_()'),'');
assert(/Nothing needs you today\./.test(run("letterPage_(pageView_(composeBrief_([],NOW,[]),{builtAt:NOW},NOW))")));
// A made-up person for the rest.
run(`ME.name='Sam'; ME.names=['sam example']; ME.ids=['ABC123']; KNOWN_ORGS=['ZQ']; PAY_FLOOR_LPA=10; EXP_MAX_MIN_YEARS=2; HOME=/springfield/i; LOC_OK=/remote|india/i;
 JOB_TRACKS=[{re:/product (manager|analyst|operations)/i,pts:6,why:'Product'},{re:/design/i,pts:6,why:'Design'},{re:/strategy/i,pts:5,why:'Strategy'}];
 JOB_BONUS=[{re:/springfield/i,on:'all',pts:2,why:'Springfield'},{re:/remote/i,on:'all',pts:2,why:'Remote'}];
 WATCHLIST=[...Array(30).keys()].map(i=>({name:i?'Board '+i:'Dead Co',ats:i%2?'lever':'greenhouse',board:i?'b'+i:'deadco'}))`);
let id=0; const raw=(subject,from,body,o={})=>({id:'t'+(++id),subject,from,to:o.to||'batch@college.example',ts:now-3600e3*5,body,unread:true,url:'https://mail.google.com/mail/u/0/#inbox/'+id,count:1,lastFromMe:false,onList:o.onList||null});
const J=(role,org,loc,pay,exp,direct=true)=>({role,org,loc,url:'https://jobs.example.com/'+encodeURIComponent(org),direct,source:direct?'Careers page':'LinkedIn',ts:now,pay,exp});
const jobs=[J('Design Associate','Lumen Freight','Springfield','₹14-18 LPA','Fresher OK'),J('Associate Product Manager','Papertrail','Remote','','Fresher OK'),J('Product Analyst','Nimbus Health','Springfield','₹12 LPA','1+ yrs'),J('Strategy Associate','Okra & Co','Springfield','',''),J('Junior Product Manager','Fernwood','Springfield','₹13 LPA','Fresher OK'),
 ...['Alder','Birch','Cobalt','Dune','Ember','Fjord','Grove','Harbor','Indigo','Jasper'].map(o=>J('Associate Product Operations and Strategy Analyst, Growth',o+' Labs','Springfield','',''))];
jobs.total=131;jobs.far=41;jobs.expDropped=22;jobs.watched=49;
const raws=[raw('Corvid Systems | Internship drive 2027, register by 11 AM','Placement Cell <placement@college.example>','Register before 4 January 2027, 11:00 AM using the registration link.'),
 raw('Halden Labs | Shortlist for the online assessment','Placement Cell <placement@college.example>','List of shortlisted candidates. Report on 5 January 2027 at 9:00 AM.',{onList:'on'}),
 raw('Marrow & Finch | Product analyst, 2027 batch','Placement Cell <placement@college.example>','Registration link. Apply by 5 January 2027 5:00 PM.'),
 raw('Re: No objection letter for January','Placement Office <office@college.example>','Please send the form. Regards',{to:'me@example.com'}),
 raw('Tessel AI | Shortlist','Placement Cell <placement@college.example>','Shortlisted candidates attached. Interview on 6 January 2027 at 10:00 AM',{onList:'?'}),
 raw('Quillon | Hiring test','Placement Cell <placement@college.example>','Hiring test, deadline 7 January 2027 6:00 PM'),
 raw('Orbital Foods | Campus hiring drive','Placement Cell <placement@college.example>','Drive on 9 January 2027.'),
 raw('Basalt Energy | Shortlist','Placement Cell <placement@college.example>','Shortlisted candidates',{onList:'off'}),
 raw('Juniper Retail | Registration','Placement Cell <placement@college.example>','Register before 3 January 2027, 6:00 PM'),
 raw('Pebble Pay | Internship registration','Placement Cell <placement@college.example>','Register by 8 January 2027. CTC 6 LPA for this role.')];
ctx.R=raws;ctx.JJ=jobs; const out={};
const b=run('composeBrief_(R,NOW,JJ)'); ctx.B=b; run('saveSnapshot_(PropertiesService.getUserProperties(),B,NOW)');
const RealNow=Date.now; const VD=run('Date'); VD.now=()=>now+60e3;
out.page=run('doGet()').h; assert(b.needs.length>=4); assert(out.page.includes('Pebble Pay'),'lowPay saved');
// quiet day, busy lists
ctx.Q=run('composeBrief_([R[5],R[6],R[7]],NOW,[JJ[4]])'); ctx.Q.needs=[]; out.quiet=run("letterPage_(pageView_(Q,{builtAt:NOW-5*3600e3},NOW))");
ctx.Z=run('composeBrief_([],NOW,[])'); out.quiet0=run("letterPage_(pageView_(Z,{builtAt:NOW},NOW))"); out.first=run('letterFirst_()');
// nasty input
const bad='<script>alert(1)</script>" onmouseover="x';
ctx.X=JSON.parse(JSON.stringify(b)); ctx.X.needs[0].org=bad; ctx.X.needs[0].url='javascript:alert(1)'; ctx.X.needs[1].subject=bad; ctx.X.jobs[0].role=bad; ctx.X.jobs[1].url='data:text/html,x'; ctx.X.closed.forEach(c=>c.org=bad); ctx.X.lists.forEach(c=>c.org=bad); ctx.X.upcoming.forEach(c=>c.org=bad); ctx.X.lowPay=[{org:bad,pay:bad}]; ctx.X.needs[2].org='A-very-long-company-name-without-any-spaces-private-limited';
out.nasty=run("letterPage_(pageView_(X,{builtAt:NOW},NOW))");
for(const k of Object.keys(out)) {const h=out[k]; assert(!/<script|javascript:|data:text|" onmouseover/i.test(h),k); assert(!/undefined|NaN|\[object|>null</.test(h),k+' '+(h.match(/.{40}(undefined|NaN|\[object|>null<).{20}/)||'')); }
assert(!out.page.includes('me@example.com'));
// every kind of need, sentence by sentence
const N=(kind,o)=>Object.assign({id:'n',url:'https://mail.google.com/x',org:'Acme',subject:'Subject line',kind,line:'',when:null,whenKind:null,hasTime:true,onList:null},o),H=3600e3;
const cases=[N('offer'),N('list',{onList:'on'}),N('list',{onList:'on',when:now+25*H,whenKind:'event'}),N('list',{onList:'on',when:now+30*H,whenKind:'deadline'}),N('list',{onList:'?'}),N('waiting'),N('waiting',{line:'Review asks for changes before merge.'}),N('waiting',{when:now+80*H,whenKind:'event'}),N('register'),N('register',{when:now+.6*H,whenKind:'deadline'}),N('register',{when:now+3*H,whenKind:'deadline'}),N('register',{when:now+20*H,whenKind:'deadline'}),N('register',{when:now+80*H,whenKind:'deadline'}),N('register',{when:now+400*H,whenKind:'event'}),N('drive',{when:now+H,whenKind:'deadline',hasTime:false}),N('drive',{when:now+33*H,whenKind:'event'}),N('drive',{when:now+80*H,whenKind:'event',hasTime:false}),N('update'),N('update',{when:now+10*H,whenKind:'deadline'})];
const strip=h=>h.replace(/<svg.*?<\/svg>/g,'').replace(/<[^>]+>/g,'').replace(/&#39;/g,"'");
cases.forEach((c,i)=>{ctx.C=c; const p=run('needPara_(C,'+(i%2)+',NOW)'),pl=run('pingPlan_(C,NOW)'); console.log('-',c.kind,'|',strip(p.html),'|',p.pen.replace('\n',' / '),pl?'\n     MAIL '+pl.title+' || '+pl.message+' || '+pl.letter.title+' || '+pl.letter.paras.map(strip).join(' ')+' ['+pl.letter.sign+']':'');
 assert(!/on on|until on|until at|undefined|is on on|  /.test(strip(p.html)+(pl?pl.title+pl.letter.paras.map(strip).join(' '):'')));
 assert(run('rowLine_(C,NOW)')); });
ctx.K=[raw('They wrote about money','Pat Example <pat@people.example>','Hey, are you free on 7 January 2027 for the interview?',{to:'me@example.com'}),raw('Weekly interview notes','Some Letter <hi@letters.example>','Notes on interview prep. Unsubscribe here',{to:'me@example.com'}),raw('ZQ campus hiring','Placement Cell <placement@college.example>','Hiring test soon')];
{const a=run('K.map(function(r){return analyze_(r,NOW)})'); assert.equal(a[0].org,'Pat Example'); assert.equal(a[0].kind,'waiting'); assert.notEqual(a[1].kind,'waiting'); assert.equal(a[2].org,'ZQ'); ctx.G=[raw('Re: [me/app] Add lights (PR #1)','bot <notifications@github.com>','register the handler before today',{}),Object.assign(raw('News about interviews','Some Letter <hi@letters.example>','Notes on interview prep.',{to:'me@example.com'}),{bulk:true})]; const g=run('G.map(function(r){return analyze_(r,NOW)})'); assert.notEqual(g[0].kind,'register'); assert.notEqual(g[1].kind,'waiting');
const msg={getHeader:n=>n==='List-Id'?'x':''}; ctx.MM=msg; assert.equal(run('isBulk_(MM)'),true); ctx.MM={getHeader:()=>''}; assert.equal(run('isBulk_(MM)'),false);}
// who is a person: shapes of real mail, addresses and names made up
{const me={to:'me@example.com'}, R=(s,f,b='Hello')=>raw(s,f,b,me);
 ctx.W=[['no',R('Complete your sign-in','DocTool <docs@email.doctool.example>','You requested access. Test')],['no',R('Your receipt from Acme, PBC #1234','"Acme, PBC" <invoice+statements@mail.acme.example>','Payment. offer')],
  ['no',R('Model is now available','Llamabox <llama@llamabox.example>','hiring test')],['no',R('Reminder for tomorrow','Clinic Co <hello@clinic.example>','Tomorrow, interview')],['no',R('"Pat - Offer" document has been completed by all participants','PandaDoc <docs@email.pandadoc.example>')],
  ['yes',R('Pat Example sent you Pat - Offer via PandaDoc','Pat Example via PandaDoc <docs@email.pandadoc.example>')],['yes',R('Pat - Schedule your Case Study Interview','HR Team Acme <hello@fabric.example>','Pick a slot')],['yes',R('Quick question','Robin Doe <robin.d@acme.example>','Can you send it?')],
  ['yes',R('Re: Final Year Internship','Dr. Sam V M FACULTY <samvm@college.example>','Please meet me')],['yes',R('Invitation: Sync @ Mon','Robin Doe <robin@acme.example>','Join')]];
 const k=run('W.map(function(w){return analyze_(w[1],NOW)})'); ctx.W.forEach((w,i)=>assert.equal(k[i].kind==='waiting',w[0]==='yes',w[1].subject+' '+k[i].kind));
 const c=run('composeBrief_(W.map(function(w){return w[1]}),NOW,[])'); assert(!c.needs.some(n=>/sent you/.test(n.subject)),'signed doc gone'); ctx.W2=ctx.W.filter(w=>!/completed by/.test(w[1].subject)); assert(run('composeBrief_(W2.map(function(w){return w[1]}),NOW,[])').needs.some(n=>/sent you/.test(n.subject)),'unsigned doc stays');
 ctx.Y=[raw('[News] Titan model: blue team security','Some Letter <hi@mail.beehiiv.example>','Register by 8 January 2027 for the summit. Unsubscribe',me),raw('RedBrick Hacks: register by 8 January 2027','DevSite <hello@devsite.example>','Register by 8 January 2027. Unsubscribe',me)]; {const y=run('Y.map(function(r){return analyze_(r,NOW)})'); assert.equal(y[0].kind,'update'); assert.equal(y[1].kind,'register'); const u=run('composeBrief_(Y,NOW,[])'); assert.equal(u.upcoming.length+u.needs.length,1);}
 ctx.V=[raw('Model news','Clinic Co <hello@clinic.example>','Session on 6 January 2027 at 2:00 PM',me)]; assert.equal(run('composeBrief_(V,NOW,[])').upcoming.length,0);}
// documents to sign: stay until that same document is completed
{const me={to:'me@example.com'},pd=(s,o={})=>Object.assign(raw(s,(o.n||'Pat Example via PandaDoc')+' <docs@email.pandadoc.example>',o.b||'Open the document. Unsubscribe',me),o.ts?{ts:o.ts}:{}),ds=(s,o={})=>Object.assign(raw(s,'Pat Example via Docusign <dse@docusign.example>',o.b||'Review document. Do not share this email',me),o.ts?{ts:o.ts}:{});
 const T=now-48*3600e3, needs=l=>{ctx.DD=l; return run('composeBrief_(DD,NOW,[])').needs}, req='Pat Example sent you Sam - Internship Offer via PandaDoc', don='"Sam - Internship Offer" document has been completed by all participants';
 let n=needs([pd(req,{ts:T})]); assert.equal(n.length,1); assert.equal(n[0].org,'Pat Example'); ctx.C=n[0]; assert(/sent you a document to sign/.test(run('needPara_(C,0,NOW)').html)); assert.equal(run('needPara_(C,0,NOW)').pen,'needs your signature'); assert(/signature/.test(run('rowLine_(C,NOW)')));
 assert.equal(needs([pd(req,{ts:T}),pd(don,{ts:T+3600e3,n:'PandaDoc'})]).length,0,'signed goes');
 assert.equal(needs([pd(req,{ts:T}),pd('"Sam - Bond Agreement" document has been completed by all participants',{ts:T+3600e3})]).length,1,'another document signed');
 assert.equal(needs([pd(req,{ts:T+7200e3}),pd(don,{ts:T})]).length,1,'sent again after signing');
 assert.equal(needs([pd(don,{ts:T})]).length,0); assert.equal(needs([pd('Complete your sign-in',{n:'PandaDoc'})]).length,0);
 for(const [a,c] of [['Complete with Docusign: Offer Letter.pdf','Completed: Complete with Docusign: Offer Letter.pdf'],['Please DocuSign: Offer Letter.pdf','Completed: Offer Letter.pdf'],['Pat Example has requested your signature on Offer Letter.pdf','You just signed Offer Letter.pdf'],['Signature requested on "Offer Letter"','"Offer Letter" is signed and filed'],['Please sign: Offer Letter','Voided: Offer Letter']]) {
  assert.equal(needs([ds(a,{ts:T})]).length,1,a); assert.equal(needs([ds(a,{ts:T}),ds(c,{ts:T+1e6})]).length,0,c); assert.equal(needs([ds(c,{ts:T,b:'Your offer letter is attached. Congratulations you are selected'})]).length,0,c); }
 // an offer to sign still reads as an offer, and crowded days don't push a signature out
 n=needs([ds('Complete with Docusign: Offer Letter.pdf',{ts:T,b:'We are pleased to offer you the role.'})]); assert.equal(n[0].kind,'offer');
 n=needs([pd(req,{ts:T}),...[1,2,3,4,5,6].map(k=>raw('Hello '+k,'Robin Doe <robin@acme.example>','Can you?',me))]); assert(n.length===5&&n.some(x=>/signature/.test(x.line)));
 // a shop can't fake its way in by subject alone
 assert.equal(needs([raw('Please sign up: Offer','Shop <hello@shop.example>','Sale. Unsubscribe',me)]).length,0);}
// career pages: one dead address must not stop the rest
{const keepS={...store}; const ok=u=>({getResponseCode:()=>200,getContentText:()=>JSON.stringify(/lever/.test(u)?[{text:"Design Associate",hostedUrl:'https://jobs.example.com/'+encodeURIComponent(u),categories:{location:'Springfield'}}]:{jobs:[{title:'Associate Product Manager',absolute_url:'https://jobs.example.com/'+encodeURIComponent(u),location:{name:'Springfield'}}]})});
 const dead=/deadco/; ctx.UrlFetchApp={fetchAll:rs=>{if(rs.some(r=>dead.test(r.url)))throw new Error('DNS error');return rs.map(r=>ok(r.url))},fetch:u=>{if(dead.test(u))throw new Error('DNS error');return ok(u)}};
 const old=JSON.stringify({at:now-9*3600e3,jobs:[J('Old','Old','Springfield','','')],total:1,far:0,exp:0,boards:1}); run('PropertiesService.getUserProperties()').setProperty(run('P.career'),old);
 const j=run('careerJobs_(PropertiesService.getUserProperties(),NOW)'); assert.equal(j.boards,run('WATCHLIST.length')-1); assert(j.length>=15&&!j.some(x=>x.org==='Old')); assert.equal(JSON.parse(store[run('P.career')]).at,now);
 ctx.UrlFetchApp={fetchAll:()=>{throw new Error('x')},fetch:()=>{throw new Error('x')}}; store[run('P.career')]=old; assert.equal(run('careerJobs_(PropertiesService.getUserProperties(),NOW)')[0].org,'Old');
 for(const k of Object.keys(store)) delete store[k]; Object.assign(store,keepS);}
// mails
const mail=(k,js)=>{ctx.PL=run(js); assert.equal(run('pingMail_(PL)'),'ok'); const m=sent.at(-1); assert(m.o.htmlBody,'fell back to plain: '+k); assert(/Sent by Iris/.test(m.t)&&/Sent by Iris/.test(m.o.htmlBody)); for(const c of m.o.htmlBody.matchAll(/cid:(\w+)/g)) assert(m.o.inlineImages[c[1]]); assert(m.o.htmlBody.length<60000); assert(!/<svg|<script|<style/.test(m.o.htmlBody)); out['m_'+k]=m.o.htmlBody.replace(/cid:(\w+)/g,(_,n)=>'data:image/png;base64,'+m.o.inlineImages[n].b.toString('base64')); console.log(k,'|',m.s,'|',m.t.replace(/\n/g,' / '),'|',m.o.htmlBody.length)};
const U="'https://script.google.com/macros/s/TEST/exec'";
mail('morning',`morningPlan_(B,${U},NOW)`); mail('clear',`morningPlan_(Q,${U},NOW)`); mail('clear0',`morningPlan_(Z,${U},NOW)`);
ctx.S=b.needs; const idx=o=>b.needs.findIndex(x=>x.org.includes(o));
mail('list',`pingPlan_(S[${idx('Halden')}],NOW)`); mail('d3',`pingPlan_(S[${idx('Corvid')}],NOW)`); mail('d24',`pingPlan_(S[${idx('Marrow')}],NOW+9.2*3600e3)`); mail('job','jobPings_(B.jobs)[0]');
ctx.O=N('offer',{org:'Halden Labs',subject:'Your offer letter from Halden Labs'}); mail('offer','pingPlan_(O,NOW)'); run('setupPings()'); {const m=sent.at(-1); out.m_test=m.o.htmlBody.replace(/cid:(\w+)/g,(_,n)=>'data:image/png;base64,'+m.o.inlineImages[n].b.toString('base64'));}
// if the art is missing the words still go
ctx.PL=run('pingPlan_(O,NOW)'); run('var _a=LETTER_ART; LETTER_ART=null'); assert.equal(run('pingMail_(PL)'),'ok'); assert(!sent.at(-1).o.htmlBody); run('LETTER_ART=_a');
{const keep=JSON.stringify(store); run('sendTestLetter()'); const m=sent.at(-1); assert(/^Test: /.test(m.s)&&m.o.htmlBody&&m.to==='me@example.com'); assert.equal(JSON.stringify(store),keep);}
// one ping each, never twice
delete store['iris2.pinged']; sent.length=0; VD.now=()=>now+1000; run('sendPingsFor_(B,NOW)'); const c1=sent.length; run('sendPingsFor_(B,NOW)'); run('sendPingsFor_(B,NOW)'); console.log('pings per run',c1,'total',sent.length, sent.map(x=>x.s)); assert(c1<=3); assert.equal(new Set(sent.map(x=>x.s)).size,sent.length);
// other time zones keep the hour that was written, summer time included
for(const z of ['Etc/UTC','America/New_York','Asia/Kolkata']) {ZONE=z; run('TZ_MS={}'); for(const [d,m] of [['5 January 2027','Jan'],['5 July 2027','Jul']]) {ctx.TT='Register before '+d+', 5:00 PM'; const w=run('findDates_(TT,NOW)[0].ts'); assert.equal(D(new Date(w),'d MMM h:mm a'),'5 '+m+' 5:00 PM',z);} }
if(process.env.OUT) fs.writeFileSync(process.env.OUT,JSON.stringify(out)); console.log('ALL OK');
