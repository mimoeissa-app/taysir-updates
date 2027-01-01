/* Al-Taysir — تصدير واستيراد قائمة المساهمين من جوه البرنامج
   الملف اللي بيطلع هو نفسه اللي بيرجع. الاستيراد بيستبدل القائمة كلها بعد معاينة قبل/بعد
   ونسخة احتياطية تلقائية — ومفيش أي كتابة قبل الموافقة. */
(function(){
'use strict';
var APP=window.APP;

/* ---------- أرقام وتواريخ ---------- */
function toNum(v){
  var s=String(v==null?'':v).replace(/[\u0660-\u0669]/g,function(d){ return String(d.charCodeAt(0)-0x0660); })
        .replace(/[^\d.\-]/g,'');
  var n=parseFloat(s);
  return isFinite(n)?APP.round2(n):0;
}
function toISO(v){
  var s=String(v==null?'':v).trim();
  if(!s) return '';
  s=s.replace(/[\u0660-\u0669]/g,function(d){ return String(d.charCodeAt(0)-0x0660); });
  var m=/^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if(m) return m[1]+'-'+('0'+m[2]).slice(-2)+'-'+('0'+m[3]).slice(-2);
  m=/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/.exec(s);
  if(m) return m[3]+'-'+('0'+m[2]).slice(-2)+'-'+('0'+m[1]).slice(-2);
  m=/^(\d{4})\/(\d{1,2})\/(\d{1,2})/.exec(s);
  if(m) return m[1]+'-'+('0'+m[2]).slice(-2)+'-'+('0'+m[3]).slice(-2);
  return '';
}
function isTotal(v){
  var n=norm(v).replace(/\s+/g,'');
  return n==='الاجمالي' || n==='اجمالي' || n==='total' || n==='المجموع';
}
function norm(s){
  return String(s==null?'':s).replace(/[\u064B-\u0652\u0640]/g,'')
    .replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/\s+/g,' ').trim();
}

/* ---------- التصدير ---------- */
APP.partnersExportSheets=function(){
  var list=APP.realPartners();
  var rowsBy=APP.partnerRows?APP.partnerRows():[];
  var prows=list.map(function(p){
    var rr=rowsBy.filter(function(x){ return x.id===p.id; })[0]||{};
    return [p.name||'', APP.round2(+p.amount||0), (p.amountDate||''), (p.endDate||''), (p.note||''),
            (APP.pMembers(p)||[]).map(function(m){ return m.name; }).join(' | '),
            APP.round2(rr.withdrawn||0), APP.round2(rr.wdProfit||0), APP.round2(rr.wdCapital||0)];
  });
  var total=list.reduce(function(a,p){ return APP.round2(a+(+p.amount||0)); },0);
  prows.push(['الإجمالي', total, '', '', '', '',
    prows.reduce(function(a,r){ return APP.round2(a+r[6]); },0),
    prows.reduce(function(a,r){ return APP.round2(a+r[7]); },0),
    prows.reduce(function(a,r){ return APP.round2(a+r[8]); },0)]);
  var wrows=(APP.withdrawalsList?APP.withdrawalsList():[]).map(function(w){
    var o=APP.wdOwner(w.partnerId)||{};
    var nm=w.partnerId==='__mgmt__' ? 'إدارة الشركة' : ((o.partner&&o.partner.name)||'');
    var mem=(o.member&&o.member.name)||'';
    var sp=APP.wdSplit? APP.wdSplit(w) : {amount:APP.round2(+w.amount||0), profit:APP.round2(+w.amount||0)-(APP.round2(+w.fromCapital||0)), capital:APP.round2(+w.fromCapital||0)};
    return [nm, mem, (w.date||''), sp.amount, sp.profit, sp.capital, (w.note||'')];
  });
  var wtot=wrows.reduce(function(a,r){ return APP.round2(a+r[3]); },0);
  var wtotP=wrows.reduce(function(a,r){ return APP.round2(a+r[4]); },0);
  var wtotC=wrows.reduce(function(a,r){ return APP.round2(a+r[5]); },0);
  wrows.push(['الإجمالي','','',wtot,wtotP,wtotC,'']);
  return [
    {name:'المساهمين', title:'قائمة المساهمين — '+(APP.db.settings.company||'التيسير')+' — '+APP.fmtDate(APP.today()),
     cols:[{h:'المساهم',w:26,num:false},{h:'المبلغ',w:15},{h:'تاريخ الدخول',w:14,num:false},
           {h:'تاريخ النهاية',w:14,num:false},{h:'ملاحظة',w:28,num:false},{h:'أسماء فرعية',w:22,num:false},
           {h:'المسحوبات',w:14},{h:'من الربح',w:14},{h:'من رأس المال',w:14}],
     rows:prows},
    {name:'مسحوبات المساهمين', title:'مسحوبات المساهمين حتى '+APP.fmtDate(APP.today()),
     cols:[{h:'المساهم',w:24,num:false},{h:'الاسم الفرعي',w:18,num:false},{h:'التاريخ',w:14,num:false},
           {h:'المبلغ',w:15},{h:'من الربح',w:15},{h:'من رأس المال',w:15},{h:'ملاحظة',w:30,num:false}],
     rows:wrows},
    {name:'إعدادات', title:'إعدادات المساهمين وقت التصدير',
     cols:[{h:'البند',w:26,num:false},{h:'القيمة',w:30,num:false}],
     rows:[['نسبة إدارة الشركة %', APP.adminPct()],
           ['أسماء نصيب الإدارة', ((APP.db.settings.adminNames||[]).join(' | ')||'—')],
           ['عدد المساهمين', list.length],
           ['تاريخ التصدير', APP.fmtDate(APP.today())],
           ['إصدار التطبيق', APP.VER]]}
  ];
};
APP.partnersExport=function(){
  APP.exportSheets(APP.partnersExportSheets(), 'Taysir-المساهمين-'+APP.today()+'.xlsx');
  if(APP.audit) APP.audit('تصدير قائمة المساهمين', APP.realPartners().length+' مساهم · '+((APP.db.withdrawals||[]).length)+' سحب');
};

/* ---------- قراءة الملف ---------- */
APP.partnersFilePicked=function(input){
  var f=input && input.files && input.files[0];
  if(!f) return;
  var fr=new FileReader();
  fr.onload=function(){ APP.partnersFileBuffer(f.name, fr.result); };
  fr.onerror=function(){ APP.toast('مش قادر أقرا الملف'); };
  fr.readAsArrayBuffer(f);
  try{ input.value=''; }catch(e){}
};
APP.partnersFileBuffer=function(name, buf){
  try{
    var sheets=APP.readXlsx(buf);
    var plan=APP.partnersPlan(sheets, name);
    APP._pimp={plan:plan, done:null};
    APP.go('#/partners-file'); APP.route();
  }catch(e){
    APP.toast('الملف مش مقروء: '+(e && e.message ? e.message : e));
  }
};
function pickSheet(sheets, re){
  var i;
  for(i=0;i<sheets.length;i++){ if(re.test(sheets[i].name||'')) return sheets[i]; }
  return null;
}
function headerMap(rows, must){
  var i,j;
  for(i=0;i<Math.min(rows.length,8);i++){
    var r=rows[i]||[], found=0, map={};
    for(j=0;j<r.length;j++){
      var c=norm(r[j]);
      if(/^المساهم/.test(c)||c==='الاسم') { map.name=j; found++; }
      else if(/^المبلغ/.test(c)) { map.amount=j; found++; }
      else if(/دخول|تاريخ المبلغ|البداية/.test(c)) map.from=j;
      else if(/النهاية|الخروج/.test(c)) map.end=j;
      else if(/ملاحظ/.test(c)) map.note=j;
      else if(/فرعي/.test(c)) map.members=j;
      else if(/^التاريخ/.test(c)) map.date=j;
    }
    if(map.name!==undefined && (map.amount!==undefined || map.date!==undefined)) return {idx:i, map:map};
  }
  return null;
}
APP.partnersPlan=function(sheets, fileName){
  var plan={fileName:fileName||'', partners:[], withdrawals:[], errors:[], rows:[], hasW:false};
  var sh=pickSheet(sheets, /مساهم/) || sheets[0];
  if(!sh) throw new Error('مفيش ورقة مساهمين');
  var hm=headerMap(sh.rows);
  if(!hm) throw new Error('مفيش عمود «المساهم» و«المبلغ» — الملف لازم يكون نفس ملف التصدير');
  var r, i;
  for(i=hm.idx+1;i<sh.rows.length;i++){
    r=sh.rows[i]||[];
    var nm=String(r[hm.map.name]==null?'':r[hm.map.name]).trim();
    var amt=hm.map.amount!==undefined?toNum(r[hm.map.amount]):0;
    if(!nm){
      if(amt>0) plan.errors.push({row:i+1, why:'صف فيه مبلغ من غير اسم مساهم'});
      continue;
    }
    if(isTotal(nm)) continue;
    if(amt<0){ plan.errors.push({row:i+1, why:'مبلغ سالب — «'+nm+'»'}); continue; }
    plan.partners.push({
      name:nm, amount:amt,
      amountDate:hm.map.from!==undefined?toISO(r[hm.map.from]):'',
      endDate:hm.map.end!==undefined?toISO(r[hm.map.end]):'',
      note:hm.map.note!==undefined?String(r[hm.map.note]||'').trim():'',
      members:(hm.map.members!==undefined?String(r[hm.map.members]||'').split('|'):[])
        .map(function(x){ return String(x||'').trim(); }).filter(function(x){ return !!x; })
    });
  }
  if(!plan.partners.length) plan.errors.push({row:0, why:'مفيش ولا مساهم في الملف'});

  var wsh=pickSheet(sheets, /مسحوب/);
  if(wsh){
    plan.hasW=true;
    var wh=headerMap(wsh.rows);
    if(wh){
      for(i=wh.idx+1;i<wsh.rows.length;i++){
        r=wsh.rows[i]||[];
        var wn=String(r[wh.map.name]==null?'':r[wh.map.name]).trim();
        var wa=wh.map.amount!==undefined?toNum(r[wh.map.amount]):0;
        var wd=wh.map.date!==undefined?toISO(r[wh.map.date]):'';
        var wmem=wh.map.members!==undefined?String(r[wh.map.members]||'').trim():'';
        if(!wn && !wa) continue;
        if(isTotal(wn)) continue;
        if(!wn){ plan.errors.push({row:i+1, why:'سحب من غير اسم مساهم'}); continue; }
        if(!wd){ plan.errors.push({row:i+1, why:'سحب من غير تاريخ — «'+wn+'»'}); continue; }
        if(wa<=0){ plan.errors.push({row:i+1, why:'سحب بمبلغ صفر أو ناقص — «'+wn+'»'}); continue; }
        plan.withdrawals.push({name:wn, member:wmem, date:wd, amount:wa,
                               note:wh.map.note!==undefined?String(r[wh.map.note]||'').trim():''});
      }
    }
  }

  /* السحب لازم يكون لصاحب موجود في القائمة الجديدة */
  var names={};
  plan.partners.forEach(function(p){ names[norm(p.name)]=true; });
  plan.withdrawals.forEach(function(w){
    if(norm(w.name).replace(/\s+/g,'')==='ادارهالشركه') return;
    if(!names[norm(w.name)]) plan.errors.push({row:0, why:'سحب باسم «'+w.name+'» وهو مش في قائمة المساهمين الجديدة'});
  });

  /* قبل / بعد */
  var before=APP.realPartners().map(function(p){
    return {name:p.name||'', amount:APP.round2(+p.amount||0), amountDate:p.amountDate||'', endDate:p.endDate||''};
  });
  var bmap={};
  before.forEach(function(p){ bmap[norm(p.name)]=p; });
  var amap={};
  plan.partners.forEach(function(p){ amap[norm(p.name)]=p; });
  var seen={};
  before.forEach(function(p){
    var k=norm(p.name); seen[k]=true;
    var a=amap[k];
    if(!a) plan.rows.push({name:p.name, before:p, after:null, st:'removed'});
    else if(Math.abs(a.amount-p.amount)>0.005 || (a.amountDate||'')!==(p.amountDate||'') || (a.endDate||'')!==(p.endDate||''))
      plan.rows.push({name:p.name, before:p, after:a, st:'changed'});
    else plan.rows.push({name:p.name, before:p, after:a, st:'same'});
  });
  plan.partners.forEach(function(a){
    var k=norm(a.name);
    if(!seen[k]) plan.rows.push({name:a.name, before:null, after:a, st:'new'});
  });

  var wBefore=(APP.withdrawalsList?APP.withdrawalsList():[]);
  plan.before={count:before.length, total:before.reduce(function(x,p){ return APP.round2(x+p.amount); },0),
               wCount:wBefore.length, wTotal:wBefore.reduce(function(x,w){ return APP.round2(x+(+w.amount||0)); },0)};
  plan.after={count:plan.partners.length, total:plan.partners.reduce(function(x,p){ return APP.round2(x+p.amount); },0),
              wCount:plan.hasW?plan.withdrawals.length:plan.before.wCount,
              wTotal:plan.hasW?plan.withdrawals.reduce(function(x,w){ return APP.round2(x+w.amount); },0):plan.before.wTotal};
  plan.counts={new:plan.rows.filter(function(r){ return r.st==='new'; }).length,
               changed:plan.rows.filter(function(r){ return r.st==='changed'; }).length,
               removed:plan.rows.filter(function(r){ return r.st==='removed'; }).length,
               same:plan.rows.filter(function(r){ return r.st==='same'; }).length};

  /* حماية: مسحوبات في سنة مقفولة مش هتتغيّر */
  if(plan.hasW && APP.isYearLocked){
    var lockedW=wBefore.filter(function(w){ return APP.isYearLocked(APP.yearOf(w.date)); });
    if(lockedW.length) plan.errors.push({row:0, why:'فيه '+lockedW.length+' سحب في سنة مقفولة — الاستيراد مش هيلمسها. افتح السنة أو استورد ملف من غير ورقة المسحوبات'});
  }
  return plan;
};

/* ---------- التطبيق ---------- */
function pruneBackups(){
  try{
    var keys=[], i;
    for(i=0;i<localStorage.length;i++){
      var k=localStorage.key(i);
      if(k && k.indexOf('taysir_imp_backup_')===0) keys.push(k);
    }
    keys.sort();
    while(keys.length>3) localStorage.removeItem(keys[0]), keys.shift();
  }catch(e){}
}
APP.partnersImportReset=function(){ APP._pimp=null; APP.go('#/partners-file'); APP.route(); };

APP.partnersApply=function(){
  var im=APP._pimp;
  if(!im || !im.plan) return;
  var plan=im.plan;
  if(plan.errors.length){ APP.toast('فيه '+plan.errors.length+' مشكلة في الملف — صلّحها الأول، مفيش حاجة اتطبقت'); return; }

  /* نسخة احتياطية قبل أي كتابة */
  var bkOk=false, bkName='taysir_imp_backup_'+Date.now();
  try{ localStorage.setItem(bkName, APP.backupJson()); bkOk=true; }catch(e){}
  try{
    if(window.A && A.saveBackup && APP.hasBackupFolder()){
      if(A.saveBackupZip) A.saveBackupZip('taysir-before-partners-'+APP.today()+'.zip', APP.backupJson());
      else A.saveBackup('taysir-before-partners-'+APP.today()+'.json', APP.backupJson());
    }
  }catch(e){}
  pruneBackups();

  var snapP=JSON.stringify(APP.db.partners||[]), snapW=JSON.stringify(APP.db.withdrawals||[]);
  try{
    var oldById={}, oldByName={};
    (APP.db.partners||[]).forEach(function(p){ oldById[p.id]=p; oldByName[norm(p.name)]=p; });
    var next=[], idByName={};
    plan.partners.forEach(function(p){
      var old=oldByName[norm(p.name)];
      var rec={id:(old&&old.id)||APP.uid('s'), name:p.name, amount:APP.round2(p.amount),
               amountDate:p.amountDate||'', note:p.note||''};
      if(p.endDate) rec.endDate=p.endDate;
      if(p.members && p.members.length){
        var oldM=(old&&APP.pMembers?APP.pMembers(old):[]);
        rec.members=p.members.map(function(nm,i){
          var hit=null;
          oldM.forEach(function(m){ if(norm(m.name)===norm(nm)) hit=m; });
          return {id:(hit&&hit.id)||('m'+(i+1)), name:nm};
        });
      }
      next.push(rec);
      idByName[norm(p.name)]=rec;
    });

    var nextW=(APP.db.withdrawals||[]).slice();
    if(plan.hasW){
      /* السحب في سنة مقفولة بيفضل زي ما هو */
      var keep=(APP.db.withdrawals||[]).filter(function(w){ return APP.isYearLocked && APP.isYearLocked(APP.yearOf(w.date)); });
      nextW=keep.slice();
      plan.withdrawals.forEach(function(w){
        var owner = norm(w.name).replace(/\s+/g,'')==='ادارهالشركه' ? null : idByName[norm(w.name)];
        var rec={id:APP.uid('w'), date:w.date, partnerId:owner?owner.id:'__mgmt__',
                 amount:APP.round2(w.amount), method:'كاش', note:w.note||'', createdAt:new Date().toISOString(), imp:1};
        if(w.member && owner){
          var mm=(owner.members||[]).filter(function(m){ return norm(m.name)===norm(w.member); })[0];
          if(mm) rec.memberId=mm.id;
        }
        nextW.push(rec);
      });
    }
    APP.db.partners=next;
    APP.db.withdrawals=nextW;
    APP.save();
  }catch(e){
    try{ APP.db.partners=JSON.parse(snapP); APP.db.withdrawals=JSON.parse(snapW); APP.save(); }catch(e2){}
    APP.toast('الاستيراد فشل — رجّعت القائمة زي ما كانت');
    return;
  }
  if(APP.audit) APP.audit('استيراد قائمة المساهمين',
    'استبدال كامل للقائمة من ملف '+plan.fileName+' — '+plan.after.count+' مساهم · '+plan.counts.new+' جديد · '+plan.counts.changed+' متغيّر · '+plan.counts.removed+' اتشال · '+
    (plan.hasW? (plan.withdrawals.length+' سحب بإجمالي '+APP.money(plan.after.wTotal)) : 'المسحوبات زي ما هي'));
  im.done={n:plan.after.count, w:plan.after.wCount, wTotal:plan.after.wTotal, backup:bkOk, file:plan.fileName};
  APP.go('#/partners-file'); APP.route();
  APP.toast('اتطبّق: قائمة المساهمين اتستبدلت');
};

/* ---------- الشاشة ---------- */
APP.VIEWS.partnersFile=function(){
  var im=APP._pimp||{};
  var h=APP.header({back:'APP.go(\'#/partners\')', title:'تصدير واستيراد المساهمين', sub:'ملف واحد يطلع ويرجع بين الأجهزة'});
  h+='<div class="scroll">';

  if(im.done){
    var d=im.done;
    h+='<div class="card" style="padding:14px 13px"><div class="nm" style="font-size:15px">تم الاستيراد</div>'+
       '<div class="meta" style="margin-top:6px">القائمة بقت <b>'+d.n+'</b> مساهم · <b>'+d.w+'</b> سحب بإجمالي <b>'+APP.money(d.wTotal)+'</b></div>'+
       '<div class="meta" style="margin-top:6px">'+(d.backup?'اتعملت نسخة احتياطية قبل التطبيق (محفوظة جوه التطبيق — آخر 3 نسخ).':'النسخة الاحتياطية اتحفظت على مجلد النسخ لو كان مختار.')+'</div></div>'+
       '<button class="btn" onclick="APP.go(\'#/partners\')">المساهمين</button>'+
       '<button class="btn ghost" style="margin-top:8px" onclick="APP.partnersImportReset()">رجوع</button></div>';
    APP.render(h,null);
    return;
  }

  if(!im.plan){
    h+='<div class="card" style="padding:14px 13px">'+
       '<div class="nm">التصدير</div>'+
       '<div class="meta" style="margin-top:6px;line-height:1.9">ملف Excel فيه قائمة المساهمين (الاسم · المبلغ · تاريخ الدخول · تاريخ النهاية · ملاحظة) وورقة تانية بمسحوبات كل مساهم بتاريخها وملاحظتها، وورقة بالإعدادات.</div>'+
       '<button class="btn" style="margin-top:10px" onclick="APP.partnersExport()">تصدير قائمة المساهمين (Excel)</button>'+
       '</div>'+
       '<div class="card" style="padding:14px 13px">'+
       '<div class="nm">الاستيراد</div>'+
       '<div class="meta" style="margin-top:6px;line-height:1.9">نفس الملف اللي طلع: عدّله في إكسل على الكمبيوتر أو على جهاز تاني، وبعدين استورده هنا. '+
       '<b>الاستيراد بيستبدل قائمة المساهمين كلها</b> — مش بيضيف عليها. وقبل أي كتابة بتشوف معاينة قبل/بعد وتوافق، وبيتاخد نسخة احتياطية لوحده.</div>'+
       '<button class="btn" style="margin-top:10px" onclick="document.getElementById(\'pf\').click()">اختار ملف المساهمين (xlsx)</button>'+
       '<input type="file" id="pf" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" style="display:none" onchange="APP.partnersFilePicked(this)">'+
       '</div>'+
       '<div style="font-size:10.5px;color:#8A968D;margin:8px 3px;line-height:1.9">الأعمدة زي ما هي من التصدير: المساهم · المبلغ · تاريخ الدخول · تاريخ النهاية · ملاحظة · أسماء فرعية. متغيّروش ترتيبها. التاريخ يتكتب 2026-12-27 أو 27/12/2026.</div>'+
       '</div>';
    APP.render(h,null);
    return;
  }

  var p=im.plan;
  h+='<div class="card" style="padding:12px 13px"><div class="nm">'+APP.esc(p.fileName||'الملف')+'</div>'+
     '<div class="meta" style="margin-top:4px">'+(p.hasW?'فيه ورقة مسحوبات':'مفيش ورقة مسحوبات — المسحوبات هتفضل زي ما هي')+' · الاستيراد بيستبدل القائمة كلها</div></div>';
  h+='<div class="grid" style="margin-top:10px">'+
     '<div class="kpi"><div class="lbl">قبل</div><div class="val">'+p.before.count+'</div><div class="note">مساهم · '+APP.money(p.before.total)+'</div></div>'+
     '<div class="kpi green"><div class="lbl">بعد</div><div class="val">'+p.after.count+'</div><div class="note">مساهم · '+APP.money(p.after.total)+'</div></div>'+
     '<div class="kpi gold"><div class="lbl">جديد / متغيّر</div><div class="val">'+p.counts.new+' / '+p.counts.changed+'</div><div class="note">هيتشال '+p.counts.removed+'</div></div>'+
     '<div class="kpi"><div class="lbl">المسحوبات</div><div class="val">'+p.after.wCount+'</div><div class="note">'+APP.money(p.after.wTotal)+'</div></div>'+
     '</div>';
  h+='<div class="lbl2">قبل / بعد — مساهم مساهم</div><div class="card" style="overflow-x:auto"><table><thead><tr><th>المساهم</th><th>قبل</th><th>بعد</th></tr></thead><tbody>'+
     p.rows.map(function(r){
       var b=r.before, a=r.after;
       var bTxt=b?(APP.money(b.amount)+(b.amountDate?'<div style="font-size:9px;color:#8A968D">'+APP.fmtDate(b.amountDate)+'</div>':'')):'—';
       var aTxt=a?(APP.money(a.amount)+(a.amountDate?'<div style="font-size:9px;color:#8A968D">'+APP.fmtDate(a.amountDate)+'</div>':'')):'—';
       var chip={new:'<span class="chip g" style="font-size:9px">جديد</span>',changed:'<span class="chip y" style="font-size:9px">متغيّر</span>',
                 removed:'<span class="chip r" style="font-size:9px">هيتشال</span>',same:'<span class="chip n" style="font-size:9px">زي ما هو</span>'}[r.st];
       return '<tr><td>'+APP.esc(r.name)+'<div style="margin-top:2px">'+chip+'</div></td>'+
         '<td class="num" style="color:'+(r.st==='removed'?'#B3261E':'#14211A')+'">'+bTxt+'</td>'+
         '<td class="num" style="color:'+(r.st==='new'?'#1B6B3A':'#14211A')+'">'+aTxt+'</td></tr>';
     }).join('')+'</tbody></table></div>';
  if(p.errors.length){
    h+='<div class="lbl2">مشاكل لازم تتصلح الأول</div><div class="card">'+p.errors.slice(0,30).map(function(e){
      return '<div class="row" style="pointer-events:none"><div class="av" style="background:#FDECEC;color:#B3261E">!</div><div><div class="nm">'+(e.row?('صف '+e.row):'الملف')+'</div><div class="meta">'+APP.esc(e.why)+'</div></div></div>';
    }).join('')+'</div>';
  }
  h+='<div class="card" style="padding:11px 13px;margin-top:10px;background:#EAF4EC;border-color:#CFE6D6"><div style="font-size:11.5px;line-height:1.9;color:#14512C"><b>نسخة احتياطية تلقائية</b> قبل التطبيق — بتتحفظ لوحدها جوه التطبيق (آخر 3 نسخ).</div></div>';
  h+='<div class="card" style="padding:11px 13px;margin-top:8px;background:#FDECEA;border-color:#F7D7D2"><div style="font-size:11.5px;line-height:1.9;color:#7A3B35"><b>لسه مفيش أي حاجة اتكتبت.</b> قائمة المساهمين الحالية زي ما هي لحد ما تدوس «تطبيق الاستيراد».</div></div>';
  var canApply=(!p.errors.length && (p.counts.new+p.counts.changed+p.counts.removed>0 || p.hasW));
  h+='<button class="btn" style="margin-top:10px" onclick="APP.partnersApply()" '+(canApply?'':'disabled style="opacity:.5"')+'>'+
     (p.errors.length?'مش هيتطبق — فيه مشاكل في الملف':(canApply?('تطبيق الاستيراد — '+p.after.count+' مساهم'):'مفيش تغيير في الملف'))+'</button>'+
     '<button class="btn ghost" style="margin-top:8px" onclick="APP.partnersImportReset()">إلغاء</button>';
  h+='<div style="height:14px"></div></div>';
  APP.render(h,null);
};

})();
