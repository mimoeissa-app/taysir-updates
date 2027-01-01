/* Al-Taysir — استرجاع آمن: نسخة أمان + فحص جاف + شاشة مراجعة + دمج محترم للسنوات المقفولة
   كل حاجة هنا بتشتغل على نسخة في الذاكرة الأول، ومفيش أي كتابة على بيانات التطبيق
   ولا على المرفقات قبل موافقة المستخدم. */
(function(){
'use strict';
var APP=window.APP;

var TYPES=[
  ['customers','عملاء'],['contracts','عقود'],['payments','دفعات'],['promises','وعود'],
  ['expenses','مصروفات'],['withdrawals','مسحوبات'],['partners','مساهمين'],
  ['cashMoves','حركات خزنة'],['settlements','تسويات']
];
var SINGLE={customers:'عميل',contracts:'عقد',payments:'دفعة',promises:'وعد',expenses:'مصروف',
  withdrawals:'مسحوب',partners:'مساهم',cashMoves:'حركة خزنة',settlements:'تسوية'};
function label(t){ return SINGLE[t]||t; }
function yearOfDate(s){ return +String(s||'').slice(0,4)||0; }

/* ---------- ١) حساب أرقام مجموعة بيانات بنفس محرك التطبيق ---------- */
APP.dbMoney=function(db){
  var real=APP.db, out={customers:0,contracts:0,payments:0,paid:0,remaining:0,credit:0,overdue:0};
  try{
    APP.db=db;
    out.customers=(db.customers||[]).length;
    out.contracts=(db.contracts||[]).length;
    out.payments=(db.payments||[]).length;
    (db.contracts||[]).forEach(function(k){
      try{
        var st=APP.contractState(k);
        out.paid=APP.round2(out.paid+st.paid);
        out.remaining=APP.round2(out.remaining+st.balance);
        out.credit=APP.round2(out.credit+(st.credit||0));
        out.overdue=APP.round2(out.overdue+st.overdueAmt);
      }catch(e){}
    });
  } finally { APP.db=real; }
  return out;
};

/* ---------- ٢) الفرق بين اللي على الجهاز واللي في الملف ---------- */
function diffOf(cur, inc){
  var out={};
  TYPES.forEach(function(t){
    var key=t[0], have=Object.create(null);
    (cur[key]||[]).forEach(function(x){ if(x&&x.id) have[x.id]=x; });
    var row={label:t[1], incoming:(inc[key]||[]).length, current:(cur[key]||[]).length, neu:0, same:0, changed:0, changedIds:[]};
    (inc[key]||[]).forEach(function(x){
      if(!x||!x.id) return;
      var old=have[x.id];
      if(!old){ row.neu++; return; }
      if(JSON.stringify(old)===JSON.stringify(x)){ row.same++; return; }
      row.changed++;
      if(row.changedIds.length<40) row.changedIds.push(x.id);
    });
    out[key]=row;
  });
  return out;
}
/* الحركات اللي جوه سنة مقفولة واللي فعلاً هتتغيّر (جديدة أو معدّلة) — المطابق مش بيتحسب */
function lockedHits(cur, inc){
  var locked=Object.create(null);
  ((cur.settings&&cur.settings.lockedYears)||[]).forEach(function(y){ locked[+y]=1; });
  var out={count:0, samples:[]};
  function hit(list, curList, what, dateOf, amountOf){
    var have=Object.create(null);
    (curList||[]).forEach(function(x){ if(x&&x.id) have[x.id]=x; });
    (list||[]).forEach(function(rec){
      if(!rec||!rec.id) return;
      var date=dateOf(rec), y=yearOfDate(date);
      if(!y || !locked[y]) return;
      var old=have[rec.id];
      if(old && JSON.stringify(old)===JSON.stringify(rec)) return;
      out.count++;
      if(out.samples.length<6) out.samples.push(what+' '+APP.money(amountOf(rec))+' — '+APP.fmtDate(date));
    });
  }
  hit(inc.payments, cur.payments, 'دفعة', function(p){ return p.date; }, function(p){ return p.amount; });
  hit(inc.contracts, cur.contracts, 'عقد', function(k){ return APP.regDateOf(k); }, function(k){ return k.total; });
  hit(inc.expenses, cur.expenses, 'مصروف', function(e){ return e.date; }, function(e){ return e.amount; });
  hit(inc.withdrawals, cur.withdrawals, 'مسحوب', function(w){ return w.date; }, function(w){ return w.amount; });
  hit(inc.cashMoves, cur.cashMoves, 'حركة خزنة', function(c){ return c.date; }, function(c){ return c.amount; });
  hit(inc.settlements, cur.settlements, 'تسوية', function(x){ return x.date; }, function(x){ return x.amount; });
  return out;
}
function orphans(cur, inc){
  var contracts=Object.create(null), customers=Object.create(null);
  (cur.contracts||[]).forEach(function(k){ contracts[k.id]=1; });
  (inc.contracts||[]).forEach(function(k){ contracts[k.id]=1; });
  (cur.customers||[]).forEach(function(c){ customers[c.id]=1; });
  (inc.customers||[]).forEach(function(c){ customers[c.id]=1; });
  var pay=0, con=0;
  (inc.payments||[]).forEach(function(p){ if(!contracts[p.contractId]) pay++; });
  (inc.contracts||[]).forEach(function(k){ if(!customers[k.customerId]) con++; });
  return {payments:pay, contracts:con};
}
function unionLocks(cur, inc){
  var out=[];
  function add(a){ (a||[]).forEach(function(y){ y=+y; if(y && out.indexOf(y)<0) out.push(y); }); }
  add(cur.settings&&cur.settings.lockedYears);
  add(inc.settings&&inc.settings.lockedYears);
  out.sort();
  return out;
}

/* ---------- ٣) محرك الدمج الآمن ---------- */
/* بيضيف الجديد بس. بيمنع أي سجل بتاريخ داخل سنة مقفولة، وبيرفض السجلات اليتيمة،
   وبيعرض التعارضات بدل ما يعدّيها. مش بيمسح ولا بيعدّل أي حاجة موجودة. */
APP.mergeInto=function(base, inc){
  var out=JSON.parse(JSON.stringify(base));
  var locked=Object.create(null);
  ((out.settings&&out.settings.lockedYears)||[]).forEach(function(y){ locked[+y]=1; });
  var stats={added:{}, conflicts:[], rejected:[], same:0};
  var exist={}, have={};
  TYPES.forEach(function(t){ exist[t[0]]=Object.create(null); have[t[0]]=Object.create(null); });
  TYPES.forEach(function(t){
    (out[t[0]]||[]).forEach(function(x){ if(x&&x.id) exist[t[0]][x.id]=x; });
    (inc[t[0]]||[]).forEach(function(x){ if(x&&x.id) have[t[0]][x.id]=1; });
  });
  TYPES.forEach(function(t){
    var key=t[0];
    (inc[key]||[]).forEach(function(rec){
      if(!rec||!rec.id){ stats.rejected.push({type:key, what:label(key), reason:'من غير معرّف'}); return; }
      var cur=exist[key][rec.id];
      if(cur){
        if(JSON.stringify(cur)===JSON.stringify(rec)) stats.same++;
        else stats.conflicts.push({type:key, what:label(key), id:rec.id, name:rec.name||rec.item||''});
        return;
      }
      var date=(key==='contracts')?APP.regDateOf(rec):(key==='customers'||key==='partners')?'':rec.date;
      if(date && locked[yearOfDate(date)]){
        stats.rejected.push({type:key, what:label(key), reason:'سنة '+yearOfDate(date)+' مقفولة', date:date});
        return;
      }
      if(key==='payments' && !exist.contracts[rec.contractId]){
        stats.rejected.push({type:key, what:label(key), reason:'العقد مش موجود على الجهاز', date:rec.date});
        return;
      }
      if(key==='contracts' && !exist.customers[rec.customerId]){
        stats.rejected.push({type:key, what:label(key), reason:'العميل مش موجود على الجهاز', date:rec.date});
        return;
      }
      if(!Array.isArray(out[key])) out[key]=[];
      out[key].push(rec);
      exist[key][rec.id]=rec;
      stats.added[key]=(stats.added[key]||0)+1;
    });
  });
  out.settings=Object.assign({}, out.settings||{});
  out.settings.restoredData=true;
  return {db:out, stats:stats};
};
/* التوافق مع النداء القديم */
APP.mergeDb=function(incoming){
  var d=incoming&&(incoming.db||incoming)||{};
  var r=APP.mergeInto(APP.db, d);
  APP.db=r.db;
  var st=r.stats.added;
  return {customers:st.customers||0, contracts:st.contracts||0, payments:st.payments||0,
          promises:st.promises||0, conflicts:r.stats.conflicts.length,
          rejected:r.stats.rejected.length, stats:r.stats};
};

/* ---------- ٤) نسخة الأمان على الجهاز ---------- */
/* بتتكتب في مساحة التطبيق الخاصة، وبتتقري تاني بعد الكتابة للتأكد إنها سليمة.
   لو مفيش جسر أندرويد، بنحفظها محليًا في مخزن التطبيق ونأكدها برضه. */
APP.safetySave=function(why){
  var json=APP.backupJson(), id=null, where='';
  try{
    if(window.A && A.saveSafety){ id=A.saveSafety(json, why||''); if(id) where='app'; }
  }catch(e){ id=null; }
  if(!id){
    try{
      var ring=JSON.parse(localStorage.getItem('taysir_safety')||'[]');
      id='s'+Date.now();
      ring.push({id:id, at:new Date().toISOString(), why:why||'', size:json.length, json:json});
      while(ring.length>3) ring.shift();
      localStorage.setItem('taysir_safety', JSON.stringify(ring));
      var chk=(JSON.parse(localStorage.getItem('taysir_safety')||'[]')||[]).filter(function(x){ return x.id===id; })[0];
      if(!chk || +chk.size!==json.length || chk.json!==json){ id=null; } else { where='local'; }
    }catch(e){ id=null; }
  }
  if(!id) return null;
  var files=0;
  try{ if(window.A && A.copyAttachmentsToSafety) files=+A.copyAttachmentsToSafety(id)||0; }catch(e){ files=0; }
  return {id:id, where:where, size:json.length, files:files};
};
APP.safetyItems=function(){
  var out=null;
  try{ if(window.A && A.listSafety){ var s=A.listSafety(); if(s) out=JSON.parse(s); } }catch(e){ out=null; }
  if(out && out.length){ out.forEach(function(x){ x.where='app'; }); return out; }
  try{
    out=JSON.parse(localStorage.getItem('taysir_safety')||'[]').map(function(x){
      return {id:x.id, at:x.at, why:x.why||'', size:x.size, where:'local'};
    });
  }catch(e){ out=[]; }
  return out||[];
};
APP.safetyRead=function(id){
  try{ if(window.A && A.readSafety){ var s=A.readSafety(id); if(s) return s; } }catch(e){}
  try{
    var row=JSON.parse(localStorage.getItem('taysir_safety')||'[]').filter(function(x){ return x.id===id; })[0];
    return row?row.json:null;
  }catch(e){ return null; }
};
APP.safetyDelete=function(id){
  try{ if(window.A && A.deleteSafety) A.deleteSafety(id); }catch(e){}
  try{
    var ring=JSON.parse(localStorage.getItem('taysir_safety')||'[]').filter(function(x){ return x.id!==id; });
    localStorage.setItem('taysir_safety', JSON.stringify(ring));
  }catch(e){}
  APP.VIEWS.safety();
};
APP.safetyRestore=function(id){
  var json=APP.safetyRead(id);
  if(!json){ APP.toast('مش قادر أقرا النسخة'); return; }
  var obj; try{ obj=JSON.parse(json); }catch(e){ APP.toast('النسخة مش صالحة'); return; }
  APP.restoreOpen(obj, 'نسخة أمان '+id, {safety:id});
};

/* ---------- ٥) الدخول: فحص جاف وبعدين مراجعة ---------- */
APP.restoreOpen=function(obj, name, meta){
  var d=obj&&(obj.db||obj);
  if(!d||!Array.isArray(d.customers)||!Array.isArray(d.contracts)||!Array.isArray(d.payments)){
    APP.toast('الملف مش صالح — محتاج عملاء وعقود ودفعات');
    return;
  }
  meta=meta||{};
  var plan={obj:obj, incoming:d, name:name||'نسخة', meta:meta, exportedAt:obj.exportedAt||''};
  plan.diff=diffOf(APP.db, d);
  plan.now=APP.dbMoney(APP.db);
  plan.file=APP.dbMoney(d);
  plan.locked=lockedHits(APP.db, d);
  plan.orph=orphans(APP.db, d);
  plan.undated=(d.payments||[]).filter(function(p){ return !p.date; }).length;
  var merged=APP.mergeInto(APP.db, d);
  plan.mergeStats=merged.stats;
  plan.afterMerge=APP.dbMoney(merged.db);
  plan.lockUnion=unionLocks(APP.db, d);
  plan.undoId=null;
  APP._restorePlan=plan;
  APP.restoreReview();
};
APP.restoreCancel=function(){
  try{ if(window.A && A.cancelZipRestore) A.cancelZipRestore(); }catch(e){}
  APP._restorePlan=null;
  APP.closeOverlay();
  APP.toast('اتلغى — مفيش أي حاجة اتغيرت');
};
function row(lbl, val, tone){
  return '<div style="display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-top:1px solid #F1F4F1">'+
    '<span style="font-size:12px;color:#3E4C43">'+lbl+'</span>'+
    '<b style="font-size:12.5px;'+(tone?('color:'+tone):'')+'">'+val+'</b></div>';
}
APP.restoreReview=function(){
  var p=APP._restorePlan; if(!p) return;
  var d=p.diff, h='';
  var when = p.exportedAt ? String(p.exportedAt).slice(0,16).replace('T',' ') : 'مش مكتوب في الملف';
  var newAll=(d.customers.neu+d.contracts.neu+d.payments.neu);
  var chgAll=(d.customers.changed+d.contracts.changed+d.payments.changed);
  var sameAll=(d.customers.same+d.contracts.same+d.payments.same);
  var diffMoney=APP.round2(p.file.remaining-p.now.remaining);
  h+='<div class="card" style="padding:12px 13px">'+
     '<div class="nm">'+APP.esc(p.name)+'</div>'+
     '<div class="meta">تاريخ الملف: '+APP.esc(when)+(p.meta.zip?(' · ZIP بمرفقات ('+(p.meta.files||0)+')'):' · ملف بيانات')+'</div></div>';
  h+='<div class="lbl2">اللي في الملف مقابل اللي على الجهاز</div><div class="card" style="padding:4px 13px">'+
     row('عملاء', p.file.customers+' <span style="color:#8A968D;font-weight:400">(على الجهاز '+p.now.customers+')</span>')+
     row('عقود', p.file.contracts+' <span style="color:#8A968D;font-weight:400">(على الجهاز '+p.now.contracts+')</span>')+
     row('دفعات', p.file.payments+' <span style="color:#8A968D;font-weight:400">(على الجهاز '+p.now.payments+')</span>')+
     row('إجمالي المتبقي في الملف', APP.cur(p.file.remaining))+
     row('إجمالي المتبقي على الجهاز', APP.cur(p.now.remaining))+
     row('الفرق', (diffMoney>0?'+':'')+APP.cur(diffMoney), diffMoney<0?'#B3261E':'')+
     row('جديد في الملف', newAll+' سجل · معدّل '+chgAll+' · نفسه '+sameAll)+
     '</div>';
  var warn=[];
  if(p.locked.count) warn.push('فيه '+p.locked.count+' حركة في الملف بتاريخ جوه سنة مقفولة — الاستبدال هيرجّعها، والدمج هيرفضها.');
  if(p.orph.payments||p.orph.contracts) warn.push('فيه سجلات مش مربوطة: '+(p.orph.payments||0)+' دفعة من غير عقد، '+(p.orph.contracts||0)+' عقد من غير عميل.');
  if(p.undated) warn.push(p.undated+' دفعة في الملف من غير تاريخ.');
  if(p.lockUnion.length) warn.push('السنوات المقفولة على الجهاز ('+p.lockUnion.join(' · ')+') هتفضل مقفولة بعد الاستبدال.');
  if(warn.length){
    h+='<div class="lbl2">قبل ما توافق</div><div class="card" style="padding:10px 13px;background:#FBF7EC;border-color:#EFE3C8">'+
       warn.map(function(w){ return '<div style="font-size:11.5px;color:#7A5B14;line-height:1.8">• '+APP.esc(w)+'</div>'; }).join('')+'</div>';
  }
  var a=p.mergeStats.added, rej=p.mergeStats.rejected.length, con=p.mergeStats.conflicts.length;
  h+='<div class="lbl2">لو اخترت الدمج</div><div class="card" style="padding:4px 13px">'+
     row('هيتضاف', (a.customers||0)+' عميل · '+(a.contracts||0)+' عقد · '+(a.payments||0)+' دفعة'+
        ((a.settlements||a.expenses||a.withdrawals||a.cashMoves||a.partners)?(' · '+((a.settlements||0)+(a.expenses||0)+(a.withdrawals||0)+(a.cashMoves||0)+(a.partners||0))+' سجل مالي'):''))+
     row('مرفوض', rej+(rej?' (سنة مقفولة أو سجل مش مربوط)':''), rej?'#B3261E':'')+
     row('تعارض في نفس المعرّف', con+(con?' (بيفضل اللي على الجهاز)':''), con?'#B3261E':'')+
     row('المتبقي بعد الدمج', APP.cur(p.afterMerge.remaining))+
     '</div>';
  h+='<div class="card" style="padding:11px 13px;margin-top:8px"><div class="meta">قبل أي تغيير هتتعمل نسخة أمان على الجهاز، ومش هيتغيّر أي حاجة غير بعد موافقتك.</div></div>';
  h+='<button class="btn" onclick="APP.restoreApply(\'merge\')">ادمج الجديد بس</button>'+
     '<button class="btn ghost" onclick="APP.restoreApply(\'replace\')">استبدال كامل ببيانات الملف</button>'+
     '<button class="btn ghost" onclick="APP.restoreCancel()">إلغاء</button><div style="height:12px"></div>';

  var box=document.createElement('div'); box.id='overlay';
  box.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.restoreCancel()">'+APP.BACK+'</button><h1>مراجعة قبل الاسترجاع</h1></div>'+
    '<div class="scroll">'+h+'</div></div>';
  APP.closeOverlay(); document.body.appendChild(box);
};
APP.restoreApply=function(mode){
  var p=APP._restorePlan; if(!p) return;
  var snap=APP.safetySave((mode==='replace'?'قبل استبدال: ':'قبل دمج: ')+p.name);
  if(!snap){ APP.toast('مش قادر أعمل نسخة أمان — العملية اتوقفت'); return; }
  var files=null;
  if(p.meta && p.meta.zip){
    try{ files=(window.A && A.commitZipAttachments)?(+A.commitZipAttachments()||0):0; }
    catch(e){ files=-1; }
    if(files<0){ APP.toast('مش قادر أفك مرفقات الـZIP — العملية اتوقفت'); return; }
  }
  var res;
  if(mode==='replace'){
    try{
      APP.applyImportedData(p.obj);
      var locks=p.lockUnion||[];
      if(locks.length){ APP.db.settings.lockedYears=locks.slice(); }
      APP.save();
      if(p.meta && p.meta.safety){
        try{ if(window.A && A.restoreAttachmentsFromSafety) A.restoreAttachmentsFromSafety(p.meta.safety); }catch(e){}
      }
    }catch(e){ APP.toast('الاستبدال فشل: '+(e&&e.message||'')); return; }
    res={mode:'replace'};
  } else {
    var r;
    try{ r=APP.mergeInto(APP.db, p.incoming); }catch(e){ APP.toast('الدمج فشل: '+(e&&e.message||'')); return; }
    APP.db=r.db;
    if(APP.ensurePartners) APP.ensurePartners();
    APP.save();
    res={mode:'merge', stats:r.stats};
  }
  APP.audit('استرجاع نسخة', (mode==='replace'?'استبدال كامل':'دمج')+' — '+p.name+
    ' · نسخة أمان '+(snap.where==='app'?'safety/'+snap.id:snap.id)+(files!=null?(' · مرفقات '+files):''));
  APP._restorePlan=null;
  APP.restoreDone(res, p, snap, files);
};
APP.restoreDone=function(res, p, snap, files){
  var h='';
  if(res.mode==='replace'){
    h+=row('اتعمل', 'استبدال كامل ببيانات الملف');
  } else {
    var a=res.stats.added, rj=res.stats.rejected, cf=res.stats.conflicts;
    h+=row('اتضاف', (a.customers||0)+' عميل · '+(a.contracts||0)+' عقد · '+(a.payments||0)+' دفعة');
    h+=row('مرفوض', String(rj.length));
    h+=row('تعارض', String(cf.length));
    if(rj.length){
      h+='<div class="card" style="padding:9px 13px;margin-top:6px"><div class="meta">اللي اترفض:</div>'+
        rj.slice(0,8).map(function(x){ return '<div style="font-size:11px;color:#B3261E;line-height:1.8">• '+APP.esc(x.what)+' — '+APP.esc(x.reason)+(x.date?(' · '+APP.fmtDate(x.date)):'')+'</div>'; }).join('')+
        (rj.length>8?('<div style="font-size:11px;color:#8A968D">و'+(rj.length-8)+' كمان</div>'):'')+'</div>';
    }
    if(cf.length){
      h+='<div class="card" style="padding:9px 13px;margin-top:6px"><div class="meta">اتساب اللي على الجهاز في:</div>'+
        cf.slice(0,8).map(function(x){ return '<div style="font-size:11px;color:#7A5B14;line-height:1.8">• '+APP.esc(x.what)+' '+(x.name?APP.esc(x.name):'')+'</div>'; }).join('')+'</div>';
    }
  }
  h+=row('نسخة الأمان', (snap.where==='app'?'محفوظة على الجهاز':'محفوظة محليًا')+(files!=null?(' · مرفقات '+files):''))+
     row('الرصيد المتبقي الآن', APP.cur(APP.dbMoney(APP.db).remaining));
  var box=document.createElement('div'); box.id='overlay';
  box.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay();APP.go(\'#/home\')">'+APP.BACK+'</button><h1>تم</h1></div>'+
    '<div class="scroll"><div class="card" style="padding:4px 13px">'+h+'</div>'+
    '<button class="btn" onclick="APP.closeOverlay();APP.go(\'#/home\')">تمام</button>'+
    '<button class="btn ghost" onclick="APP.closeOverlay();APP.go(\'#/safety\')">نسخ الأمان</button><div style="height:12px"></div></div></div>';
  APP.closeOverlay(); document.body.appendChild(box);
};

/* ---------- ٦) نقاط الدخول القديمة بقت تمر على المراجعة ---------- */
APP.importData=function(input){
  var f=input && input.files && input.files[0];
  if(!f) return;
  var rd=new FileReader();
  rd.onload=function(){
    var obj;
    try{ obj=JSON.parse(rd.result); }catch(e){ APP.toast('الملف مش صالح'); return; }
    APP.restoreOpen(obj, f.name||'ملف بيانات', {file:true});
  };
  rd.onerror=function(){ APP.toast('مش قادر أقرا ملف البيانات'); };
  rd.readAsText(f);
  try{ input.value=''; }catch(e){}
};
APP.onBackupRead=function(json, name, meta){
  if(typeof meta==='string'){ try{ meta=JSON.parse(meta); }catch(e){ meta=null; } }
  if(!json){ APP.toast('مفيش نسخة في المجلد'); return; }
  var obj;
  try{ obj=JSON.parse(json); }catch(e){ APP.toast('الملف مش صالح'); return; }
  APP.restoreOpen(obj, name||'نسخة من المجلد', meta||{});
};

/* ---------- ٧) شاشة نسخ الأمان ---------- */
APP.VIEWS.safety=function(){
  var list=APP.safetyItems();
  var h=APP.header({back:'APP.go(\'#/settings\')', title:'نسخ الأمان على الجهاز', sub:list.length+' نسخة'});
  h+='<div class="scroll">';
  h+='<div class="card" style="padding:11px 13px"><div class="meta">بتتعمل لوحدها قبل أي استيراد أو استرجاع، وبتتقري بعد الكتابة للتأكد إنها سليمة. آخر ٥ نسخ بتتحفظ.</div></div>';
  if(!list.length) h+='<div class="card"><div class="empty">مفيش نسخ أمان لسه</div></div>';
  else h+='<div class="card" style="padding:6px 0">'+list.map(function(x){
    var at=x.at?String(x.at).slice(0,16).replace('T',' '):'—';
    return '<div style="padding:9px 13px;border-bottom:1px solid #F1F4F1">'+
      '<div class="nm">'+APP.esc(at)+'</div>'+
      '<div class="meta">'+APP.esc(x.why||'نسخة أمان')+' · '+Math.round((+x.size||0)/1024)+' كيلوبايت</div>'+
      '<div style="display:flex;gap:6px;margin-top:7px">'+
        '<button class="m" onclick="APP.safetyRestore(\''+x.id+'\')">استرجاع</button>'+
        '<button class="m" onclick="APP.safetyDelete(\''+x.id+'\')">حذف</button>'+
      '</div></div>';
  }).join('')+'</div>';
  h+='<button class="btn ghost" onclick="APP.safetyNow()">اعمل نسخة أمان دلوقتي</button>';
  h+='<div style="height:14px"></div></div>';
  APP.render(h,'reports');
};
APP.safetyNow=function(){
  var s=APP.safetySave('نسخة يدوية');
  if(!s){ APP.toast('مش قادر أعمل نسخة'); return; }
  APP.toast('اتعملت نسخة أمان'+(s.files?(' ومرفقاتها '+s.files):''));
  APP.VIEWS.safety();
};

/* ---------- ٨) شاشة الصلاحيات وسببها ---------- */
APP.VIEWS.perms=function(){
  var rows=[
    ['الإشعارات','تنبيه الأقساط المستحقة والمتأخرة كل يوم ٩ الصبح، وإشعار مجمّع لو أكتر من ٥ عملاء في يوم.'],
    ['الاتصالات','اختيار رقم العميل من دفتر الهاتف بدل كتابته بإيدك. التطبيق بياخد الرقم اللي تختاره انت بس.'],
    ['التشغيل مع بدء الجهاز','إعادة تشغيل تنبيهات الأقساط بعد ما الموبايل يفتح.'],
    ['الاهتزاز','تنبيه بسيط وقت تسجيل دفعة.'],
    ['البصمة','قفل التطبيق ببصمة الإصبع أو رمز الجهاز لو شغّلت القفل.'],
    ['البلوتوث (توصيل)','تشغيل الطابعة الحرارية.'],
    ['البلوتوث (بحث)','البحث عن طابعة جديدة أول مرة. الإذن ده معلّم في التطبيق إنه مش للموقع.'],
    ['البلوتوث (الأجهزة القديمة)','أندرويد قبل 12 بيستخدم إذنين بلوتوث قديمين للتوصيل والبحث.'],
    ['الموقع (الأجهزة القديمة قبل Android 12 بس)','أندرويد بيفرضه عشان يسمح للتطبيق يلاقي طابعة البلوتوث. التطبيق مش بيقرأ موقعك ولا بيبعته، والإذن مش مطلوب على Android 12 وطالع.'],
    ['الإنترنت','فحص التحديث وتنزيل النسخة الجديدة من رابط التحديث بس. مفيش رفع لبيانات العملاء على أي سيرفر.'],
    ['حالة الشبكة','معرفة إن فيه اتصال قبل فحص التحديث، عشان ما يفضلش يحاول من غير داعي.'],
    ['تثبيت التحديثات','تثبيت نسخة التحديث اللي التطبيق نزّلها من نفس رابط التحديث.'],
    ['الكاميرا والملفات','التطبيق بيفتح كاميرا الموبايل وملفات المستندات من غير إذن تخزين — بياخد الصورة أو الملف اللي تختاره انت بس وبيحفظه جوه مساحة التطبيق.']
  ];
  var h=APP.header({back:'APP.go(\'#/settings\')', title:'الصلاحيات وليه', sub:rows.length+' صلاحية'});
  h+='<div class="scroll"><div class="card" style="padding:11px 13px"><div class="meta">كل إذن في التطبيق ليه وظيفة مكتوبة هنا. لو مش محتاج واحدة منهم، اقفلها من إعدادات الموبايل والتطبيق هيكمل شغل بدونها.</div></div>';
  h+='<div class="card" style="padding:6px 13px">'+rows.map(function(r){
    return '<div style="padding:9px 0;border-top:1px solid #F1F4F1"><div class="nm">'+APP.esc(r[0])+'</div><div class="meta">'+APP.esc(r[1])+'</div></div>';
  }).join('')+'</div><div style="height:14px"></div></div>';
  APP.render(h,'reports');
};
})();
