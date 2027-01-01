/* Al-Taysir — quote calculator, full data export, photos, app lock */
(function(){
'use strict';
var APP=window.APP;

/* ---------- quick quote ---------- */
APP._q2={cash:'',deposit:'',markup:30,months:12,mode:'fwd',inst:''};
APP.qCompute=function(){
  var f=APP._q2, dep=+f.deposit||0, mk=APP.markupInfo(f.markup).v, mo=+f.months||0;
  var ded=APP.db.settings.depositDeductsFromTotal!==false;
  var total=0, cash=0;
  if(f.mode==='rev'){
    total=APP.round2((+f.inst||0)*mo);
  } else {
    cash=+f.cash||0;
    total = cash>0 ? APP.contractTotal(cash,dep,mk) : 0;
  }
  var sch = (total>0 && mo>0) ? APP.roundUnpaid(APP.schedule({total:total, months:mo, date:APP.today(), roundMode:'ceil10'})) : [];
  if(sch.length) total = APP.schTotal(sch);
  if(f.mode==='rev' && total>0){
    cash = APP.round2(ded ? (total/(1+mk/100)+dep) : (total/(1+mk/100)));
  }
  return {cash:cash, total:total, dep:dep, mk:mk, mo:mo,
          first: sch.length?sch[0].amount:0, last: sch.length?sch[sch.length-1].amount:0, sch:sch};
};
APP.VIEWS.quote=function(){
  var s=APP.db.settings, f=APP._q2;
  if(!f.mode) f.mode='fwd';
  var mkRow='<div class="lbl2">نسبة المكسب</div><div class="methods" id="q-mk">'+
      APP.markupPresets().map(function(m){ return '<button class="m '+(+f.markup===+m?'on':'')+'" onclick="APP.qSet(\'markup\','+m+')">'+m+'%</button>'; }).join('')+'</div>'+
      '<div class="inp"><label>أو اكتب النسبة بنفسك %</label><input type="number" inputmode="decimal" step="0.1" id="q-mkf" value="'+APP.esc(f.markup)+'" placeholder="'+APP.markupPresets()[0]+'" oninput="APP.qSet(\'markup\',this.value)"></div>'+
      '<div id="q-mk-warn" style="display:none;font-size:10.5px;color:#B3261E;margin:-2px 2px 8px;line-height:1.7"></div>';
  var moRow='<div class="lbl2">عدد الشهور</div><div class="methods" id="q-mo">'+
      s.monthsPresets.map(function(m){ return '<button class="m '+(+f.months===+m?'on':'')+'" onclick="APP.qSet(\'months\','+m+')">'+m+'</button>'; }).join('')+'</div>';
  var h=APP.header({back:'APP.go(\'#/home\')', title:'حاسبة العرض', sub:'من غير عقد'});
  h+='<div class="scroll">'+
    '<div class="methods" style="margin-bottom:2px">'+
      '<button class="m '+(f.mode==='fwd'?'on':'')+'" onclick="APP.qMode(\'fwd\')">من السعر للقسط</button>'+
      '<button class="m '+(f.mode==='rev'?'on':'')+'" onclick="APP.qMode(\'rev\')">من القسط للسعر</button>'+
    '</div>';
  if(f.mode==='rev'){
    h+='<div class="pair">'+
        '<div class="inp"><label>القسط الشهري</label><input type="number" inputmode="decimal" id="q-inst" value="'+APP.esc(f.inst)+'" placeholder="0" oninput="APP.qSet(\'inst\',this.value)"></div>'+
        '<div class="inp"><label>المقدم</label><input type="number" inputmode="decimal" id="q-dep" value="'+APP.esc(f.deposit)+'" placeholder="0" oninput="APP.qSet(\'deposit\',this.value)"></div>'+
      '</div>'+ mkRow + moRow;
  } else {
    h+='<div class="pair">'+
        '<div class="inp"><label>الكاش</label><input type="number" inputmode="decimal" id="q-cash" value="'+APP.esc(f.cash)+'" placeholder="0" oninput="APP.qSet(\'cash\',this.value)"></div>'+
        '<div class="inp"><label>المقدم</label><input type="number" inputmode="decimal" id="q-dep" value="'+APP.esc(f.deposit)+'" placeholder="0" oninput="APP.qSet(\'deposit\',this.value)"></div>'+
      '</div>'+ mkRow + moRow;
  }
  h+='<div class="lbl2">النتيجة</div><div id="q-res"></div>'+
    '<button class="btn" onclick="APP.shareQuote()">مشاركة العرض (واتساب)</button>'+
    '<button class="btn ghost" onclick="APP.go(\'#/home\')">رجوع</button>'+
    '<div style="height:14px"></div></div>';
  APP.render(h,null);
  APP.markupWarn('q-mk-warn', f.markup);
  APP.qResult();
};
APP.qMode=function(m){ APP._q2.mode=m; APP.VIEWS.quote(); };
APP.qSet=function(k,v){
  APP._q2[k]=v;
  if(k==='markup'||k==='months'){
    var row=document.getElementById(k==='markup'?'q-mk':'q-mo');
    if(row){
      var vals=k==='markup'?APP.markupPresets():APP.db.settings.monthsPresets;
      Array.prototype.forEach.call(row.children,function(b,i){ b.className='m '+(+vals[i]===+v?'on':''); });
    }
    if(k==='markup'){
      var inp=document.getElementById('q-mkf');
      if(inp && String(inp.value)!==String(v)) inp.value=v;
      APP.markupWarn('q-mk-warn',v);
    }
  }
  APP.qResult();
};
APP.qResult=function(){
  var f=APP._q2, el=document.getElementById('q-res');
  if(!el) return;
  var r=APP.qCompute();
  if(!(r.total>0) || !(r.mo>0)){
    el.innerHTML='<div class="card"><div class="empty">'+(f.mode==='rev'?'أدخل القسط الشهري وعدد الشهور':'أدخل سعر الكاش وعدد الشهور')+'</div></div>';
    return;
  }
  var head = f.mode==='rev' ? 'الإجمالي' : 'الإجمالي';
  var side = f.mode==='rev' ? 'سعر الكاش' : 'القسط';
  var sideVal = f.mode==='rev' ? APP.money(r.cash) : APP.money(r.first);
  el.innerHTML='<div class="hero" style="margin-bottom:8px">'+
    '<div style="display:flex;justify-content:space-between;align-items:flex-end">'+
    '<div><div class="l">'+head+'</div><div class="v" style="font-size:23px">'+APP.money(r.total)+'</div></div>'+
    '<div style="text-align:left"><div class="l">'+side+'</div><div style="font-family:\'Noto Kufi Arabic\',sans-serif;font-size:21px;font-weight:700;direction:ltr">'+sideVal+'</div></div></div>'+
    '<div style="border-top:1px solid rgba(255,255,255,.18);margin:7px 0 5px"></div>'+
    '<div style="display:flex;justify-content:space-between;font-size:10.5px;color:#CFE6D6"><span>مقدم '+APP.money(r.dep)+'</span><span>آخر قسط '+APP.money(r.last)+'</span><span>'+r.mo+' شهر</span></div></div>'+
    (f.mode==='rev' ? '<div style="font-size:10px;color:#8A968D;margin:0 2px 6px">القسط '+APP.money(+f.inst||0)+' × '+r.mo+' شهر · زيادة '+APP.money(r.mk)+'% · سعر الكاش '+APP.money(r.cash)+'</div>' : '');
};
APP.shareQuote=function(){
  var f=APP._q2, r=APP.qCompute();
  if(!(r.total>0) || !(r.mo>0)){ APP.toast('أدخل البيانات الأول'); return; }
  var txt=[APP.db.settings.company+' — عرض سعر',
    'سعر الكاش: '+APP.money(r.cash)+' ج.م',
    (r.dep?('المقدم: '+APP.money(r.dep)+' ج.م'):'من غير مقدم'),
    'الإجمالي: '+APP.money(r.total)+' ج.م',
    r.mo+' قسط × '+APP.money(r.first)+' ج.م',
    'العرض صالح لمدة أسبوع.'].join('\n');
  if(window.A && A.shareText) A.shareText(txt); else APP.toast('المشاركة غير متاحة');
};

/* ---------- export all data ---------- */
APP.exportAllData=function(){
  var cust=APP.db.customers.map(function(c){
    var st=APP.customerState(c);
    return [c.name, c.phone||'', st.contracts.length, APP.round2(st.total), APP.round2(st.paid), APP.round2(st.balance), APP.round2(st.overdueAmt)];
  });
  var cons=APP.db.contracts.map(function(k){
    var ks=APP.contractState(k), c=APP.customerOf(k.customerId);
    return [c?c.name:'', k.item||'', APP.fmtDate(k.date), APP.round2(+k.cash||0), APP.round2(+k.deposit||0),
            APP.round2(+k.markup||0), +k.months||0, APP.round2(+k.total||0), APP.round2(ks.paid), APP.round2(ks.balance)];
  });
  var pays=APP.db.payments.slice().sort(function(a,b){ return (a.date||'')<(b.date||'')?1:-1; }).map(function(p){
    var k=APP.db.contracts.filter(function(x){ return x.id===p.contractId; })[0];
    var c=k?APP.customerOf(k.customerId):null;
    return [APP.fmtDate(p.date), APP.payEntryText(p), c?c.name:'', k?(k.item||''):'', APP.round2(+p.amount||0), p.method||'كاش', p.note||''];
  });
  var sheets=[
    {name:'المساهمين', title:'المساهمين — '+APP.db.settings.company,
     cols:[{h:'المساهم',w:24},{h:'المبلغ',w:14},{h:'تاريخ المبلغ',w:12},{h:'تاريخ النهاية',w:12},{h:'ملاحظة',w:20},{h:'النسبة %',w:11},
           {h:'نصيبه من الربح',w:17},{h:'المسحوبات',w:14},{h:'من الربح',w:14},{h:'من رأس المال',w:14},{h:'الصافي المستحق',w:16}],
     rows:APP.partnerRows().map(function(r){ return [r.name+((r.ended&&!r.isMgmt)?' (منتهي)':''), r.amount, (r.amountDate?APP.fmtDate(r.amountDate):''), (r.endDate?APP.fmtDate(r.endDate):''), r.note||'', r.pct, r.share, r.withdrawn, APP.round2(r.wdProfit||0), APP.round2(r.wdCapital||0), r.net]; })},
    {name:'العملاء', title:'العملاء — '+APP.db.settings.company,
     cols:[{h:'العميل',w:26},{h:'التليفون',w:15},{h:'عدد العقود',w:11},{h:'إجمالي العقود',w:15},{h:'المدفوع',w:14},{h:'المتبقي',w:14},{h:'المتأخر',w:14}],
     rows:cust},
    {name:'العقود', title:'العقود',
     cols:[{h:'العميل',w:24},{h:'الصنف',w:22},{h:'التاريخ',w:12},{h:'الكاش',w:13},{h:'المقدم',w:12},{h:'النسبة',w:9},{h:'الشهور',w:8},{h:'الإجمالي',w:14},{h:'المدفوع',w:13},{h:'المتبقي',w:13}],
     rows:cons},
    {name:'الدفعات', title:'الدفعات',
     cols:[{h:'التاريخ',w:12},{h:'تاريخ الإدخال',w:14},{h:'العميل',w:24},{h:'الصنف',w:20},{h:'المبلغ',w:13},{h:'الطريقة',w:11},{h:'ملاحظة',w:24}],
     rows:pays}
  ];
  APP.exportSheets(sheets, 'Taysir-كل-البيانات-'+APP.today()+'.xlsx');
};

/* ---------- photos ---------- */
APP.photosOf=function(obj){ return (obj && obj.photos) || []; };
APP.addPhoto=function(scope, id){
  if(window.A && A.pickPhoto){ A.pickPhoto(scope+':'+id); }
  else APP.toast('الصور على الأندرويد بس');
};
APP.onPhoto=function(scope, id, path){
  if(scope==='n'){
    if(!path) return;
    APP._ncu = APP._ncu || {idPhotos:[], contractPhotos:[]};
    var elN=document.getElementById('nc-name'), elP=document.getElementById('nc-phone');
    if(elN) APP._ncu.name=elN.value; if(elP) APP._ncu.phone=elP.value;
    if(id==='id') APP._ncu.idPhotos.push(path); else APP._ncu.contractPhotos.push(path);
    APP.closeOverlay(); APP.openNewCustomer();
    return;
  }
  var obj = scope==='c' ? APP.customerOf(id)
          : (scope==='p' ? APP.payById(id) : APP.db.contracts.filter(function(k){ return k.id===id; })[0]);
  if(!obj || !path) return;
  obj.photos = obj.photos || [];
  obj.photos.push(path);
  APP.save();
  APP.closeOverlay();
  APP.toast('اتضافت الصورة');
  APP.route();
};
APP.viewPhoto=function(path){
  var ov=document.createElement('div'); ov.id='overlay';
  ov.innerHTML='<div class="overlay" style="background:#0E1A13"><div class="topbar" style="background:#0E1A13">'+
    '<button class="iconbtn dark" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1 style="color:#fff">صورة</h1></div>'+
    '<div class="scroll" style="display:flex;align-items:center;justify-content:center"><img src="'+path+'" style="max-width:100%;border-radius:12px"></div></div>';
  document.body.appendChild(ov);
};
APP.photosOverlay=function(scope, id, title){
  var obj = scope==='c' ? APP.customerOf(id)
          : (scope==='p' ? APP.payById(id) : APP.db.contracts.filter(function(k){ return k.id===id; })[0]);
  if(!obj) return;
  var ph=APP.photosOf(obj);
  var ov=document.createElement('div'); ov.id='overlay';
  ov.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>'+(title||(scope==='k'?'صور العقد الورقي الموقّع':'الصور'))+'</h1></div><div class="scroll">'+
    (ph.length? '<div class="card" style="padding:8px;display:flex;flex-wrap:wrap;gap:8px">'+ph.map(function(p){
        return '<img src="'+p+'" onclick="APP.viewPhoto(\''+p+'\')" style="width:104px;height:104px;object-fit:cover;border-radius:10px">';
      }).join('')+'</div>' : '<div class="card"><div class="empty">مفيش صور</div></div>')+
    '<div class="methods" style="margin-bottom:8px"><button class="m" onclick="APP.capturePhoto(\''+scope+'\',\''+id+'\')">'+(scope==='k'?'تصوير العقد':'تصوير')+'</button>'+
    '<button class="m" onclick="APP.addPhoto(\''+scope+'\',\''+id+'\')">من الجاليري</button></div>'+
    '<button class="btn ghost" onclick="APP.closeOverlay()">إغلاق</button></div></div>';
  document.body.appendChild(ov);
};

/* ---------- app lock ---------- */
APP.lockOn=function(){
  if(window.Bio && APP.bioLockOn){ try{ return !!APP.bioLockOn(); }catch(e){} }
  try{ return !!(window.A && A.lockOn && A.lockOn()); }catch(e){ return false; }
};
APP.setLock=function(on){
  try{ localStorage.setItem('taysir_lock', on?'1':'0'); }catch(e){}
  if(window.Bio && APP.bioSetLock && APP.bioSetLock(!!on)){
    APP.toast(on?'القفل اتفعل — هيفتح ببصمة أو رمز التليفون':'القفل اتقفل');
    setTimeout(function(){ APP.VIEWS.settings(); }, 250);
    return;
  }
  if(!(window.A && A.setLock)){ APP.toast('القفل على الأندرويد بس'); return; }
  try{ A.setLock(!!on); }catch(e){}
  APP.toast(on?'القفل اتفعل':'القفل اتقفل');
  setTimeout(function(){ APP.VIEWS.settings(); }, 250);
};
})();
