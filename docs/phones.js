/* Al-Taysir — قايمة العملاء اللي بلا رقم: تنزيل Excel + استيراد الأرقام بس
   الملف فيه عمود «المعرّف» مخفي (عرضه صفر) وهو اللي بيطابق الصف بالعميل عند الاستيراد.
   الاستيراد بيحدّث خانة التليفون بس — أي خانة تانية وأي مبلغ مش بيتلمسوا. */
(function(){
'use strict';
var APP=window.APP;

var COLS=[
  {h:'المعرّف', w:0,   k:'id'},
  {h:'الاسم',   w:26,  k:'name'},
  {h:'الموبايل', w:16, k:'phone'},
  {h:'المنطقة', w:14,  k:'area'},
  {h:'الرصيد',  w:12,  k:'balance'},
  {h:'آخر حركة', w:12, k:'last'}
];

function noPhone(c){ return !String((c&&c.phone)||'').replace(/\D/g,''); }

/* الأرقام اللي محتاجة رقم دلوقتي */
APP.phonesMissing=function(){
  return (APP.db.customers||[]).filter(noPhone);
};

/* تنزيل الملف */
APP.phonesExport=function(){
  var list=APP.phonesMissing().slice().sort(function(a,b){ return String(a.name||'')<String(b.name||'')?-1:1; });
  if(!list.length){ APP.toast('كل العملاء عندهم أرقام ✔'); return; }
  var rows=list.map(function(c){
    var st=APP.customerState(c);
    var last='';
    try{
      var ps=(APP.db.payments||[]).filter(function(p){
        var k=(APP.db.contracts||[]).filter(function(x){ return String(x.id)===String(p.contractId); })[0];
        return k && String(k.customerId)===String(c.id);
      }).map(function(p){ return p.date||''; }).sort();
      last=ps.length?ps[ps.length-1]:'';
    }catch(e){}
    return [String(c.id), c.name||'', '', c.area||'', APP.money(APP.round2(st.balance||0)), last];
  });
  var sheet={name:'أرقام ناقصة', title:'العملاء اللي من غير رقم — اكتب الموبايل في عمود «الموبايل» وبس',
    cols:COLS, rows:rows};
  APP.exportSheets([sheet], 'taysir-phones-'+APP.today()+'.xlsx');
  APP.toast('اتنزّل ملف فيه '+list.length+' عميل');
};

/* اختيار الملف */
APP.phonesPick=function(){
  var el=document.getElementById('phones-file');
  if(el){ el.click(); return; }
  APP.toast('اختيار الملفات مش متاح');
};
APP.phonesFilePicked=function(input){
  var f=input.files && input.files[0];
  try{ input.value=''; }catch(e){}
  if(!f) return;
  var fr=new FileReader();
  fr.onload=function(){
    try{
      var sheets=APP.readXlsx(fr.result);
      APP.phonesPlan(sheets);
    }catch(e){ APP.toast('مش قادر أقرا الملف'); }
  };
  fr.onerror=function(){ APP.toast('مش قادر أقرا الملف'); };
  fr.readAsArrayBuffer(f);
};

function normPhone(v){
  var s=String(v==null?'':v).trim();
  if(!s) return {empty:true};
  var d=s.replace(/[^\d]/g,'');
  if(!d) return {bad:'مفيش أرقام في الخانة'};
  if(d.indexOf('0020')===0) d=d.slice(4);
  else if(d.indexOf('20')===0 && d.length>=12) d=d.slice(2);
  if(d.length<8) return {bad:'الرقم قصير ('+d.length+' رقم)'};
  if(d.length>15) return {bad:'الرقم طويل ('+d.length+' رقم)'};
  if(/^01\d{9}$/.test(d)) return {ok:d};
  if(/^1\d{9}$/.test(d)) return {ok:'0'+d};
  if(/^0\d{8,10}$/.test(d)) return {ok:d};
  return {bad:'صيغة غير معروفة'};
}

/* خطة الاستيراد + المعاينة */
APP.phonesPlan=function(sheets){
  var sheet=null, i;
  for(i=0;i<sheets.length;i++){ if(APP.impNorm(sheets[i].name).indexOf(APP.impNorm('أرقام'))>=0){ sheet=sheets[i]; break; } }
  if(!sheet) sheet=sheets[0];
  var rows=(sheet&&sheet.rows)||[];
  if(!rows.length){ APP.toast('الملف فاضي'); return; }
  /* رأس الجدول */
  var hdr=-1, ciId=-1, ciPhone=-1, ciName=-1, r, j;
  for(r=0;r<Math.min(rows.length,6);r++){
    var cells=(rows[r]||[]).map(APP.impNorm);
    var a=cells.indexOf(APP.impNorm('المعرّف')), b=cells.indexOf(APP.impNorm('الموبايل'));
    if(a>=0 && b>=0){ hdr=r; ciId=a; ciPhone=b; ciName=cells.indexOf(APP.impNorm('الاسم')); break; }
  }
  if(hdr<0){ APP.toast('الملف مش فيه عمود «المعرّف» و«الموبايل» — نزّل الملف من الزرار تاني'); return; }
  var byId={};
  (APP.db.customers||[]).forEach(function(c){ byId[String(c.id)]=c; });
  var plan={upd:[], skip:[], bad:[], rows:rows.length-hdr-1};
  for(r=hdr+1;r<rows.length;r++){
    var row=rows[r]||[];
    var id=String(row[ciId]==null?'':row[ciId]).trim();
    var name=ciName>=0?String(row[ciName]==null?'':row[ciName]).trim():'';
    var raw=String(row[ciPhone]==null?'':row[ciPhone]).trim();
    if(!id && !raw) continue;
    var c=byId[id];
    if(!c){ plan.bad.push({name:name||'—', why:'المعرّف مش موجود في البرنامج'}); continue; }
    if(!raw){ plan.skip.push({name:c.name, why:'الخانة فاضية'}); continue; }
    var ph=normPhone(raw);
    if(ph.bad){ plan.bad.push({name:c.name||name, why:ph.bad+' — '+raw}); continue; }
    if(String(c.phone||'').replace(/\D/g,'')===ph.ok){ plan.skip.push({name:c.name, why:'نفس الرقم موجود'}); continue; }
    plan.upd.push({id:c.id, name:c.name, phone:ph.ok});
  }
  APP._phonesPlan=plan;
  APP.VIEWS.phonesPreview();
};

APP.VIEWS.phonesPreview=function(){
  var p=APP._phonesPlan||{upd:[],skip:[],bad:[],rows:0};
  var h=APP.header({back:'APP.go(\'#/settings\')', title:'استيراد الأرقام'});
  h+='<div class="scroll">'+
    '<div class="card" style="padding:13px"><div class="nm">مراجعة قبل الحفظ</div>'+
    '<div style="font-size:12.5px;color:#14211A;margin-top:6px;line-height:2">'+
      'صفوف في الملف: <b>'+p.rows+'</b><br>'+
      'هيتحدّث: <b style="color:#1B6B3A">'+p.upd.length+'</b> عميل<br>'+
      'هيتخطى: <b>'+p.skip.length+'</b> (فاضي أو نفس الرقم)<br>'+
      'مرفوض: <b style="color:#B3261E">'+p.bad.length+'</b>'+
    '</div>'+
    '<div style="font-size:11px;color:#6B7A70;margin-top:7px;line-height:1.8">بيتحدّث خانة التليفون بس. أي خانة تانية أو أي مبلغ في البرنامج مش بيتلمس.</div>'+
    '</div>'+
    (p.upd.length?('<div class="card" style="padding:12px 13px"><div class="nm">هيتحدّث ('+p.upd.length+')</div>'+
      p.upd.slice(0,30).map(function(x){ return '<div style="font-size:12px;padding:5px 0;border-top:1px solid #EDF1ED">'+APP.esc(x.name)+' → <span dir="ltr">'+APP.esc(x.phone)+'</span></div>'; }).join('')+
      (p.upd.length>30?('<div style="font-size:11px;color:#6B7A70;margin-top:6px">و'+(p.upd.length-30)+' كمان</div>'):'')+'</div>'):'')+
    (p.bad.length?('<div class="card" style="padding:12px 13px;border-right:4px solid #B3261E"><div class="nm">صفوف مرفوضة ('+p.bad.length+')</div>'+
      p.bad.slice(0,20).map(function(x){ return '<div style="font-size:12px;padding:5px 0;border-top:1px solid #EDF1ED;line-height:1.8">'+APP.esc(x.name)+' — <span style="color:#B3261E">'+APP.esc(x.why)+'</span></div>'; }).join('')+
      (p.bad.length>20?('<div style="font-size:11px;color:#6B7A70;margin-top:6px">و'+(p.bad.length-20)+' كمان</div>'):'')+'</div>'):'')+
    '<div style="display:flex;gap:8px;margin:0 2px 14px">'+
      '<button class="m" style="flex:1;background:#1B6B3A;color:#fff;border-color:#1B6B3A" onclick="APP.phonesApply()">حدّث الأرقام ('+p.upd.length+')</button>'+
      '<button class="m" style="flex:1" onclick="APP.go(\'#/settings\')">إلغاء</button>'+
    '</div></div>';
  APP.render(h,null);
};

APP.phonesApply=function(){
  var p=APP._phonesPlan||{upd:[]};
  if(!p.upd.length){ APP.toast('مفيش أرقام جديدة تتحدّث'); return; }
  var byId={};
  (APP.db.customers||[]).forEach(function(c){ byId[String(c.id)]=c; });
  var n=0;
  p.upd.forEach(function(x){
    var c=byId[String(x.id)];
    if(!c) return;
    c.phone=x.phone;
    n++;
  });
  try{
    if(APP.logChange) APP.logChange('تحديث أرقام عملاء', 'اتحدّث رقم تليفون '+n+' عميل من ملف الاستيراد — مفيش أي خانة تانية اتغيرت');
  }catch(e){}
  APP.save();
  APP._phonesPlan=null;
  APP.toast('اتحدّث رقم '+n+' عميل ✔');
  APP.go('#/settings');
};

})();
