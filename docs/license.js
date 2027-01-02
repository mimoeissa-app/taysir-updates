/* Al-Taysir — تفعيل النسخة بكود مربوط بالجهاز (من غير إنترنت) */
(function(){
'use strict';
var APP=window.APP;

/* ================= SHA-256 + HMAC (تنفيذ داخلي، من غير أي مكتبة) ================= */
var K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];

function utf8Bytes(str){
  var s=unescape(encodeURIComponent(String(str||''))), out=[], i;
  for(i=0;i<s.length;i++) out.push(s.charCodeAt(i)&0xff);
  return out;
}
function sha256Words(bytes){
  var H=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  var l=bytes.length, bl=l*8, msg=bytes.slice();
  msg.push(0x80);
  while(msg.length%64!==56) msg.push(0);
  var hi=Math.floor(bl/4294967296), lo=bl>>>0;
  msg.push((hi>>>24)&255,(hi>>>16)&255,(hi>>>8)&255,hi&255,(lo>>>24)&255,(lo>>>16)&255,(lo>>>8)&255,lo&255);
  var w=new Array(64), i, j;
  for(i=0;i<msg.length;i+=64){
    for(j=0;j<16;j++) w[j]=((msg[i+j*4]<<24)|(msg[i+j*4+1]<<16)|(msg[i+j*4+2]<<8)|msg[i+j*4+3])|0;
    for(j=16;j<64;j++){
      var a1=w[j-15], b1=w[j-2];
      var s0=((a1>>>7)|(a1<<25))^((a1>>>18)|(a1<<14))^(a1>>>3);
      var s1=((b1>>>17)|(b1<<15))^((b1>>>19)|(b1<<13))^(b1>>>10);
      w[j]=(w[j-16]+s0+w[j-7]+s1)|0;
    }
    var a=H[0],b=H[1],c=H[2],d=H[3],e=H[4],f=H[5],g=H[6],h=H[7];
    for(j=0;j<64;j++){
      var S1=((e>>>6)|(e<<26))^((e>>>11)|(e<<21))^((e>>>25)|(e<<7));
      var ch=(e&f)^((~e)&g);
      var t1=(h+S1+ch+K[j]+w[j])|0;
      var S0=((a>>>2)|(a<<30))^((a>>>13)|(a<<19))^((a>>>22)|(a<<10));
      var maj=(a&b)^(a&c)^(b&c);
      var t2=(S0+maj)|0;
      h=g; g=f; f=e; e=(d+t1)|0; d=c; c=b; b=a; a=(t1+t2)|0;
    }
    H[0]=(H[0]+a)|0; H[1]=(H[1]+b)|0; H[2]=(H[2]+c)|0; H[3]=(H[3]+d)|0;
    H[4]=(H[4]+e)|0; H[5]=(H[5]+f)|0; H[6]=(H[6]+g)|0; H[7]=(H[7]+h)|0;
  }
  return H;
}
function toHex(words){
  var s='', i;
  for(i=0;i<words.length;i++){
    var v=words[i]>>>0;
    s+=('00000000'+v.toString(16)).slice(-8);
  }
  return s;
}
function sha256Hex(str){ return toHex(sha256Words(utf8Bytes(str))); }
function wordsToBytes(H){
  var out=[], i, v;
  for(i=0;i<H.length;i++){
    v=H[i]>>>0;
    out.push((v>>>24)&255,(v>>>16)&255,(v>>>8)&255,v&255);
  }
  return out;
}
function hmacSha256Hex(key,msg){
  var kb=utf8Bytes(key);
  if(kb.length>64){ kb=wordsToBytes(sha256Words(utf8Bytes(key))); }
  while(kb.length<64) kb.push(0);
  var o=[], i=[], b;
  for(b=0;b<64;b++){ o.push(kb[b]^0x5c); i.push(kb[b]^0x36); }
  var inner=wordsToBytes(sha256Words(i.concat(utf8Bytes(msg))));
  return toHex(sha256Words(o.concat(inner)));
}
APP._sha256Hex=sha256Hex;
APP._hmacHex=hmacSha256Hex;

/* ================= مفتاح التوليد ================= */

/* رقم الجهاز: بيتقرا من AndroidStore.deviceId (رقم أندرويد الثابت اللي بيفضل مع نفس توقيع
   التطبيق حتى بعد إعادة التثبيت أو مسح بيانات التطبيق). الدالة موجودة على الجسر المسمّى
   AndroidStore، مش A — وده كان سبب إن التطبيق كان بيستخدم رقم عشوائي في تخزين الويب.
   الرقم العشوائي بقى احتياطي للويب بس (لما الجسر مش موجود). */
APP.licDeviceId=function(){
  var id='';
  try{ if(window.AndroidStore && AndroidStore.deviceId) id=String(AndroidStore.deviceId()||''); }catch(e){ id=''; }
  if(!id){ try{ if(window.A && A.deviceId) id=String(A.deviceId()||''); }catch(e){ id=''; } }
  id=String(id||'').trim();
  if(id.length>=6) return id;                      /* رقم أندرويد حقيقي */
  try{
    id=localStorage.getItem('taysir_dev')||'';
    if(!id){ id='web-'+Math.random().toString(36).slice(2,10)+Date.now().toString(36); localStorage.setItem('taysir_dev',id); }
  }catch(e){ id='web-fixed'; }
  return id;
};
/* ===== التفعيل بالتوقيع (مفتاح عام جوه التطبيق، مفتاح خاص بره) =====
   الكود = توقيع ECDSA P-256 على رقم الجهاز، بصيغة base64url وممكن يتكتب معاه TAYSIR2.
   التطبيق معاه المفتاح العام بس، فمفيش أي طريقة إن حد يطلّع كود من الملفات. */
var LIC_PUB={crv:'P-256',kty:'EC',x:'I3evSCsv_0pyg6oJG1l1ITIAMacxWN1Zn7Uc7I15utA',y:'KLFWGZRkcGMH9A2im6kBj6KJeoucPrRDZ10NKG2QFqg'};
var LIC_PREFIX='TAYSIR2';
/* حمولة الكود الخاص: توقيع على نص ثابت بدل رقم الجهاز — بيفتح أي جهاز، ومش مربوط برقم */
var LIC_MASTER='MASTER';
function b64urlToBytes(t){
  t=String(t||'').replace(/-/g,'+').replace(/_/g,'/');
  while(t.length%4) t+='=';
  var bin=atob(t), out=new Uint8Array(bin.length), i;
  for(i=0;i<bin.length;i++) out[i]=bin.charCodeAt(i);
  return out;
}
APP.licNormCode=function(s){
  return String(s==null?'':s).replace(/\s+/g,'').replace(/^TAYSIR2[.:\-]?/i,'');
};
/* بيرجّع Promise<boolean> — التوقيع بيتأكد على رقم الجهاز نفسه */
APP.licWhy='';
/* اسم المتصفح وإصداره + هل التحقق الآمن متاح — بيظهر سطر صغير في شاشة التفعيل */
APP.uaShort=function(){
  try{
    var u=navigator.userAgent||'', m='';
    if(/Edg\//.test(u)) m='Edge '+((u.match(/Edg\/(\d+)/)||[])[1]||'');
    else if(/OPR\//.test(u)) m='Opera '+((u.match(/OPR\/(\d+)/)||[])[1]||'');
    else if(/Chrome\//.test(u)) m='Chrome '+((u.match(/Chrome\/(\d+)/)||[])[1]||'');
    else if(/Firefox\//.test(u)) m='Firefox '+((u.match(/Firefox\/(\d+)/)||[])[1]||'');
    else if(/Version\//.test(u)) m='Safari '+((u.match(/Version\/(\d+)/)||[])[1]||'');
    else m=((u.split(' ')[0]||'')||'متصفح غير معروف');
    return m+' · '+(window.isSecureContext?'اتصال آمن':'اتصال غير آمن')+' · '+((window.crypto&&crypto.subtle)?'تحقق آمن متاح':'تحقق آمن غير متاح');
  }catch(e){ return ''; }
};
APP.licVerify=function(device, codeText){
  APP.licWhy='';
  try{
    var raw=APP.licNormCode(codeText);
    var sig=b64urlToBytes(raw);
    if(sig.length!==64){ APP.licWhy='طول الكود مش مطابق: فيه '+raw.length+' حرف بعد TAYSIR2 والمفروض 86'; return Promise.resolve(false); }
    if(!(window.crypto&&crypto.subtle)){ APP.licWhy='المتصفح ده مش بيدعم التحقق الآمن (crypto.subtle) اللي التفعيل محتاجه — افتح من Chrome أو Edge حديث، أو من لينك https'; return Promise.resolve(false); }
    var data=new TextEncoder().encode(String(device||'').trim());
    return crypto.subtle.importKey('jwk',LIC_PUB,{name:'ECDSA',namedCurve:'P-256'},false,['verify'])
      .then(function(k){ return crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},k,sig,data); })
      .then(function(ok){ if(!ok) APP.licWhy='التوقيع مش مطابق لرقم الجهاز ده'; return !!ok; })
      .catch(function(e){ APP.licWhy='التحقق وقف بخطأ: '+((e&&e.message)||'غير معروف'); return false; });
  }catch(e){ APP.licWhy='الكود مش مقروء: '+((e&&e.message)||'غير معروف'); return Promise.resolve(false); }
};
/* توافق: أي حاجة قديمة بتنادي licCodeFor مش هتشتغل — بنرجّع '' بدل ما تكسر */
APP.licCodeFor=function(){ return ''; };
APP.licNorm=function(s){ return APP.licNormCode(s); };
APP.licEntry=function(){ return (APP.db && APP.db.settings && APP.db.settings.license)||null; };

/* فترة التجربة (من ٥.٢٩): أي جهاز جديد غير مفعّل بيفتح على تجربة ٧ أيام من أول تشغيل،
   ومربوطة بالجهاز (لو النسخة اتنقلت لجهاز تاني التجربة مش بتتنقل معاها).
   الأجهزة القديمة اللي تجربتها خلصت يوم ٣١ ديسمبر ٢٠٢٦ بتفضل منتهية — مش بتتجدد.
   الجهاز المفعّل بكود صالح أو اللي عليه بيانات (grandfather) مش بيتأثر بأي حاجة من دي. */
var TRIAL_END='2026-12-31';
var TRIAL_DAYS=7;
APP.licTrialDays=function(){
  var t=((APP.db&&APP.db.settings)||{}).licTrial;
  return (t && t.v===2) ? TRIAL_DAYS : 0;
};
APP.licTrialEndDate=function(){
  var s=(APP.db&&APP.db.settings)||{}, t=s.licTrial;
  if(!t || !t.start) return '';
  return t.end || TRIAL_END;
};
/* نص جاهز للشاشات: «التجربة تنتهي 31 ديسمبر 2026» */
APP.licTrialLabel=function(){
  var e=APP.licTrialEndDate();
  if(!e) return '';
  var p=e.split('-');
  return 'التجربة تنتهي '+(+p[2])+' '+APP.monthName(p[0]+'-'+p[1]);
};
function daysBetween(a,b){
  var x=new Date(a+'T00:00:00Z').getTime(), y=new Date(b+'T00:00:00Z').getTime();
  if(!isFinite(x)||!isFinite(y)) return 0;
  return Math.floor((y-x)/86400000);
}
APP.licStartTrial=function(){
  try{
    var s=APP.db.settings||{};
    /* تجربة موجودة أصلاً (حتى لو منتهية) — مفيش تجديد تلقائي */
    if(s.licTrial && s.licTrial.start) return s.licTrial;
    var end=APP.iso(new Date(Date.now()+TRIAL_DAYS*86400000));
    s.licTrial={start:APP.today(), last:APP.today(), days:TRIAL_DAYS, v:2, end:end, dev:APP.licDeviceId()};
    APP.save();
    return s.licTrial;
  }catch(e){ return null; }
};
APP.licTrialLeft=function(){
  /* الترخيص الدائم بيلغي أي كلام عن التجربة — الحساب بيتبع الترخيص الفعلي مش تاريخ التثبيت */
  if(APP.licCode()) return 0;
  var s=(APP.db&&APP.db.settings)||{};
  var t=s.licTrial;
  if(!t || !t.start) return 0;
  var today=APP.today();
  if(!t.last || today>t.last){ t.last=today; APP.save(); }
  if(t.v===2 && t.end){
    /* تجربة ٧ أيام مربوطة بالجهاز */
    try{ if(t.dev && String(t.dev)!==String(APP.licDeviceId())) return 0; }catch(e){}
    var l2 = daysBetween(today,t.end)+1;
    return l2>0 ? Math.min(l2,TRIAL_DAYS) : 0;
  }
  /* الأجهزة القديمة: النهاية الثابتة 31 ديسمبر 2026 — منتهية وخلاص، مش بتتجدد */
  var left = (today<=TRIAL_END) ? (daysBetween(today,TRIAL_END)+1) : 0;
  return left>0?left:0;
};
/* الترخيص صالح لو مربوط بالجهاز الحالي، والكود بتاعه كود حقيقي:
   - كود متولّد للجهاز ده، أو
   - كود اترحّل من رقم جهاز قديم (codeDevice) — الترحيل بيحصل مرة واحدة وقت التحديث. */
function licValid(L){
  if(!L) return '';
  if(L.grandfathered===true){
    var d0=APP.licDeviceId();
    return (d0 && L.device===d0) ? 'grandfathered' : '';
  }
  /* الترخيص الخاص: مش مربوط برقم جهاز، وصالح على أي جهاز */
  if(L.master===true && L.sig===true && L.code) return L.code;
  var dev=APP.licDeviceId();
  if(!dev || L.device!==dev) return '';
  if(L.sig===true && L.code) return L.code;        /* اتأكد بالتوقيع وقت التفعيل، وبيتعاد التأكد عند كل فتح */
  return '';
}
function validGrandfather(L){ return licValid(L)==='grandfathered'; }
function validLegacyCode(L){ var v=licValid(L); return !!v && v!=='grandfathered'; }
APP.licCode=function(){
  var v=licValid(APP.licEntry());
  return v;
};
/* هل الترخيص الحالي «ترخيص خاص» (مش كود جهاز)؟ */
APP.licMaster=function(){
  var L=APP.licEntry();
  if(!L || L.master!==true) return false;
  return licValid(L)!=='';
};
/* ترخيص محفوظ بس مش صالح على الجهاز ده (مربوط بجهاز تاني) — بنعرضه للمستخدم بدل ما نسكت */
APP.licStale=function(){
  var L=APP.licEntry();
  if(!L) return null;
  return licValid(L)? null : L;
};
/* ترحيل مرة واحدة: أي ترخيص شغال مربوط برقم جهاز قديم بيتحوّل لرقم أندرويد الحقيقي في السكوت.
   بنقبل الترحيل لو الترخيص حقيقي: كود بيتطابق مع الرقم القديم، أو ترخيص قديم (grandfathered)
   والجهاز عليه بيانات. بنسجّل العملية في settings.licenseRebound للمراجعة. */
APP.licMigrate=function(){
  try{
    var s=(APP.db&&APP.db.settings)||null; if(!s) return null;
    var L=s.license; if(!L) return null;
    if(L.master===true) return null;          /* الترخيص الخاص مش مربوط بجهاز، مفيش حاجة تترحّل */
    var dev=APP.licDeviceId(); if(!dev) return null;
    if(L.device===dev) return null;
    var oldDev=String(L.device||'');
    /* ما ننقلش ترخيص مربوط برقم حقيقي إلى رقم احتياطي (web-) لو الجسر رجّع فاضي لحظة الفحص */
    if(/^web-/.test(dev) && oldDev && !/^web-/.test(oldDev)) return null;
    var codeOk=(L.sig===true && !!L.code);   /* الترخيص الموقّع بيتنقل مع الجهاز */
    var d=APP.db||{};
    var hasData=((d.customers||[]).length+(d.contracts||[]).length+(d.payments||[]).length)>0;
    if(L.grandfathered===true ? hasData : codeOk){
      L.device=dev;
      if(L.code && !L.codeDevice) L.codeDevice=oldDev;
      s.licenseRebound={from:oldDev, to:dev, at:new Date().toISOString(),
        kind:(L.grandfathered===true?'grandfathered':'code')};
      delete s.licenseStale;
      APP.save();
      if(APP.audit) APP.audit('ترحيل الترخيص','الترخيص اتنقل من رقم '+oldDev+' إلى '+dev);
      return s.licenseRebound;
    }
    s.licenseStale={device:oldDev, hasCode:!!L.code, at:new Date().toISOString()};
    APP.save();
    return null;
  }catch(e){ return null; }
};
/* إعادة تأكيد التوقيع عند الفتح — لو الترخيص متلاعب فيه بيتشال ويرجع لشاشة التفعيل */
APP.licRecheck=function(){
  var L=APP.licEntry();
  if(!L || L.sig!==true) return Promise.resolve(true);
  var payload=(L.master===true) ? LIC_MASTER : L.device;
  return APP.licVerify(payload, L.code).then(function(ok){
    if(!ok){ try{ delete APP.db.settings.license; APP.save(); }catch(e){} }
    return ok;
  }).catch(function(){ return true; });
};
APP.isActivated=function(){ return !!APP.licCode()||APP.licTrialLeft()>0; };
/* أي جهاز عليه بيانات قديمة من قبل التفعيل بيفضل شغال — عشان التحديث مايقفلش حد بره تطبيقه */
APP.grandfather=function(){
  try{
    if(APP.isActivated()) return false;
    var d=APP.db||{};
    var s=d.settings||{};
    if(s.license||s.restoredData||(s.licTrial&&s.licTrial.start)) return false;
    var n=(d.customers||[]).length+(d.contracts||[]).length+(d.payments||[]).length;
    if(n<=0) return false;
    d.settings.license={grandfathered:true, at:new Date().toISOString(), device:APP.licDeviceId()};
    APP.save();
    return true;
  }catch(e){ return false; }
};
/* Release policy: only for new entry of legacy codes. Previously valid local activations stay usable. */
var LEGACY_CODE_ENTRY_ENABLED=true;
/* بيرجّع Promise<boolean> */
APP.activate=function(input){
  if(!LEGACY_CODE_ENTRY_ENABLED) return Promise.resolve(false);
  var dev=APP.licDeviceId(), code=APP.licNormCode(input);
  if(!code) return Promise.resolve(false);
  return APP.licVerify(dev, code).then(function(ok){
    if(ok) return {master:false};
    var whyDev=APP.licWhy;
    return APP.licVerify(LIC_MASTER, code).then(function(okM){
      if(okM) return {master:true};
      APP.licWhy=whyDev || APP.licWhy;
      return null;
    });
  }).then(function(res){
    if(!res) return false;
    APP.db.settings.license=(res.master
      ? {sig:true, master:true, code:code, at:new Date().toISOString()}
      : {sig:true, code:code, device:dev, at:new Date().toISOString()});
    try{ if(APP.db.settings.licenseStale) delete APP.db.settings.licenseStale; }catch(e){}
    try{ APP.save(); }
    catch(e){ APP.licWhy='مش قادر أحفظ الترخيص على الجهاز: '+((e&&e.message)||'الذاكرة ممتلئة أو المتصفح مانع الحفظ'); return false; }
    if(APP.audit) APP.audit('تفعيل النسخة','اتفعّل التطبيق على الجهاز ده');
    return true;
  });
};
APP.activateSubmit=function(){
  var el=document.getElementById('lic-code');
  var v=el?(el.value||''):'';
  var btn=document.getElementById('lic-go');
  if(btn){ btn.disabled=true; btn.textContent='بنتأكد…'; }
  function done(ok){
    if(btn){ btn.disabled=false; btn.textContent='تفعيل'; }
    if(ok){ APP.toast('اتفعّل — أهلاً بيك'); APP.go('#/home'); APP.route(); }
    else {
      var w=document.getElementById('lic-err'), why=String(APP.licWhy||'');
      var msg=why ? ('مش قادر أفعّل: '+why) : ('الكود مش صح لرقم الجهاز ده: '+APP.licDeviceId()+' — راجع الكود اللي اتبعتلك، أو ابعت رقم الجهاز ده تاني.');
      if(w) w.textContent=msg;
      APP.toast(why ? ('التفعيل ما تمش: '+why) : 'الكود مش صح لرقم الجهاز ده');
    }
  }
  try{
    var r=APP.activate(v);
    if(r && typeof r.then==='function') r.then(done).catch(function(){ done(false); });
    else done(!!r);
  }catch(e){ done(false); }
};
var ACTIVATE_WHATSAPP_LINK="https://wa.me/201000742920?text=%D9%85%D8%B1%D8%AD%D8%A8%D9%8B%D8%A7%D8%8C+%D8%B9%D8%A7%D9%8A%D8%B2+%D8%A3%D9%81%D8%B9%D9%91%D9%84+%D8%AA%D8%B7%D8%A8%D9%8A%D9%82+%D8%A7%D9%84%D8%AA%D9%8A%D8%B3%D9%8A%D8%B1.+%D8%B1%D9%82%D9%85+%D8%A7%D9%84%D8%AC%D9%87%D8%A7%D8%B2%3A+TAYSIRDEVICEPLACEHOLDER";
APP.VIEWS.activate=function(){
  var dev=APP.licDeviceId(), tl=APP.licTrialLeft();
  var h='<div class="scroll lic-wrap"><main class="lic-page" aria-label="تفعيل التيسير">'+
    '<div class="lic-brand"><img src="logo.png" alt="التيسير للتقسيط"></div>'+
    '<div class="lic-pill">'+(APP.licCode()?'التطبيق مفعّل على الجهاز ده':(tl?(APP.licTrialLabel()+' — باقي '+tl+' يوم'):'فترة التجربة انتهت'))+'</div>'+
    '<h1>تفعيل التيسير</h1><p class="lic-lead">التفعيل مدى الحياة على جهاز واحد، والدفع مرة واحدة.</p>'+
    (APP.licStale()?('<div class="card lic-card" style="border-color:#EFE3C8;background:#FBF7EC"><strong style="color:#7A5B14">ترخيصك مربوط بجهاز تاني</strong><p style="font-size:11.5px;line-height:1.8;margin:6px 0 0;color:#3E4C43">فيه ترخيص محفوظ على الجهاز ده، بس مسجّل على رقم جهاز مختلف، عشان كده مش شغال. رقم الجهاز الحالي فوق — ابعتهولي وأنا أطلّعلك كود يشتغل عليه، وبياناتك مش هتتأثر.</p></div>'):'')+
    '<div class="card lic-card lic-device"><label for="lic-dev">رقم الجهاز</label>'+
      '<input id="lic-dev" readonly value="'+APP.esc(dev)+'" dir="ltr">'+
      '<button class="btn ghost lic-copy" onclick="APP.licCopyDev()">نسخ رقم الجهاز</button></div>'+
    '<button class="btn lic-wa" onclick="APP.licWhatsApp()">تواصل لتفعيل التطبيق (واتساب)</button>'+
    '<p class="lic-wa-hint">الرسالة جاهزة، وإنت اللي بتبعتها.</p>'+
    '<form class="card lic-card lic-form" onsubmit="APP.activateSubmit(); return false">'+
      '<label for="lic-code">كود التفعيل</label><div class="inp">'+
      '<input id="lic-code" dir="ltr" placeholder="الصق الكود اللي وصلك" autocomplete="off" autocapitalize="off" spellcheck="false" oninput="APP.licErrClear()"></div>'+
      '<div id="lic-err" role="status" aria-live="polite"></div><button class="btn" id="lic-go" type="submit">تفعيل</button></form>'+
    '<aside class="lic-safe"><span class="lic-check" aria-hidden="true">✓</span><div><strong>بياناتك ملكك وتقدر تصدّرها في أي وقت.</strong><p>بعد انتهاء التجربة، كل بياناتك بتفضل محفوظة ومش بتتمسح.</p></div></aside>'+
    '<button class="btn ghost lic-export" onclick="APP.licExportData()">تصدير بياناتي</button>'+
    (tl?'<button class="btn ghost lic-continue" onclick="APP.licContinue()">أكمل التجربة</button>':'')+
    '<div id="lic-env" style="text-align:center;font-size:10px;color:#9AA69D;margin-top:10px;direction:ltr"></div></main></div>';
  APP.render(h,null);
  try{ var envEl=document.getElementById('lic-env'); if(envEl) envEl.textContent=APP.uaShort(); }catch(e){}
};
APP.licExportData=function(){
  try{
    var sheets=APP.allDataSheets(true);
    APP.exportSheets(sheets,'Taysir-بياناتي-'+APP.today()+'.xlsx');
  }catch(e){ APP.toast('ملف البيانات ما اتجهزش. جرّب تصدّره تاني.'); }
};
APP.licContinue=function(){ APP.go('#/home'); };
APP.licErrClear=function(){ var w=document.getElementById('lic-err'); if(w) w.textContent=''; };
APP.licCopyDev=function(){
  var val=APP.licDeviceId();
  function done(){ APP.toast('تم نسخ رقم الجهاز'); }
  function fallback(){
    var inp=document.getElementById('lic-dev');
    if(!inp) return;
    inp.focus(); inp.select(); inp.setSelectionRange(0,inp.value.length);
    try{ if(document.execCommand('copy')){ done(); return; } }catch(e){}
    APP.toast('رقم الجهاز متحدد. اختار «نسخ».');
  }
  try{ if(window.A && A.copyActivationDeviceId){ A.copyActivationDeviceId(val); done(); return; } }catch(e){}
  if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(val).then(done,fallback); } else fallback();
};
APP.licWhatsApp=function(){
  var url=ACTIVATE_WHATSAPP_LINK.replace('TAYSIRDEVICEPLACEHOLDER',encodeURIComponent(APP.licDeviceId()));
  try{ if(window.A && A.openUrl){ A.openUrl(url); return; } }catch(e){}
  window.location.assign(url);
};
})();
