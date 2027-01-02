/* Al-Taysir — reminder message, payment receipt, quick search, backup */
(function(){
'use strict';
var APP=window.APP;

/* ---------- reminder message for a late customer ---------- */
APP.reminderText=function(cid){
  var c=APP.customerOf(cid); if(!c) return '';
  var st=APP.customerState(c);
  var L=[];
  L.push('الأستاذ/ة '+c.name+'، تحية طيبة من '+APP.db.settings.company+'.');
  if(st.overdueAmt>0){
    L.push('عليكم متأخر بقيمة '+APP.money(st.overdueAmt)+' ج.م ('+st.overdueCount+' قسط).');
  } else {
    var nxt=null;
    st.contracts.forEach(function(k){
      var ks=APP.contractState(k);
      ks.sch.forEach(function(it){
        var un=APP.round2(it.amount-(it.paid||0));
        if(un>0.005 && (!nxt || it.due<nxt.due)) nxt={due:it.due, amount:un};
      });
    });
    if(nxt) L.push('القسط الجاي مستحق '+APP.fmtDate(nxt.due)+' بقيمة '+APP.money(nxt.amount)+' ج.م.');
  }
  L.push('إجمالي المتبقي: '+APP.money(st.balance)+' ج.م.');
  L.push('لو الدفع تم بالفعل، ابعتلنا صورة الإيصال ونحدّث الحساب. شكراً لتعاملكم معنا.');
  return L.join('\n');
};
APP.sendReminder=function(cid){
  var txt=APP.reminderText(cid);
  if(window.A && A.shareText) A.shareText(txt); else APP.toast('المشاركة غير متاحة');
};

/* ---------- payment receipt ---------- */
APP.receiptData=function(paymentId){
  var p=APP.db.payments.filter(function(x){ return x.id===paymentId; })[0];
  if(!p) return null;
  var k=APP.db.contracts.filter(function(x){ return x.id===p.contractId; })[0];
  if(!k) return null;
  var c=APP.customerOf(k.customerId), ks=APP.contractState(k);
  return {p:p, k:k, c:c, ks:ks};
};
APP.receiptText=function(paymentId){
  var d=APP.receiptData(paymentId); if(!d) return '';
  return [APP.db.settings.company+' — إيصال استلام',
    'العميل: '+d.c.name,
    'المبلغ: '+APP.money(d.p.amount)+' ج.م',
    'التاريخ: '+APP.fmtDate(d.p.date),
    'طريقة الدفع: '+(d.p.method||'كاش'),
    'العقد: '+(d.k.item||'عقد'),
    'المتبقي بعد الدفعة: '+APP.money(d.ks.balance)+' ج.م',
    'شكراً لتعاملكم معنا.'].join('\n');
};
APP.shareReceiptText=function(paymentId){
  var t=APP.receiptText(paymentId);
  if(window.A && A.shareText) A.shareText(t); else APP.toast('المشاركة غير متاحة');
};
APP.shareReceiptImage=function(paymentId){
  var d=APP.receiptData(paymentId); if(!d) return;
  var img=new Image();
  img.onload=function(){
    var W=760, H=980, cv=document.createElement('canvas');
    cv.width=W; cv.height=H;
    var x=cv.getContext('2d');
    x.fillStyle='#fff'; x.fillRect(0,0,W,H);
    x.direction='rtl'; x.textAlign='right';
    var lw=150, lh=lw*img.height/img.width;
    x.drawImage(img, W/2-lw/2, 28, lw, lh);
    var y=28+lh+40;
    x.fillStyle='#0E3D22'; x.font='700 27px "Noto Sans Arabic",sans-serif';
    x.fillText('إيصال استلام', W-45, y);
    x.fillStyle='#6B7A70'; x.font='400 17px "Noto Sans Arabic",sans-serif';
    x.textAlign='left'; x.fillText(APP.fmtDate(d.p.date), 45, y); x.textAlign='right';
    y+=36;
    x.strokeStyle='#E7ECE8'; x.beginPath(); x.moveTo(45,y); x.lineTo(W-45,y); x.stroke(); y+=46;
    x.fillStyle='#14211A'; x.font='700 40px "Noto Kufi Arabic",sans-serif';
    x.fillText(APP.money(d.p.amount)+' ج.م', W-45, y); y+=20;
    x.strokeStyle='#F1F4F1'; x.beginPath(); x.moveTo(45,y); x.lineTo(W-45,y); x.stroke(); y+=44;
    var rows=[['العميل', d.c.name], ['العقد', d.k.item||'عقد'], ['طريقة الدفع', d.p.method||'كاش'],
              ['المتبقي بعد الدفعة', APP.money(d.ks.balance)+' ج.م']];
    rows.forEach(function(r){
      x.fillStyle='#6B7A70'; x.font='400 18px "Noto Sans Arabic",sans-serif';
      x.fillText(r[0], W-45, y);
      x.fillStyle='#14211A'; x.font='600 18px "Noto Sans Arabic",sans-serif';
      x.textAlign='left'; x.fillText(String(r[1]), 45, y); x.textAlign='right';
      y+=42;
    });
    x.fillStyle='#9AA69D'; x.font='400 15px "Noto Sans Arabic",sans-serif'; x.textAlign='center';
    x.fillText(APP.db.settings.subtitle+' · '+APP.db.settings.company, W/2, H-40);
    var data=cv.toDataURL('image/png');
    if(window.A && A.shareImage) A.shareImage(data); else APP.toast('تعذر المشاركة');
  };
  img.onerror=function(){ APP.toast('تعذر إنشاء الإيصال'); };
  img.src=(window.APP_LOGO_DATA||'logo.png');
};
/* إيصال الدفع كصورة يتبعت على واتساب من شير الأندرويد */
APP.shareReceiptImage=function(pid){
  var m=APP.docModel('receipt',pid);
  if(!m){ APP.toast('مفيش بيانات للإيصال'); return; }
  APP.docImage(m, function(dataUrl){
    if(!dataUrl){ APP.toast('مش قادر أجهّز صورة الإيصال'); return; }
    try{ if(window.A && A.shareImage){ A.shareImage(dataUrl); return; } }catch(e){}
    APP.toast('المشاركة على الأندرويد بس');
  });
};
APP.openReceipt=function(paymentId){
  var d=APP.receiptData(paymentId); if(!d) return;
  var ov=document.createElement('div'); ov.id='overlay';
  ov.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>إيصال دفع</h1></div><div class="scroll">'+
    '<div class="paper"><div class="ph"><img src="logo.png"></div>'+
    '<div style="padding:12px 15px"><div style="font-family:\'Noto Kufi Arabic\',sans-serif;font-size:26px;font-weight:700;color:#0E3D22;direction:ltr;text-align:right">'+APP.money(d.p.amount)+' ج.م</div>'+
    '<div style="font-size:11.5px;color:#6B7A70;margin-top:2px">'+APP.fmtDate(d.p.date)+' · '+(d.p.method||'كاش')+'</div></div>'+
    '<div style="padding:0 15px 14px">'+
      '<div class="tt"><span>العميل</span><b>'+APP.esc(d.c.name)+'</b></div>'+
      '<div class="tt"><span>العقد</span><b>'+APP.esc(d.k.item||'عقد')+'</b></div>'+
      '<div class="tt"><span>المتبقي بعد الدفعة</span><b>'+APP.money(d.ks.balance)+'</b></div>'+
    '</div></div>'+
    '<button class="btn" onclick="APP.shareReceiptImage(\''+paymentId+'\')">إرسال الإيصال صورة على واتساب</button>'+
    '<button class="btn ghost" onclick="APP.waReceipt(\''+paymentId+'\')">إرسال نص الإيصال على واتساب</button>'+
    '<button class="btn ghost" onclick="APP.imgReceipt(\''+paymentId+'\')">مشاركة الإيصال كصورة مطبوعة</button>'+
    '<button class="btn ghost" onclick="APP.printDoc(\'receipt\',\''+paymentId+'\')">طباعة الإيصال</button>'+
    '<button class="btn ghost" onclick="APP.tpPrintReceipt(\''+paymentId+'\')">طباعة على طابعة حرارية (بلوتوث / شبكة)</button>'+
    '<button class="btn ghost" onclick="APP.shareReceiptText(\''+paymentId+'\')">مشاركة كنص</button>'+
    APP.paymentPhotos(paymentId)+
    '<button class="btn ghost" onclick="APP.closeOverlay()">إغلاق</button></div></div>';
  document.body.appendChild(ov);
};

/* ---------- quick search on home ---------- */
/* النتايج بتظهر تحت الخانة وإنت بتكتب — مفيش تنقّل ولا إعادة رسم، فالكيبورد بيفضل مفتوح */
APP.quickSearch=function(v){
  APP._q=v;
  var el=document.getElementById('qs-res');
  if(!el) return;
  el.innerHTML=APP.qsHtml();
};
APP.qsHtml=function(){
  var q=(APP._q||'').trim();
  if(!q) return '';
  var rows=APP.db.customers.filter(function(c){
    return !c.archived && ((c.name||'').indexOf(q)>=0 || (c.phone||'').indexOf(q)>=0);
  });
  if(!rows.length) return '<div class="card" style="margin-bottom:10px"><div class="empty">مفيش عميل بالاسم أو الرقم ده</div></div>';
  var top=rows.slice(0,5).map(function(c){
    var st=APP.customerState(c);
    return '<button class="row" onclick="APP.go(\'#/customer/'+c.id+'\')"><div class="av">'+APP.PERSON+'</div>'+
      '<div><div class="nm">'+APP.esc(c.name)+'</div><div class="meta">'+st.contracts.length+' عقد · متبقي '+APP.money(st.balance)+'</div></div>'+
      '<div class="end"><div class="amt">'+APP.money(st.balance)+'</div></div></button>';
  }).join('');
  var more = rows.length>5 ? ('<button class="row" onclick="APP.go(\'#/customers\')"><div class="av">'+APP.PERSON+'</div>'+
      '<div><div class="nm">عرض كل النتائج ('+rows.length+')</div><div class="meta">في شاشة العملاء</div></div></button>') : '';
  return '<div class="card" style="margin-bottom:10px">'+top+more+'</div>';
};

/* ---------- backup ---------- */
APP.backupJson=function(){ return JSON.stringify({version:2, exportedAt:new Date().toISOString(), db:APP.portableDb()}); };
APP.backupFileName=function(){ return 'taysir-backup-'+APP.today()+'.zip'; };
APP.excelFileName=function(){ return 'taysir-'+APP.today()+'.xlsx'; };
/* بصمة سريعة للبيانات — بنقارنها عشان ما نكتبش نسخة جديدة لو مفيش حاجة اتغيرت.
   من غير بيانات النسخ نفسها (آخر نسخة/اليوم/البصمة) عشان ما تغيّرش البصمة بنفسها. */
APP.backupHash=function(){
  var d=APP.portableDb(), st=Object.assign({}, d.settings||{});
  delete st.lastBackupAt; delete st.lastBackupDay; delete st.lastBackupHash;
  var copy={}, k;
  for(k in d){ if(k!=='settings') copy[k]=d[k]; }
  copy.settings=st;
  var s=JSON.stringify(copy), h=5381, i;
  for(i=0;i<s.length;i++){ h=(((h<<5)+h)^s.charCodeAt(i))>>>0; }
  return s.length+':'+h.toString(36);
};
APP.markBackup=function(ok,hash){
  if(ok===false) return false;
  var s=APP.db.settings||{};
  s.lastBackupAt=new Date().toISOString();
  s.lastBackupDay=APP.today();
  if(hash) s.lastBackupHash=hash;
  APP.save();
  if(window.A && A.pruneBackups){ try{ A.pruneBackups(7); }catch(e){} }   /* آخر ٧ نسخ بس */
  if(APP.backupState) APP.backupState();
  return true;
};
/* «نسخة الآن» — بتكتب دايمًا */
APP.backupNow=function(){
  if(APP.zipLocked()){ APP.toast('التشفير مفعّل — اكتب كلمة السر من الإعدادات الأول'); return; }
  var json=APP.backupJson(), name=APP.backupFileName(), hash=APP.backupHash();
  if(window.A && A.saveBackupZip && APP.hasBackupFolder()){
    var ok=A.saveBackupZip(name, json);
    if(ok===false){ APP.toast('النسخة فشلت — جرّب تختار المجلد تاني'); return; }
    APP.markBackup(ok, hash); APP.toast('اتحفظت نسخة ZIP على المجلد (البيانات والصور والمستندات)'); return; }
  if(window.A && A.saveBackup && APP.hasBackupFolder()){ A.saveBackup(name.replace('.zip','.json'), json); APP.markBackup(true, hash); APP.toast('اتحفظت نسخة على المجلد'); return; }
  if(window.A && A.shareTextFile){ A.shareTextFile('taysir-backup-'+APP.today()+'.json', json); return; }
  APP.toast('النسخ غير متاح');
};
APP.hasBackupFolder=function(){ return !!(window.A && A.hasBackupFolder && A.hasBackupFolder()); };
APP.pickBackupFolder=function(){
  if(window.A && A.pickBackupFolder){ A.pickBackupFolder(); }
  else APP.toast('اختيار المجلد متاح على الأندرويد بس');
};
/* التلقائي: نسخة واحدة في اليوم، ومش بيكتب لو البيانات ما اتغيرتش من آخر نسخة */
/* نسخة داخلية يومية جوه التطبيق — بتشتغل حتى لو مفيش مجلد متحدد،
   عشان التنبيه ما يقولش «مفيش نسخة» والجهاز أصلًا مالوش مكان للنسخ. */
APP.localBackup=function(){
  try{
    var s=APP.db.settings||{}, today=APP.today();
    if(s.lastBackupDay===today) return false;
    var json=APP.backupJson(), hash=APP.backupHash();
    localStorage.setItem('taysir_auto_'+today, json);
    var keys=[], i;
    for(i=0;i<localStorage.length;i++){
      var k=localStorage.key(i);
      if(k && k.indexOf('taysir_auto_')===0) keys.push(k);
    }
    keys.sort();
    while(keys.length>3){ try{ localStorage.removeItem(keys.shift()); }catch(e){} }
    APP.markBackup(true, hash);
    return true;
  }catch(e){ return false; }
};
APP.autoBackup=function(){
  try{
    if(!(window.A && APP.hasBackupFolder())){ APP.localBackup(); return; }
    if(APP.zipLocked()) return;   /* مستني كلمة السر — مش بنكتب نسخة غير مشفّرة */
    var s=APP.db.settings||{}, today=APP.today();
    if(s.lastBackupDay===today) return;
    var json=APP.backupJson(), hash=APP.backupHash();
    if(s.lastBackupHash && s.lastBackupHash===hash){
      /* البيانات زي ما هي — الملف اللي على المجلد لسه مطابق، مش محتاج نكتبه من الأول */
      s.lastBackupDay=today; s.lastBackupAt=new Date().toISOString(); APP.save();
      if(APP.backupState) APP.backupState();
      return;
    }
    if(window.A && A.saveBackupZip){ APP.markBackup(A.saveBackupZip(APP.backupFileName(), json), hash); return; }
    if(window.A && A.saveBackup){ A.saveBackup('taysir-backup-'+today+'.json', json); APP.markBackup(true, hash); }
  }catch(e){}
};

/* «ارفع على درايف» — بيجهّز الملفين (ZIP كامل + Excel للقراءة) ويفتح شير أندرويد مرة واحدة */
APP.uploadDrive=function(){
  if(APP.zipLocked()){ APP.toast('التشفير مفعّل — اكتب كلمة السر من الإعدادات الأول'); return; }
  var day=APP.today(), zipName=APP.backupFileName(), xlsName=APP.excelFileName();
  var json=APP.backupJson(), hash=APP.backupHash(), b64=null;
  try{ b64=APP.xlsx(APP.allDataSheets(), xlsName); }catch(e){ b64=null; }
  if(!b64){ APP.toast('مش قادر أجهّز ملف الإكسل'); return; }
  if(window.A && A.shareBackupAndExcel){
    var ok=false;
    try{ ok=A.shareBackupAndExcel(zipName, json, xlsName, b64); }catch(e){ ok=false; }
    if(ok===false){ APP.toast('مش قادر أفتح شير درايف'); return; }
    /* فتح الشير مش دليل إن الملف اترفع — بنسأل قبل ما نحسبها نسخة */
    APP.askBox('اترفعت النسخة؟',
      'الملفين اتفتحوا في شير درايف. اتأكدت إنهم اترفعوا فعلًا؟',
      function(){ APP.markBackup(true, hash); APP.toast('اتحسبت نسخة — اترفعت على درايف'); },
      'اترفعت', 'لسه');
    return;
  }
  /* على الكمبيوتر أو لو الجسر مش موجود: نزّل الإكسل بس */
  APP.saveFile(xlsName, b64, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  APP.toast('الإكسل اتنزّل — الرفع على درايف من الموبايل');
};

/* ---------- الرفع المباشر على درايف: مجلد ثابت، إعداد مرة واحدة ---------- */
APP.driveUpCfg=function(){ var s=APP.db.settings||{}; return {url:String(s.driveUrl||'').trim(), token:String(s.driveToken||'').trim()}; };
APP.driveUpReady=function(){ var c=APP.driveUpCfg(); return !!(c.url&&c.token); };
APP.driveUpSet=function(url,token){
  var s=APP.db.settings;
  s.driveUrl=String(url||'').trim(); s.driveToken=String(token||'').trim();
  APP.save(); APP.toast('إعداد الرفع اتحفظ'); APP.VIEWS.settings();
};
APP.driveUpWhenTxt=function(){
  var s=APP.db.settings||{}; if(!s.lastDriveUpAt) return '';
  var d=new Date(s.lastDriveUpAt); if(!isFinite(d.getTime())) return '';
  var days=Math.floor((Date.now()-d.getTime())/86400000);
  var hh=d.getHours(), mm=d.getMinutes(), ap=hh<12?'ص':'م', h12=hh%12; if(!h12) h12=12;
  var tm=h12+':'+(mm<10?'0':'')+mm+' '+ap;
  if(days<=0) return 'النهاردة '+tm;
  if(days===1) return 'امبارح '+tm;
  return 'من '+days+' يوم ('+d.getDate()+'/'+(d.getMonth()+1)+'/'+d.getFullYear()+' '+tm+')';
};
APP.driveUpLine=function(){
  var c=APP.driveUpCfg();
  if(!c.url||!c.token) return 'الرفع المباشر مش متظبط — الإعداد مرة واحدة من تحت';
  var w=APP.driveUpWhenTxt();
  return 'الرفع المباشر متظبط · '+(w?('آخر رفع '+w):'لسه مرفعتش منه');
};
APP.driveUpState=function(txt,kind){ var el=document.getElementById('du-state'); if(!el) return; el.textContent=txt;
  el.style.color=(kind==='ok'?'#1B6B3A':(kind==='err'?'#B3261E':'#6B7A70')); };
/* الزرار: يرفع النسخة على المجلد الثابت. لو الإعداد مش موجود أو الجسر مش موجود بيقول السبب */
APP.driveUp=function(){
  var c=APP.driveUpCfg();
  if(!c.url||!c.token){ APP.toast('ظبط رابط الرفع والمفتاح من «إعداد الرفع المباشر» الأول'); return; }
  if(APP.zipLocked()){ APP.toast('التشفير مفعّل — اكتب كلمة السر من الإعدادات الأول'); return; }
  if(!(window.A&&A.driveUpload)){
    /* على الكمبيوتر/المتصفح: نزّل ملف النسخة وهو يرفعه بنفسه */
    try{ APP.saveFile('taysir-backup-'+APP.today()+'.json', APP.backupJson(), 'application/json'); }catch(e){}
    APP.toast('الرفع المباشر على الموبايل — النسخة اتنزّلت هنا');
    return;
  }
  APP.driveUpState('بيترفع على درايف…','');
  try{ A.driveUpload(c.url, c.token, APP.backupFileName(), APP.backupJson()); }
  catch(e){ APP.driveUpState('الرفع فشل: '+String((e&&e.message)||e),'err'); }
};
/* الرد من الجسر */
window.__driveUp=function(res){
  var r=String(res==null?'':res);
  if(r==='ok'){
    var s=APP.db.settings; s.lastDriveUpAt=new Date().toISOString(); APP.save();
    if(APP.markBackup) APP.markBackup(true, APP.backupHash());
    APP.driveUpState('اترفعت على درايف ✔ · '+APP.driveUpWhenTxt(),'ok');
    APP.toast('اترفعت على درايف ✔');
    return;
  }
  if(r==='sent'){
    APP.driveUpState('اتبعتت — بص على مجلد درايف يتأكد إن الملف وصل','');
    APP.toast('اتبعتت — اتأكد من مجلد درايف');
    return;
  }
  var msg=r.replace(/^err:/,'')||'خطأ غير معروف';
  APP.driveUpState('الرفع فشل: '+msg,'err');
  APP.toast('الرفع فشل — جرّب «ارفع من شير أندرويد»');
};
/* «آخر نسخة» بالتاريخ والوقت */
APP.backupWhenTxt=function(){
  var s=APP.db.settings||{};
  if(!s.lastBackupAt) return '';
  var d=new Date(s.lastBackupAt);
  if(!isFinite(d.getTime())) return '';
  var days=Math.floor((Date.now()-d.getTime())/86400000);
  var hh=d.getHours(), mm=d.getMinutes(), ap=hh<12?'ص':'م', h12=hh%12; if(!h12) h12=12;
  var tm=h12+':'+(mm<10?'0':'')+mm+' '+ap;
  if(days<=0) return 'النهاردة '+tm;
  if(days===1) return 'امبارح '+tm;
  return 'من '+days+' يوم ('+d.getDate()+'/'+(d.getMonth()+1)+'/'+d.getFullYear()+' '+tm+')';
};

/* ---------- notifications + backup state ---------- */
APP.notifOn=function(){ try{ return !!(window.A && A.notifOn && A.notifOn()); }catch(e){ return false; } };
APP.toggleNotif=function(){
  if(!(window.A && A.setNotif)){ APP.toast('الإشعارات على الأندرويد بس'); return; }
  var on=!APP.notifOn();
  try{ A.setNotif(on); }catch(e){}
  APP.toast(on?'الإشعارات اتفعلت':'الإشعارات اتقفلت');
  setTimeout(function(){ APP.VIEWS.settings(); }, 250);
};
/* ---------- حالة الإشعارات + تجربة فورية ---------- */
APP.notifState=function(){ try{ return JSON.parse((window.A&&A.notifState)?A.notifState():'{}'); }catch(e){ return {}; } };
APP.notifLine=function(){
  var st=APP.notifState();
  if(!window.A || !A.notifState) return 'الإشعارات على الأندرويد بس';
  if(!st.on) return 'مقفول — شغّله من المفتاح';
  var bits=[];
  bits.push(st.perm?'الإذن مسموح':'الإذن مرفوض — اسمحه من إعدادات الموبايل');
  if(st.channel===0) bits.push('قناة الإشعارات مقفولة من إعدادات الموبايل');
  else if(st.channel>0) bits.push('القناة موجودة');
  bits.push(st.exact?'المنبّه بيظبط على ٩ الصبح':'المنبّه مش مسموح يظبط (اسمح بالمنبهات والتذكيرات)');
  if(st.lastDay) bits.push('آخر تنبيه اتبعت: '+st.lastDay);
  return bits.join(' · ');
};
APP.notifTest=function(){
  if(!(window.A&&A.notifTest)){ APP.toast('الإشعارات على الأندرويد بس'); return; }
  var ok=false;
  try{ ok=A.notifTest(); }catch(e){}
  APP.toast(ok?'اتبعت إشعار تجريبي — بص على شريط الإشعارات':'الإشعار مش اتبعت — الإذن أو القناة مقفولة');
};
APP.notifExact=function(){ try{ if(window.A&&A.notifExactSettings) A.notifExactSettings(); }catch(e){} };
APP.backupState=function(){
  var el=document.getElementById('bk-state');
  if(!el) return;
  el.textContent = APP.hasBackupFolder()? 'المجلد متحدد — النسخ التلقائي شغال' : 'مفيش مجلد متحدد — النسخ التلقائي متوقف';
};

/* ---------- تشفير النسخة الاحتياطية (AES-256) ---------- */
APP.zipPassOn=function(){ try{ return !!(window.A && A.hasZipPass && A.hasZipPass()); }catch(e){ return false; } };
APP.encEnabled=function(){ try{ return !!(window.A && A.encEnabled && A.encEnabled()); }catch(e){ return false; } };
APP.zipLocked=function(){ try{ return !!(window.A && A.zipLocked && A.zipLocked()); }catch(e){ return false; } };
APP.openZipPass=function(){
  var on=APP.zipPassOn(), locked=APP.zipLocked();
  var d=document.createElement('div'); d.id='overlay';
  d.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>'+(on?'تغيير كلمة سر التشفير':'تشفير النسخة الاحتياطية')+'</h1></div>'+
    '<div class="scroll">'+
    '<div class="card" style="padding:12px 13px"><div class="meta">كلمة السر بتشفّر النسخ الاحتياطية (AES-256) وبتتفتح بـ7-Zip على الكمبيوتر. مش بتتخزن في التطبيق ولا في أي ملف — بتفضل في الذاكرة بس، فلو قفلت التطبيق هتكتبها تاني.</div></div>'+
    '<div class="inp"><label>'+(locked?'كلمة السر':'كلمة السر (٤ حروف على الأقل)')+'</label><input type="password" id="zp-pass" autocomplete="off"></div>'+
    (locked?'':'<div class="inp"><label>تأكيد كلمة السر</label><input type="password" id="zp-pass2" autocomplete="off"></div>')+
    '<div style="font-size:10.5px;color:#8A6A1F;line-height:1.8;margin:6px 2px">لو نسيت كلمة السر مش هتقدر تفتح النسخ المشفّرة — التطبيق مش بيحتفظ بيها ومفيش طريقة يسترجعها.</div>'+
    '<button class="btn" onclick="APP.saveZipPass()">'+(on?'تغيير كلمة السر':'تفعيل التشفير')+'</button>'+
    (on?'<button class="btn ghost" onclick="APP.clearZipPass()">اقفل التشفير</button>':'')+
    '<button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button><div style="height:12px"></div></div></div>';
  document.body.appendChild(d);
};
APP.saveZipPass=function(){
  var a=document.getElementById('zp-pass'), b=document.getElementById('zp-pass2');
  var v=(a&&a.value)||'', v2=(b&&b.value)||'';
  var locked=APP.zipLocked();
  if(!locked && v.length<4){ APP.toast('كلمة السر ٤ حروف على الأقل'); return; }
  if(!v){ APP.toast('اكتب كلمة السر'); return; }
  if(!locked && v!==v2){ APP.toast('التأكيد مش مطابق'); return; }
  if(!(window.A && A.setZipPass)){ APP.toast('التشفير على الأندرويد بس'); return; }
  try{ A.setZipPass(v); }catch(e){ APP.toast('مش قادر أفعّل التشفير'); return; }
  APP.closeOverlay(); APP.toast('التشفير اتفعّل — النسخ الجاية مشفّرة');
  APP.VIEWS.settings();
};
APP.clearZipPass=function(){
  try{ if(window.A && A.clearZipPass) A.clearZipPass(); }catch(e){}
  APP.closeOverlay(); APP.toast('التشفير اتقفل — النسخ الجاية عادية');
  APP.VIEWS.settings();
};
/* بتتنادى من الجافا لما النسخة المشفّرة تحتاج كلمة سر */
APP.askZipPass=function(name, wrong){
  var d=document.createElement('div'); d.id='overlay';
  d.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>كلمة سر النسخة</h1></div>'+
    '<div class="scroll">'+
    '<div class="card" style="padding:12px 13px"><div class="nm">'+APP.esc(name||'نسخة مشفّرة')+'</div>'+
    '<div class="meta">'+(wrong?'كلمة السر غلط — جرّب تاني.':'النسخة دي مشفّرة AES-256. اكتب كلمة السر اللي حطّتها وقت النسخ.')+'</div></div>'+
    '<div class="inp"><label>كلمة السر</label><input type="password" id="zp-ask" autocomplete="off"></div>'+
    '<button class="btn" onclick="APP.submitZipPass()">افتح النسخة</button>'+
    '<button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button><div style="height:12px"></div></div></div>';
  document.body.appendChild(d);
};
APP.submitZipPass=function(){
  var el=document.getElementById('zp-ask'), v=(el&&el.value)||'';
  if(!v){ APP.toast('اكتب كلمة السر'); return; }
  try{ if(window.A && A.setZipPass) A.setZipPass(v); }catch(e){}
  APP.closeOverlay();
  setTimeout(function(){ try{ A.readBackup(); }catch(e){} }, 250);
};

/* ---------- due list for native notifications ---------- */
APP.pushDueList=function(){
  try{
    if(!window.A || !A.saveDueList) return;
    var today=APP.today(), end=APP.addDays(today,75), out=[], over=[], overSum=0, oldest='';
    APP.openInstallments().forEach(function(x){
      if(x.due<today){
        over.push(x); overSum+=x.amount;
        if(!oldest || x.due<oldest) oldest=x.due;
        return;
      }
      if(x.due<=end){
        var k=(APP.db.contracts||[]).filter(function(c){ return c.id===x.kid; })[0]||{};
        out.push({d:x.due, n:x.name, a:APP.money(x.amount), i:x.item||'',
                  c:x.cid||'', k:x.kid||'', x:x.n||0, m:k.months||0});
      }
    });
    /* وعود السداد اللي فات ميعادها — بتظهر في إشعار الموبايل كمان، مش في الشاشة بس */
    var lateProm=(APP.db.promises||[]).filter(function(w){ return APP.promiseStatus(w)==='late'; })
      .sort(function(a,b){ return a.date<b.date?-1:1; });
    var promSum=APP.round2(lateProm.reduce(function(a,w){ return a+(+w.amount||0); },0));
    var promList=lateProm.slice(0,8).map(function(w){
      var c=APP.customerOf(w.customerId)||{};
      return {name:c.name||'', a:APP.money(w.amount), d:APP.fmtDate(w.date)};
    });
    A.saveDueList(JSON.stringify({items:out, overdue:{n:over.length, a:APP.round2(overSum), oldest:oldest},
      promises:{n:lateProm.length, a:promSum, list:promList}}));
    if(APP.pushDailySummary) APP.pushDailySummary();
  }catch(e){}
};
})();
