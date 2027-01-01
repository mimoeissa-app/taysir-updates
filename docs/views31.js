/* Al-Taysir — النسخة الاحتياطية بضغطة من الرئيسية + استرجاع من قايمة النسخ اللي على الجهاز */
(function(){
'use strict';
var APP=window.APP;

/* ---------- ١) نسخة احتياطية وتبعتها على طول ---------- */
APP.backupAndShare=function(){
  var json=APP.backupJson(), d=new Date();
  var hh=('0'+d.getHours()).slice(-2), mm=('0'+d.getMinutes()).slice(-2);
  var name='taysir-backup-'+APP.today()+'-'+hh+mm+'.json';
  var saved='';
  try{ if(window.A && A.saveBackupFile) saved=A.saveBackupFile(name, json); }catch(e){}
  try{ APP.markBackup(true, APP.backupHash()); }catch(e){}
  if(APP.audit) APP.audit('نسخة احتياطية', name+(saved?(' · '+saved):' · مشاركة'));
  try{
    if(window.A && A.shareTextFile){
      A.shareTextFile(name, json);
      APP.toast(saved?('اتحفظت في '+saved):'اتفتح الشير — اختار واتساب');
      return;
    }
  }catch(e){}
  APP.toast('النسخ على الموبايل بس');
};

/* ---------- ٢) قايمة النسخ الموجودة على الجهاز ---------- */
APP.backupFilesRaw=function(){
  var raw='';
  try{ raw=(window.A && A.listBackups)? A.listBackups() : ''; }catch(e){ raw=''; }
  var list=[];
  try{ list=JSON.parse(raw||'[]'); }catch(e){ list=[]; }
  return list||[];
};
APP.backupCandidates=function(){
  var files=APP.backupFilesRaw(), out=[];
  files.forEach(function(f){
    var txt='', obj=null;
    try{
      txt=(window.A && A.readFileAt)? A.readFileAt(f.path) : '';
      obj=txt?JSON.parse(txt):null;
    }catch(e){ obj=null; }
    var d=obj&&(obj.db||obj);
    if(!d || !d.customers || !d.contracts) return;
    out.push({name:f.name, path:f.path, size:f.size, src:f.src||'', obj:obj,
              when:(obj.exportedAt||new Date(f.date||Date.now()).toISOString()),
              c:d.customers.length, k:d.contracts.length, p:(d.payments||[]).length,
              amt:(function(){ var t=0; (d.payments||[]).forEach(function(x){ t+=(+x.amount||0); }); return APP.round2(t); })()});
  });
  out.sort(function(a,b){ return String(a.when)<String(b.when)?1:-1; });
  return out.slice(0,5);
};
APP.askAllFiles=function(){
  try{ if(window.A && A.requestAllFiles){ A.requestAllFiles(); APP.toast('فعّل «الوصول لكل الملفات» وبعدين ارجع للشاشة'); return; } }catch(e){}
  APP.toast('الإذن ده على الموبايل بس');
};
APP.restorePickFile=function(){ var el=document.getElementById('rl-file'); if(el) el.click(); };

APP.VIEWS.restoreList=function(){
  var hasAll=true;
  try{ hasAll=(window.A && A.hasAllFiles)? !!A.hasAllFiles() : true; }catch(e){ hasAll=false; }
  var list=APP.backupCandidates();
  var h=APP.header({back:'APP.go(\'#/home\')', title:'استرجاع نسخة', sub:'آخر '+list.length+' نسخة على الجهاز'});
  h+='<div class="scroll">';
  if(!hasAll){
    h+='<div class="card" style="padding:12px 13px;background:#FBF7EC;border-color:#EFE3C8">'+
       '<div class="nm">محتاج إذن مرة واحدة</div>'+
       '<div class="meta" style="margin-top:4px;line-height:1.9">عشان التطبيق يلاقي النسخ في «التنزيلات» وفي مجلد واتساب لوحده، لازم تديله «الوصول لكل الملفات». مرة واحدة وبس.</div>'+
       '<button class="btn" style="margin-top:8px" onclick="APP.askAllFiles()">افتح الإذن</button></div>';
  }
  if(!list.length){
    h+='<div class="card"><div class="empty">مفيش نسخ ظاهرة على الجهاز</div></div>';
  } else {
    h+='<div class="sectionhead"><h2>النسخ اللي لقيتها</h2></div><div class="card">'+
       list.map(function(f,i){
         var dt=String(f.when).slice(0,16).replace('T',' ');
         var srcTxt=f.src==='whatsapp'?'واتساب':(f.src==='app'?'نسخ التطبيق':'التنزيلات');
         return '<button class="row" onclick="APP.restoreChoose('+i+')"><div class="av">'+APP.BACK+'</div>'+
           '<div style="flex:1;min-width:0"><div class="nm">'+APP.esc(dt)+'</div>'+
           '<div class="meta">'+f.c+' عميل · '+f.k+' عقد · '+f.p+' دفعة</div>'+
           '<div class="meta" style="font-size:9.5px">'+APP.esc(srcTxt)+' · '+APP.esc(f.name)+'</div></div>'+
           '<div class="end"><span class="chip n">استرجاع</span></div></button>';
       }).join('')+'</div>';
  }
  h+='<div class="sectionhead"><h2>أو من ملف في مكان تاني</h2></div>'+
     '<button class="btn ghost" onclick="APP.restorePickFile()">اختار ملف من المنتقي</button>'+
     '<input type="file" id="rl-file" accept=".json,application/json" style="display:none" onchange="APP.importData(this)">'+
     '<div style="font-size:10.5px;color:#8A968D;margin:10px 3px;line-height:1.8">الاسترجاع بيعرض قبل/بعد الأول وبياخد نسخة أمان لوحده — مفيش أي حاجة بتتكتب قبل ما توافق.</div>';
  h+='<div style="height:14px"></div></div>';
  APP.render(h,'home');
  APP._restoreList=list;
};
APP.restoreChoose=function(i){
  var list=APP._restoreList||[];
  var f=list[i];
  if(!f){ APP.toast('الملف مش موجود'); return; }
  try{ APP.restoreOpen(f.obj, f.name, {file:true}); }
  catch(e){ APP.toast('الملف مش مقروء'); }
};

})();
