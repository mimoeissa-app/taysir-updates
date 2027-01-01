/* Al-Taysir — استيراد تعديلات ملف سجل المعاملات المالية (xlsx)
   الشيت بيتعامل كـ«تغييرات مقترحة»: معاينة الأول، صفر تعديل قبل الموافقة،
   والاعتماد على معرّفات ثابتة (رقم الحركة + رقم العقد) مش على الاسم أو رقم الصف. */
(function(){
'use strict';
var APP=window.APP;

function toLatin(s){
  return String(s==null?'':s)
    .replace(/[٠-٩]/g,function(d){ return String.fromCharCode(d.charCodeAt(0)-0x0660); })
    .replace(/[۰-۹]/g,function(d){ return String.fromCharCode(d.charCodeAt(0)-0x06F0); });
}
function pad(n){ return (n<10?'0':'')+n; }
function parseAmount(v){
  var s=toLatin(v).replace(/[,\s]/g,'').replace(/[^\d.\-]/g,'');
  if(!s || !/\d/.test(s)) return null;
  var n=parseFloat(s);
  return isFinite(n)?APP.round2(n):null;
}
function serialToDate(n){
  var d=new Date(Math.round((n-25569)*86400000));
  if(isNaN(d.getTime())) return null;
  return d.getUTCFullYear()+'-'+pad(d.getUTCMonth()+1)+'-'+pad(d.getUTCDate());
}
function parseDate(v){
  if(v==null || String(v).trim()==='') return null;
  var s=toLatin(v).trim();
  if(/^\d{4,6}$/.test(s)){ var n=+s; if(n>=20000 && n<=80000) return serialToDate(n); }
  var m=/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/.exec(s);
  if(m){
    var a=+m[1], b=+m[2], y=+m[3];
    if(y<100) y+=2000;
    var d=a, mo=b;
    if(mo>12 && d<=12){ mo=a; d=b; }
    if(d<1||d>31||mo<1||mo>12) return null;
    return y+'-'+pad(mo)+'-'+pad(d);
  }
  m=/^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if(m) return m[1]+'-'+pad(+m[2])+'-'+pad(+m[3]);
  return null;
}
function normName(s){ return String(s||'').trim().replace(/\s+/g,' '); }
function yearOf(d){ return String(d||'').slice(0,4); }
function payKey(p){ return [p.date, p.contractId, APP.round2(+p.amount||0), String(p.method||'')].join('|'); }

function findCustomer(name){
  var q=normName(name);
  if(!q) return {err:'اسم العميل فاضي'};
  var hits=APP.db.customers.filter(function(c){ return normName(c.name)===q; });
  if(hits.length===1) return {c:hits[0]};
  if(hits.length>1) return {err:'فيه '+hits.length+' عملاء بنفس الاسم «'+q+'»'};
  var near=APP.db.customers.filter(function(c){ return normName(c.name).indexOf(q)>=0; });
  if(near.length===1) return {c:near[0]};
  return {err:'العميل «'+q+'» مش موجود في التطبيق'};
}
function contractById(id){
  var hit=APP.db.contracts.filter(function(k){ return String(k.id)===String(id); });
  return hit.length===1?hit[0]:null;
}
function contractByTail(c, tail){
  var ks=APP.db.contracts.filter(function(k){ return k.customerId===c.id; });
  var hit=ks.filter(function(k){ return String(k.id).slice(-6)===String(tail).slice(-6); });
  return hit.length===1?hit[0]:null;
}
function balanceTotal(){
  var b=0;
  APP.db.customers.forEach(function(c){ b=APP.round2(b+APP.customerState(c).balance); });
  return b;
}
function balanceWith(extra){
  var saved=APP.db.payments;
  APP.db.payments=saved.concat(extra);
  var b;
  try{ b=balanceTotal(); } finally { APP.db.payments=saved; }
  return b;
}
function collectedOfYear(year){
  var t=0;
  (APP.db.payments||[]).forEach(function(p){ if(yearOf(p.date)===String(year)) t=APP.round2(t+(+p.amount||0)); });
  return t;
}

/* ============ الخطة: جديد + مكرر + أخطاء + متعارض ============ */
APP.ledgerPlan=function(sheets, fileName){
  var plan={fileName:fileName||'', sheets:[], newRows:[], newWithdrawals:[], dup:0, errors:[], skipped:0,
            leftBehind:0, leftWithdrawals:0, leftList:[], affected:[], before:{}, after:{}};
  var existingByKey={}, byId={}, seen={}, fileKeys={}, wdByKey={}, wdById={};
  (APP.db.payments||[]).forEach(function(p){
    byId[p.id]=p;
    var k=payKey(p); existingByKey[k]=(existingByKey[k]||0)+1;
  });
  (APP.db.withdrawals||[]).forEach(function(w){
    wdById[w.id]=w;
    var wk='W|'+[w.date,w.partnerId,APP.round2(+w.amount||0)].join('|');
    wdByKey[wk]=(wdByKey[wk]||0)+1;
  });
  var years={};

  sheets.forEach(function(sh){
    var nm=String(sh.name||'').trim();
    if(/أرصدة|افتتاح/.test(nm)) return;                 /* الأرصدة المرحّلة مش دفعات */
    if(!/^\d{4}$/.test(nm)) return;
    var year=nm, cur={year:year, rows:0, added:0, dup:0};
    plan.sheets.push(cur);
    years[year]=1;
    var locked=(APP.isYearLocked && APP.isYearLocked(+year));
    (sh.rows||[]).forEach(function(r, i){
      var rowNo=i+1;
      if(rowNo<=2) return;                              /* عنوان + هيدر */
      var cells=r||[];
      var empty=cells.every(function(v){ return v==null || String(v).trim()===''; });
      if(empty) return;
      var type=String(cells[1]==null?'':cells[1]).trim();
      if(/رصيد|افتتاح|مرحّل/.test(type)){ plan.skipped++; return; }
      var rec={date:parseDate(cells[0]), type:type,
               cust:String(cells[2]==null?'':cells[2]).trim(),
               ref:String(cells[3]==null?'':cells[3]).trim(),
               amount:parseAmount(cells[4]),
               method:String(cells[5]==null?'':cells[5]).trim(),
               note:String(cells[6]==null?'':cells[6]).trim()};
      var refCell=String(cells[8]==null?'':cells[8]).trim();
      var rp=refCell.split('|');
      rec.payId=(rp[0]||'').trim();
      rec.conId=(rp[1]||'').trim();

      var bad=null;
      if(!rec.date) bad='التاريخ مش مفهوم ('+String(cells[0]||'فاضي')+')';
      else if(!rec.type) bad='نوع العملية فاضي';
      else if(rec.type!=='دفعة' && rec.type!=='مسحوبات المساهمين') bad='نوع العملية «'+rec.type+'» مش مدعوم في الاستيراد';
      else if(rec.amount==null || rec.amount<=0) bad='المبلغ مش مفهوم ('+String(cells[4]||'فاضي')+')';
      else if(!rec.cust && !rec.conId) bad='اسم العميل فاضي';
      if(bad){ plan.errors.push({sheet:nm, row:rowNo, why:bad}); return; }
      if(locked){ plan.errors.push({sheet:nm, row:rowNo, why:'سنة '+year+' مقفولة في التطبيق — افتحها الأول'}); return; }

      /* ---- مسحوبات المساهمين ---- */
      if(rec.type==='مسحوبات المساهمين'){
        var pr=(APP.db.partners||[]).filter(function(x){ return normName(x.name)===normName(rec.cust); })[0];
        if(!pr){ plan.errors.push({sheet:nm, row:rowNo, why:'المساهم «'+rec.cust+'» مش موجود في التطبيق'}); return; }
        var wd={id:rec.payId||'', partnerId:pr.id, amount:rec.amount, date:rec.date, note:rec.note};
        var wkey='W|'+[wd.date, wd.partnerId, APP.round2(wd.amount)].join('|');
        cur.rows++;
        fileKeys[wkey]=(fileKeys[wkey]||0)+1;
        if(wd.id && wdById[wd.id]){
          var ew=wdById[wd.id];
          var sameW=(ew.partnerId===wd.partnerId && ew.date===wd.date && APP.round2(+ew.amount||0)===APP.round2(wd.amount));
          if(sameW){ plan.dup++; cur.dup++; return; }
          plan.errors.push({sheet:nm, row:rowNo,
            why:'صف السحب ده متعارض مع حركة موجودة بنفس الرقم — القيم اتغيرت (كانت '+ew.date+' · '+APP.money(ew.amount)+')'});
          return;
        }
        if(!wd.id){
          var nw=(seen[wkey]||0)+1; seen[wkey]=nw;
          if(nw<=(wdByKey[wkey]||0)){ plan.dup++; cur.dup++; return; }
        }
        wd.id=wd.id||APP.uid('w');
        plan.newWithdrawals.push(wd); cur.added++;
        return;
      }

      /* العقد بالمعرّف الثابت الأول، وبعدها برقم العقد جوه العميل */
      var k=null, c=null;
      if(rec.conId){
        k=contractById(rec.conId);
        if(!k){ plan.errors.push({sheet:nm, row:rowNo, why:'العقد اللي في عمود «مرجع» مش موجود في التطبيق ('+rec.conId+')'}); return; }
        c=APP.customerOf(k.customerId);
        if(rec.cust && c && normName(c.name)!==normName(rec.cust)){
          plan.errors.push({sheet:nm, row:rowNo, why:'اسم العميل «'+rec.cust+'» مش مطابق لعميل العقد ('+(c.name||'')+')'}); return;
        }
      } else {
        var fc=findCustomer(rec.cust);
        if(fc.err){ plan.errors.push({sheet:nm, row:rowNo, why:fc.err}); return; }
        c=fc.c;
        var tail=String(rec.ref||'').replace(/#/g,'').trim();
        if(!tail){ plan.errors.push({sheet:nm, row:rowNo, why:'رقم العقد فاضي'}); return; }
        k=contractByTail(c, tail);
        if(!k){ plan.errors.push({sheet:nm, row:rowNo, why:'رقم العقد «'+tail+'» مش موجود للعميل ده'}); return; }
      }

      var pay={id:rec.payId||'', contractId:k.id, amount:rec.amount, date:rec.date,
               method:rec.method||'كاش', note:rec.note};
      cur.rows++;
      var key=payKey(pay);
      fileKeys[key]=(fileKeys[key]||0)+1;

      /* 1) لو الصف شايل رقم حركة موجود بالفعل */
      if(rec.payId && byId[rec.payId]){
        var e=byId[rec.payId];
        var same=(e.contractId===pay.contractId && e.date===pay.date &&
                  APP.round2(+e.amount||0)===APP.round2(pay.amount) &&
                  String(e.method||'')===String(pay.method||''));
        if(same){ plan.dup++; cur.dup++; return; }
        plan.errors.push({sheet:nm, row:rowNo,
          why:'الصف ده متعارض مع دفعة موجودة عندك بنفس الرقم — القيم اتغيرت (كانت '+e.date+' · '+APP.money(e.amount)+' · '+(e.method||'')+')'});
        return;
      }
      /* 2) صف جديد شايل رقم حركة معروف: بنحافظ على نفس الرقم */
      if(!rec.payId){
        var n=(seen[key]||0)+1; seen[key]=n;
        if(n<=(existingByKey[key]||0)){ plan.dup++; cur.dup++; return; }
      }
      pay.id=rec.payId||APP.uid('p');
      if(byId[pay.id]){ plan.errors.push({sheet:nm, row:rowNo, why:'رقم الحركة مستخدم بالفعل في التطبيق'}); return; }
      plan.newRows.push(pay); cur.added++;
    });
  });

  /* صفوف في التطبيق ومش في الملف — بتتساب زي ما هي (مفيش حذف) */
  var appYear={};
  (APP.db.payments||[]).forEach(function(p){
    var y=yearOf(p.date);
    if(!years[y]) return;
    appYear[y]=appYear[y]||{};
    var k=payKey(p); appYear[y][k]=(appYear[y][k]||0)+1;
  });
  Object.keys(appYear).forEach(function(y){
    Object.keys(appYear[y]).forEach(function(k){
      var left=appYear[y][k]-(fileKeys[k]||0);
      if(left>0){
        plan.leftBehind+=left;
        var sample=(APP.db.payments||[]).filter(function(p){ return yearOf(p.date)===y && payKey(p)===k; })[0];
        if(sample && plan.leftList.length<40) plan.leftList.push({date:sample.date, amount:sample.amount, contractId:sample.contractId});
      }
    });
  });

  /* مسحوبات في التطبيق ومش في الملف */
  var appW={};
  (APP.db.withdrawals||[]).forEach(function(w){
    var y=yearOf(w.date);
    if(!years[y]) return;
    var wk='W|'+[w.date,w.partnerId,APP.round2(+w.amount||0)].join('|');
    appW[wk]=(appW[wk]||0)+1;
  });
  Object.keys(appW).forEach(function(wk){
    var left=appW[wk]-(fileKeys[wk]||0);
    if(left>0) plan.leftWithdrawals+=left;
  });

  /* قبل/بعد */
  plan.before.balance=balanceTotal();
  plan.after.balance=plan.newRows.length?balanceWith(plan.newRows):plan.before.balance;
  plan.before.collected={}; plan.after.collected={};
  plan.sheets.forEach(function(s){
    plan.before.collected[s.year]=collectedOfYear(s.year);
    var add=0;
    plan.newRows.forEach(function(p){ if(yearOf(p.date)===s.year) add=APP.round2(add+p.amount); });
    plan.after.collected[s.year]=APP.round2(plan.before.collected[s.year]+add);
  });
  plan.before.withdrawn={}; plan.after.withdrawn={};
  plan.sheets.forEach(function(s){
    var w0=0;
    (APP.db.withdrawals||[]).forEach(function(w){ if(yearOf(w.date)===s.year) w0=APP.round2(w0+(+w.amount||0)); });
    plan.before.withdrawn[s.year]=w0;
    var addW=0;
    (plan.newWithdrawals||[]).forEach(function(w){ if(yearOf(w.date)===s.year) addW=APP.round2(addW+w.amount); });
    plan.after.withdrawn[s.year]=APP.round2(w0+addW);
  });

  /* العقود المتأثرة */
  var perContract={};
  plan.newRows.forEach(function(p){ perContract[p.contractId]=(perContract[p.contractId]||0)+p.amount; });
  Object.keys(perContract).forEach(function(cid){
    var k=contractById(cid); if(!k) return;
    var c=APP.customerOf(k.customerId);
    var before=APP.contractState(k).balance;
    var after=before;
    var saved=APP.db.payments;
    APP.db.payments=saved.concat(plan.newRows.filter(function(p){ return p.contractId===cid; }));
    try{ after=APP.contractState(contractById(cid)).balance; } finally { APP.db.payments=saved; }
    plan.affected.push({customer:c?c.name:'', contract:String(cid).slice(-6), add:APP.round2(perContract[cid]),
                        before:before, after:after});
  });
  plan.affected.sort(function(a,b){ return b.add-a.add; });
  return plan;
};

/* ============ اختيار الملف ============ */
APP.ledgerFilePicked=function(inp){
  var f=inp && inp.files && inp.files[0];
  if(!f) return;
  var fr=new FileReader();
  fr.onload=function(){ APP.ledgerFileBuffer(f.name, fr.result); };
  fr.onerror=function(){ APP.toast('مش قادر أقرا الملف'); };
  fr.readAsArrayBuffer(f);
};
APP.ledgerFileBuffer=function(name, buf){
  try{
    var sheets=APP.readXlsx(buf);
    var plan=APP.ledgerPlan(sheets, name);
    if(!plan.sheets.length) throw new Error('مفيش ورقة باسم سنة (2026 / 2027) في الملف');
    APP._imp={plan:plan, done:null};
    APP.go('#/ledger-import'); APP.route();
  }catch(e){
    APP.toast('الملف مش مقروء: '+(e && e.message ? e.message : e));
  }
};
APP.ledgerImportReset=function(){
  APP._imp=null;
  APP.go('#/rep-export'); APP.route();
};

function pruneBackups(){
  try{
    var keys=[], i;
    for(i=0;i<localStorage.length;i++){
      var k=localStorage.key(i);
      if(k && k.indexOf('taysir_imp_backup_')===0) keys.push(k);
    }
    keys.sort();
    while(keys.length>3) localStorage.removeItem(keys.shift());
  }catch(e){}
}

/* ============ التطبيق (مرة واحدة، بعد الموافقة) ============ */
APP.ledgerApplyImport=function(){
  var im=APP._imp;
  if(!im || !im.plan) return;
  var plan=im.plan;
  if(plan.errors.length){ APP.toast('فيه '+plan.errors.length+' صف فيه مشكلة — صلّحه الأول، مفيش حاجة اتطبقت'); return; }
  if(!plan.newRows.length && !(plan.newWithdrawals||[]).length){ APP.toast('مفيش صفوف جديدة — مفيش حاجة اتطبقت'); return; }

  /* 1) نسخة احتياطية قابلة للاسترجاع */
  var bkName='taysir_imp_backup_'+Date.now(), bkOk=false;
  try{ localStorage.setItem(bkName, APP.backupJson()); bkOk=true; }catch(e){}
  try{
    if(window.A && A.saveBackup && APP.hasBackupFolder()){
      if(A.saveBackupZip) A.saveBackupZip('taysir-before-import-'+APP.today()+'.zip', APP.backupJson());
      else A.saveBackup('taysir-before-import-'+APP.today()+'.json', APP.backupJson());
    }
  }catch(e){}
  pruneBackups();

  /* 2) تطبيق كله مرة واحدة، مع رجوع لو حصل خطأ في النص */
  var snapshot=JSON.stringify({p:APP.db.payments, w:APP.db.withdrawals||[]});
  var n=0, nw=0;
  try{
    var add=plan.newRows.map(function(p){
      return {id:p.id, contractId:p.contractId, amount:APP.round2(p.amount),
              date:p.date, method:p.method||'كاش', note:p.note||'', imp:1};
    });
    var addW=(plan.newWithdrawals||[]).map(function(w){
      return {id:w.id, date:w.date, partnerId:w.partnerId, amount:APP.round2(w.amount), note:w.note||'', imp:1};
    });
    n=add.length; nw=addW.length;
    APP.db.payments=(APP.db.payments||[]).concat(add);
    APP.db.withdrawals=(APP.db.withdrawals||[]).concat(addW);
    APP.save();
  }catch(e){
    try{ var bk=JSON.parse(snapshot); APP.db.payments=bk.p; APP.db.withdrawals=bk.w; }catch(e2){}
    APP.toast('الاستيراد فشل — رجّعت الدفعات زي ما كانت');
    return;
  }
  if(APP.audit){
    APP.audit('استيراد سجل المعاملات',
      'أضاف '+n+' دفعة و'+nw+' سحب مساهم من ملف '+(plan.fileName||'')+' — تجاهل '+plan.dup+' مكرر · '+plan.errors.length+' مشكلة');
  }
  im.done={added:n, wd:nw, dup:plan.dup, errs:plan.errors.length, left:plan.leftBehind+plan.leftWithdrawals,
           backup:bkOk, before:plan.before.balance, after:balanceTotal()};
  APP.go('#/ledger-import'); APP.route();
  APP.toast('تمت إضافة '+n+' دفعة'+(nw?(' و'+nw+' سحب'):''));
};

/* ============ الشاشة ============ */
APP.VIEWS.ledgerImport=function(){
  var im=APP._imp||{};
  var h=APP.header({back:'APP.ledgerImportReset()', title:'استيراد تعديلات السجل', sub:'معاينة قبل أي تطبيق'});
  h+='<div class="scroll">';

  if(im.done){
    var d=im.done;
    h+='<div class="card" style="padding:14px 13px">'+
       '<div class="nm" style="font-size:15px">تم الاستيراد</div>'+
       '<div class="meta" style="margin-top:6px">اتضاف <b>'+d.added+'</b> دفعة'+(d.wd?(' و<b>'+d.wd+'</b> سحب مساهم'):'')+' · اتجاهل <b>'+d.dup+'</b> مكرر</div>'+
       '<div class="meta" style="margin-top:6px">إجمالي المتبقي على العملاء: قبل '+APP.money(d.before)+' · بعد <b>'+APP.money(d.after)+'</b></div>'+
       '<div class="meta" style="margin-top:6px">'+(d.left?('صفوف في التطبيق ومش موجودة في الملف: <b>'+d.left+'</b> — اتسابت زي ما هي، مفيش حذف.'):'مفيش صفوف اتشالت من الملف.')+'</div>'+
       '<div class="meta" style="margin-top:6px">'+(d.backup?'اتعملت نسخة احتياطية قبل التطبيق (محفوظة جوه التطبيق — آخر 3 نسخ).':'النسخة الاحتياطية اتحفظت على مجلد النسخ لو كان مختار.')+'</div>'+
       '</div>'+
       '<button class="btn" style="margin-top:12px" onclick="APP.ledgerImportReset()">رجوع لتصدير Excel</button>'+
       '<button class="btn ghost" style="margin-top:8px" onclick="APP.go(\'#/payments\')">سجل الدفعات</button>'+
       '</div>';
    APP.render(h,null);
    return;
  }

  if(!im.plan){
    h+='<div class="card" style="padding:14px 13px">'+
       '<div class="nm">استورد ملف السجل بعد تعديله</div>'+
       '<div class="meta" style="margin-top:7px">1) صدّر «سجل المعاملات المالية — سنة بسنة».</div>'+
       '<div class="meta">2) عدّل فيه على الكمبيوتر: زيد صفوف أو صلّح أرقام.</div>'+
       '<div class="meta">3) استورده من هنا. التطبيق يعرض معاينة الأول: كام صف جديد، كام مكرر، كام صف فيه مشكلة، وإيه اللي هيتغير في الأرقام — ومفيش أي تعديل قبل ما توافق.</div>'+
       '<div class="meta" style="margin-top:7px">الحذف من الملف مابيحذفش من التطبيق. وأي صف فيه مشكلة بيوقف الاستيراد كله لحد ما يتصلح.</div>'+
       '</div>'+
       '<div style="margin-top:12px"><button class="btn" onclick="document.getElementById(\'limp\').click()">اختار ملف السجل (xlsx)</button></div>'+
       '<input type="file" id="limp" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" style="display:none" onchange="APP.ledgerFilePicked(this)">'+
       '<div style="font-size:10.5px;color:#8A968D;margin:10px 3px">لازم نفس شكل التصدير: ورقة باسم السنة، والأعمدة الثمانية، وعمود «مرجع» آخر عمود — متغيّروش ومتمسحوش.</div>'+
       '</div>';
    APP.render(h,null);
    return;
  }

  var p=im.plan;
  h+='<div class="card" style="padding:13px">'+
     '<div class="nm">معاينة: '+(APP.esc(p.fileName)||'الملف')+'</div>'+
     '<div class="meta" style="margin-top:5px">أوراق السنين: '+p.sheets.map(function(s){ return s.year; }).join(' · ')+'</div>'+
     '</div>';
  h+='<div class="grid" style="margin-top:10px">'+
     '<div class="kpi green"><div class="lbl">هيتضاف</div><div class="val">'+p.newRows.length+'</div><div class="note">دفعة جديدة</div></div>'+
     '<div class="kpi"><div class="lbl">مكرر</div><div class="val">'+p.dup+'</div><div class="note">موجود عندك</div></div>'+
     '<div class="kpi red"><div class="lbl">مشكلة</div><div class="val">'+p.errors.length+'</div><div class="note">بيوقف الاستيراد</div></div>'+
     '<div class="kpi gold"><div class="lbl">في التطبيق بس</div><div class="val">'+(p.leftBehind+p.leftWithdrawals)+'</div><div class="note">هيتساب زي ما هو</div></div>'+
     '</div>';
  if((p.newWithdrawals||[]).length){
    var wSum=0; p.newWithdrawals.forEach(function(w){ wSum=APP.round2(wSum+w.amount); });
    h+='<div class="card" style="padding:12px 13px;margin-top:10px"><div class="nm">مسحوبات مساهمين هتتضاف: '+p.newWithdrawals.length+'</div>'+
       '<div class="meta">إجماليها '+APP.money(wSum)+'</div></div>';
  }

  /* الأثر على الأرقام */
  h+='<div class="lbl2">الأرقام قبل وبعد</div><div class="card" style="padding:12px 13px">'+
     '<div style="display:flex;justify-content:space-between;font-size:12.5px;padding:4px 0"><span>إجمالي المتبقي على العملاء</span><span>قبل '+APP.money(p.before.balance)+' · بعد <b>'+APP.money(p.after.balance)+'</b></span></div>'+
     p.sheets.map(function(s){
       return '<div style="display:flex;justify-content:space-between;font-size:12.5px;padding:4px 0;border-top:1px solid #F1F4F1"><span>محصّل '+s.year+'</span><span>قبل '+APP.money(p.before.collected[s.year])+' · بعد <b>'+APP.money(p.after.collected[s.year])+'</b></span></div>'+
         '<div style="display:flex;justify-content:space-between;font-size:12.5px;padding:4px 0"><span>مسحوبات '+s.year+'</span><span>قبل '+APP.money(p.before.withdrawn[s.year])+' · بعد <b>'+APP.money(p.after.withdrawn[s.year])+'</b></span></div>';
     }).join('')+
     '</div>';

  if(p.affected.length){
    h+='<div class="lbl2">العقود المتأثرة ('+p.affected.length+')</div><div class="card" style="padding:6px 0">'+
       p.affected.slice(0,40).map(function(a){
         return '<div class="row" style="pointer-events:none"><div class="av">'+APP.esc((a.customer||'?').slice(0,2))+'</div><div><div class="nm">'+APP.esc(a.customer)+'</div><div class="meta">عقد #'+a.contract+' · يتضاف '+APP.money(a.add)+'</div></div><div class="end"><div class="amt">'+'قبل '+APP.money(a.before)+' · بعد '+APP.money(a.after)+'</div></div></div>';
       }).join('')+
       (p.affected.length>40?('<div class="empty">وباقي '+(p.affected.length-40)+' عقد</div>'):'')+
       '</div>';
  }

  if(p.errors.length){
    h+='<div class="lbl2">صفوف فيها مشكلة — لازم تتصلح الأول</div><div class="card" style="padding:6px 0">'+
       p.errors.slice(0,60).map(function(e){
         return '<div class="row" style="pointer-events:none"><div class="av" style="background:#FDECEC;color:#B3261E">!</div><div><div class="nm">صف '+e.row+' — ورقة '+e.sheet+'</div><div class="meta">'+APP.esc(e.why)+'</div></div></div>';
       }).join('')+
       (p.errors.length>60?('<div class="empty">وباقي '+(p.errors.length-60)+' صف</div>'):'')+
       '</div>';
  }

  if(p.leftBehind){
    h+='<div class="lbl2">في التطبيق ومش في الملف (هيتساب زي ما هو)</div><div class="card" style="padding:6px 0">'+
       p.leftList.map(function(l){
         return '<div class="row" style="pointer-events:none"><div class="av">•</div><div><div class="nm">'+APP.money(l.amount)+'</div><div class="meta">'+APP.fmtDate(l.date)+' · عقد #'+String(l.contractId).slice(-6)+'</div></div></div>';
       }).join('')+'</div>';
  }

  var canApply=((p.newRows.length>0 || (p.newWithdrawals||[]).length>0) && p.errors.length===0);
  h+='<div style="margin-top:12px">'+
     '<button class="btn" onclick="APP.ledgerApplyImport()" '+(canApply?'':'disabled style="opacity:.5"')+'>'+(p.errors.length?'مش هيتطبق — فيه صفوف فيها مشكلة':((p.newRows.length||(p.newWithdrawals||[]).length)?('تطبيق الاستيراد (أضيف '+p.newRows.length+' دفعة'+(p.newWithdrawals.length?(' + '+p.newWithdrawals.length+' سحب'):'')+')'):'مفيش صفوف جديدة — مفيش حاجة هتتغير'))+'</button>'+
     '<button class="btn ghost" style="margin-top:8px" onclick="APP.ledgerImportReset()">إلغاء</button>'+
     '</div>';
  h+='<div style="font-size:10.5px;color:#8A968D;margin:10px 3px">مفيش أي تعديل على بياناتك قبل «تطبيق الاستيراد»، وقبل التطبيق بيتعمل نسخة احتياطية تلقائي، والتطبيق كله مرة واحدة.</div>';
  h+='</div>';
  APP.render(h,null);
  return;
};

})();
