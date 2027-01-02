/* Al-Taysir — views: new contract, payment, reports, settings, statement, router */
(function(){
'use strict';
var APP=window.APP;

/* ---------------- new contract ---------------- */
APP.VIEWS.newContract = function(cid){
  var c = cid ? APP.customerOf(cid) : null;
  APP._nc = APP._nc || {};
  var f = APP._nc;
  if(f._cid !== (cid||'')){ f._cid = cid||''; f.name = c?c.name:''; f.phone = c?c.phone:''; f.item=''; f.cash=''; f.deposit=''; f.markup=30; f.months=12; f.mode='fwd'; f.inst=''; f.totalManual=''; f.date=APP.today(); f.dateAck=''; f.depDeduct=(APP.db.settings.depositDeductsFromTotal!==false);
    f.devType=''; f.devModel=''; f.devSerial=''; f.devBuyDate=''; f.devPhoto=''; f.cashOut=''; }
  var s=APP.db.settings;
  var h=APP.header({back: cid? 'APP.go(\'#/customer/'+cid+'\')' : 'APP.go(\'#/customers\')', title:'عقد جديد', sub: c? c.name : 'عميل جديد'});
  h+='<div class="scroll">';
  if(!cid){
    h+='<div class="lbl2" style="margin-top:2px">العميل ورقم التليفون</div>'+
       '<div class="inp"><label>الاسم</label><input class="name" id="f-name" value="'+APP.esc(f.name)+'" placeholder="اسم العميل" oninput="APP.ncSet(\'name\',this.value)"></div>'+
       '<div class="inp"><label>التليفون</label><input id="f-phone" value="'+APP.esc(f.phone)+'" placeholder="01X XXXX XXXX" oninput="APP.ncSet(\'phone\',this.value)"></div>';
  }
  h+='<div class="lbl2">الصنف</div>'+
     '<div class="inp"><label>الصنف</label><input class="name" id="f-item" value="'+APP.esc(f.item)+'" placeholder="تليفون، غسالة، ثلاجة..." oninput="APP.ncSet(\'item\',this.value)"></div>'+
     '<div class="lbl2">بيانات الجهاز (اختياري — بتطلع في العقد وكشف الحساب)</div>'+
     '<div class="pair">'+
       '<div class="inp" style="flex:1"><label>النوع</label><input class="name" id="f-dtype" value="'+APP.esc(f.devType||'')+'" placeholder="تليفون / غسالة" oninput="APP.ncSet(\'devType\',this.value)"></div>'+
       '<div class="inp" style="flex:1"><label>الموديل</label><input class="name" id="f-dmodel" value="'+APP.esc(f.devModel||'')+'" placeholder="A15 / WA80" oninput="APP.ncSet(\'devModel\',this.value)"></div>'+
     '</div>'+
     '<div class="pair">'+
       '<div class="inp" style="flex:1"><label>السيريال</label><input id="f-dserial" value="'+APP.esc(f.devSerial||'')+'" placeholder="IMEI أو سيريال" oninput="APP.ncSet(\'devSerial\',this.value)"></div>'+
       '<div class="inp" style="flex:1"><label>تاريخ الشراء</label><input type="date" value="'+APP.esc(f.devBuyDate||'')+'" onchange="APP.ncSet(\'devBuyDate\',this.value)"></div>'+
     '</div>'+
     '<div class="inp" style="align-items:center"><label>صورة الجهاز</label><span style="flex:1;text-align:left;font-size:11.5px;color:'+(f.devPhoto?'#1B6B3A':'#9AA69D')+'">'+(f.devPhoto?'صورة محفوظة':'مفيش صورة')+'</span>'+
       '<button class="paybtn" onclick="document.getElementById(\'dev-img\').click()">'+(f.devPhoto?'تغيير':'صورة')+'</button></div>'+
     '<input type="file" id="dev-img" accept="image/*" style="display:none" onchange="APP.devPhotoPicked(this)">'+
     (f.devPhoto?'<div style="display:flex;align-items:center;gap:8px;margin:-2px 2px 10px"><img src="'+f.devPhoto+'" style="width:64px;height:64px;object-fit:cover;border-radius:12px;border:1px solid #E7ECE8"><button class="m" onclick="APP.ncSet(\'devPhoto\',\'\');APP.VIEWS.newContract(APP._nc._cid||null)">حذف الصورة</button></div>':'')+
     '<div class="methods" style="margin-bottom:2px">'+
       '<button class="m '+(f.mode==='rev'?'':'on')+'" onclick="APP.ncMode(\'fwd\')">من السعر للقسط</button>'+
       '<button class="m '+(f.mode==='rev'?'on':'')+'" onclick="APP.ncMode(\'rev\')">من القسط للسعر</button></div>'+
     (f.mode==='rev' ?
       '<div class="lbl2">القسط والمقدم</div>'+
       '<div class="pair">'+
         '<div class="inp" style="flex:1"><label>القسط الشهري</label><input type="number" inputmode="decimal" id="f-inst" value="'+APP.esc(f.inst)+'" placeholder="0" oninput="APP.ncSet(\'inst\',this.value)"></div>'+
         '<div class="inp" style="flex:1"><label>المقدم</label><input type="number" inputmode="decimal" id="f-dep" value="'+APP.esc(f.deposit)+'" placeholder="0" oninput="APP.ncSet(\'deposit\',this.value)"></div>'+
       '</div>'+
       '<div class="inp"><label>الإجمالي (تقدر تعدله بنفسك)</label><input type="number" inputmode="decimal" id="f-total" value="'+APP.esc(f.totalManual)+'" placeholder="يتحسب لوحده" oninput="APP.ncSet(\'totalManual\',this.value)"></div>'
     :
       '<div class="lbl2">سعر الكاش والمقدم</div>'+
       '<div class="pair">'+
         '<div class="inp" style="flex:1"><label>الكاش</label><input type="number" inputmode="decimal" id="f-cash" value="'+APP.esc(f.cash)+'" placeholder="0" oninput="APP.ncSet(\'cash\',this.value)"></div>'+
         '<div class="inp" style="flex:1"><label>المقدم</label><input type="number" inputmode="decimal" id="f-dep" value="'+APP.esc(f.deposit)+'" placeholder="0" oninput="APP.ncSet(\'deposit\',this.value)"></div>'+
       '</div>'+
       '<div class="card" style="padding:11px 13px;margin-top:2px"><div style="display:flex;align-items:center;gap:10px">'+
         '<div style="flex:1"><div class="nm">المقدم يُخصم قبل حساب الزيادة</div><div class="meta">الإجمالي = (الكاش − المقدم) × (1 + النسبة). لو قفلتها، الزيادة بتتحسب على الكاش كامل. القاعدة دي بتتسجل على العقد نفسه.</div></div>'+
         '<button class="switch '+(f.depDeduct!==false?'on':'')+'" onclick="APP.ncDep('+(f.depDeduct!==false?'false':'true')+')"></button></div></div>')+
     '<div class="lbl2">تمن البضاعة خرج من الخزنة؟</div>'+
     '<div class="methods" id="co-row">'+
       '<button class="m '+(f.cashOut==='yes'?'on':'')+'" onclick="APP.ncCashOut(\'yes\')">أيوه — خرج نقد</button>'+
       '<button class="m '+(f.cashOut==='no'?'on':'')+'" onclick="APP.ncCashOut(\'no\')">لأ — مفيش حركة</button>'+
     '</div>'+
     '<div id="co-hint" style="font-size:10.5px;color:'+(f.cashOut?'#6B7A70':'#B3261E')+';margin:-2px 2px 8px;line-height:1.7">'+APP.ncCashOutHint()+'</div>'+
     '<div class="lbl2">نسبة المكسب</div><div class="methods" id="mk-row">'+
     APP.markupPresets().map(function(m){ return '<button class="m '+(+f.markup===+m?'on':'')+'" onclick="APP.ncSet(\'markup\','+m+')">'+m+'%</button>'; }).join('')+
     '</div>'+
     '<div class="inp"><label>أو اكتب النسبة بنفسك %</label><input type="number" inputmode="decimal" step="0.1" id="f-mk" value="'+APP.esc(f.markup)+'" placeholder="'+APP.markupPresets()[0]+'" oninput="APP.ncSet(\'markup\',this.value)"></div>'+
     '<div id="mk-warn" style="display:none;font-size:10.5px;color:#B3261E;margin:-2px 2px 8px;line-height:1.7"></div>'+
     '<div class="lbl2">عدد الشهور</div><div class="methods" id="mo-row">'+
     s.monthsPresets.map(function(m){ return '<button class="m '+(+f.months===+m?'on':'')+'" onclick="APP.ncSet(\'months\','+m+')">'+m+'</button>'; }).join('')+
     '</div>'+
     '<div class="lbl2">تاريخ بداية العقد</div>'+
     '<div class="inp"><label>التاريخ</label><input type="date" id="f-date" value="'+APP.esc(f.date||APP.today())+'" onchange="APP.ncSet(\'date\',this.value)"></div>'+
     '<div style="font-size:10.5px;color:#8A968D;margin:-2px 2px 8px;line-height:1.7">أول قسط بعد شهر من التاريخ ده، وآخر ميعاد للضمان كمان. سنة العقد والتقفيل السنوي ماشيين على تاريخ التسجيل ('+APP.fmtDate(APP.today())+') — بيتسجل لوحده وقت الحفظ ومش بيتغير.</div>'+
     '<div id="nc-datewarn" style="display:none;font-size:10.5px;color:#B3261E;margin:-2px 2px 8px;line-height:1.7"></div>'+
     '<div class="lbl2">النتيجة</div><div id="nc-result"></div>'+
     '<button class="btn" style="margin-top:12px" onclick="APP.previewContract()">معاينة العقد</button>'+
     '<div style="font-size:10.5px;color:#8A968D;margin:6px 2px 0">هتشوف العقد كامل قبل الحفظ — مفيش حاجة بتتحفظ غير لما تأكد.</div>'+
     '</div>';
  APP.render(h,null);
  APP.markupWarn('mk-warn', f.markup);
  APP.ncResult();
};

APP.ncSet = function(k,v){
  APP._nc[k]=v;
  if(k==='markup'||k==='months'){
    var row=document.getElementById(k==='markup'?'mk-row':'mo-row');
    if(row){
      var vals = k==='markup'?APP.markupPresets():APP.db.settings.monthsPresets;
      Array.prototype.forEach.call(row.children,function(b,i){ b.className='m '+(+vals[i]===+v?'on':''); });
    }
    if(k==='markup'){
      var inp=document.getElementById('f-mk');
      if(inp && String(inp.value)!==String(v)) inp.value=v;
      APP.markupWarn('mk-warn',v);
    }
  }
  APP.ncResult();
};

/* تحذير النسبة اللي برّه المدى — الحساب بيمشي على أقرب حد مسموح */
APP.markupWarn = function(elId,v){
  var el=document.getElementById(elId); if(!el) return false;
  var mi=APP.markupInfo(v);
  if(mi.bad){
    el.style.display='block';
    el.textContent='النسبة المسموحة من '+APP.money(APP.MARKUP_MIN)+'٪ لـ '+APP.money(APP.MARKUP_MAX)+'٪. الحساب ماشي دلوقتي على '+APP.money(mi.v)+'٪ لحد ما تصحّحها.';
  } else { el.style.display='none'; el.textContent=''; }
  return mi.bad;
};

APP.ncDep = function(v){ APP._nc.depDeduct=!!v; APP.VIEWS.newContract(APP._nc._cid||null); };
/* سؤال الخزنة عند حفظ عقد جديد: تمن البضاعة خرج من الخزنة؟ لازم يتجاوب قبل الحفظ.
   «أيوه» = حركة مشتريات نقدية على العقد بتاريخه (مرة واحدة، مربوطة بالعقد).
   «لأ» = العقد بيتسجل من غير أي حركة خزنة. التغيير بعد الحفظ من «تعديل العقد». */
APP.ncCashOut = function(v){
  var f=APP._nc||{};
  f.cashOut = (v==='yes'?'yes':(v==='no'?'no':''));
  var row=document.getElementById('co-row');
  if(row){ Array.prototype.forEach.call(row.children,function(b,i){
    b.className='m '+(((i===0&&f.cashOut==='yes')||(i===1&&f.cashOut==='no'))?'on':''); }); }
  var hint=document.getElementById('co-hint');
  if(hint){ hint.innerHTML=APP.ncCashOutHint(); hint.style.color=(f.cashOut?'#6B7A70':'#B3261E'); }
};
APP.ncCashOutHint = function(){
  var f=APP._nc||{}, c=APP.ncTotals().cash;
  if(f.cashOut==='yes') return 'هيتسجل خروج '+APP.money(c)+' ج.م من الخزنة كمشتريات على العقد بتاريخه — حركة واحدة، ومش هيتسجل تاني لو غيّرت الاختيار بعدين.';
  if(f.cashOut==='no') return 'العقد هيتسجل من غير أي حركة في الخزنة. تقدر تغيّر الاختيار بعدين من «تعديل العقد»، والحركة تتسجل مرة واحدة بس.';
  return 'لازم تجاوب السؤال ده قبل الحفظ — منه بيتحدد إذا كان تمن البضاعة هيتسجل خروج من الخزنة ولا لأ.';
};
APP.ncMode = function(m){
  APP._nc.mode=m; APP.VIEWS.newContract(APP._nc._cid||null);
};
APP.ncTotals = function(){
  var f=APP._nc||{}, dep=+f.deposit||0, mk=APP.markupInfo(f.markup).v, mo=+f.months||0;
  var ded = f.depDeduct!==false;
  var cash=0, base=0;
  if(f.mode==='rev'){
    var inst=+f.inst||0;
    base=(+f.totalManual>0) ? APP.round2(+f.totalManual) : APP.round2(inst*mo);
  } else {
    cash=+f.cash||0;
    base = cash>0 ? APP.contractTotal(cash,dep,mk,ded) : 0;
  }
  var sch = (base>0 && mo>0) ? APP.roundUnpaid(APP.schedule({total:base, months:mo, date:(f.date||APP.today()), roundMode:'ceil10'})) : [];
  var total = sch.length ? APP.schTotal(sch) : base;
  if(f.mode==='rev'){
    cash = total>0 ? APP.round2(ded ? (total/(1+mk/100)+dep) : (total/(1+mk/100))) : 0;
  }
  return {cash:cash, total:total, baseTotal:base, sch:sch};
};
/* تحذير تحت تاريخ بداية العقد: تاريخ في المستقبل أو سنة مقفولة */
APP.ncDateWarn = function(){
  var f=APP._nc||{}, el=document.getElementById('nc-datewarn'); if(!el) return false;
  var dt=f.date||APP.today(), msg='';
  if(!f.date){ msg='اختار تاريخ بداية العقد — لازم يكون فيه تاريخ عشان الأقساط تتحسب.'; }
  else if(APP.isYearLocked && APP.isYearLocked(APP.yearOf(dt))){ msg='سنة '+APP.yearOf(dt)+' مقفولة — مش هينفع تحفظ العقد بالتاريخ ده. اختار تاريخ في سنة مفتوحة.'; }
  else if(dt>APP.today()){ msg='تاريخ بداية العقد '+APP.fmtDate(dt)+' بعد النهاردة — أول قسط هيبقى '+APP.fmtDate(APP.addMonths(dt,1))+' والأقساط كلها هتتأجل معاه.'; }
  if(msg){ el.style.display='block'; el.textContent=msg; } else { el.style.display='none'; el.textContent=''; }
  return !!msg;
};
APP.ncResult = function(){
  var f=APP._nc, el=document.getElementById('nc-result');
  if(!el) return;
  APP.ncDateWarn();
  var dep=+f.deposit||0, mk=APP.markupInfo(f.markup).v, mo=+f.months||0;
  var ded = f.depDeduct!==false;
  var t = APP.ncTotals();
  var cash = t.cash, total = t.total;
  var base = ded ? APP.round2(cash-dep) : cash;
  if(total<=0||mo<=0){ el.innerHTML='<div class="card"><div class="empty">'+(f.mode==='rev'?'أدخل القسط الشهري وعدد الشهور':'أدخل سعر الكاش وعدد الشهور')+'</div></div>'; return; }
  var sch=t.sch;
  var first = sch.length? sch[0].amount : 0;
  var last = sch.length? sch[sch.length-1].amount : 0;
  var profit = APP.round2(total + (ded?dep:0) - cash);
  el.innerHTML='<div class="hero" style="margin-bottom:8px"><div style="display:flex;justify-content:space-between;align-items:flex-end">'+
    '<div><div class="l">المتبقي على العميل</div><div class="v" style="font-size:23px">'+APP.money(total)+'</div></div>'+
    '<div style="text-align:left"><div class="l">القسط الشهري</div><div style="font-family:\'Noto Kufi Arabic\',sans-serif;font-size:21px;font-weight:700;direction:ltr">'+APP.money(first)+'</div></div></div>'+
    '<div style="border-top:1px solid rgba(255,255,255,.18);margin:7px 0 5px"></div>'+
    '<div style="display:flex;justify-content:space-between;font-size:10.5px;color:#CFE6D6"><span>المدفوع الآن (مقدم) '+APP.money(dep)+'</span><span>الربح المتوقع '+APP.money(profit)+'</span></div>'+
    '<div style="display:flex;justify-content:space-between;font-size:10.5px;color:#CFE6D6;margin-top:3px"><span>أول قسط '+APP.fmtDate(sch.length?sch[0].due:'')+'</span><span>آخر قسط '+APP.money(last)+'</span></div>'+
    '</div>'+
    '<div style="font-size:10px;color:#8A968D;margin:0 2px 6px">الممول '+APP.money(base)+' · زيادة '+APP.money(mk)+'% · الإجمالي '+APP.money(total)+' · '+mo+' قسط</div>'+
    '<div class="card" style="padding:9px 12px"><div class="t" style="font-size:10.5px;color:#6B7A70;font-weight:600;margin-bottom:4px">طريقة الحساب (تلقائي)</div>'+
      '<div style="font-size:10.5px;color:#3E4C43;line-height:1.9">'+
      (f.mode==='rev'
        ? ('الإجمالي '+APP.money(total)+' ÷ '+mo+' شهر = قسط '+APP.money(first)+'<br>السعر قبل الزيادة '+(ded?('(الإجمالي ÷ (1 + '+APP.money(mk)+'%)) − مقدم'):('الإجمالي ÷ (1 + '+APP.money(mk)+'%)'))+' = '+APP.money(cash))
        : ('(الكاش '+APP.money(cash)+(ded?(' − المقدم '+APP.money(dep)):'')+') × (1 + '+APP.money(mk)+'%) = '+APP.money(total)+'<br>'+APP.money(total)+' ÷ '+mo+' شهر = قسط '+APP.money(first)+(last!==first?(' (وآخر قسط '+APP.money(last)+')'):'')))+
      '</div></div>';
};

/* معاينة العقد قبل الحفظ — نفس الأرقام اللي هتتحفظ */
APP.previewContract = function(ack){
  var f=APP._nc||{}, tt=APP.ncTotals(), mo=+f.months||0, dep=+f.deposit||0, mk=APP.markupInfo(f.markup).v;
  if(!f._cid && !(f.name||'').trim()){ APP.toast('أدخل اسم العميل'); return; }
  if(APP.markupInfo(f.markup).bad){ APP.toast('النسبة لازم تكون من 0 لـ 300٪'); return; }
  if(tt.cash<=0){ APP.toast(f.mode==='rev'?'أدخل القسط الشهري':'أدخل سعر الكاش'); return; }
  if(mo<=0){ APP.toast('اختر عدد الشهور'); return; }
  if(!f.cashOut){ APP.toast('جاوب سؤال الخزنة الأول: تمن البضاعة خرج من الخزنة؟'); return; }
  var dt=f.date||'';
  if(!dt){ APP.toast('اختار تاريخ بداية العقد'); return; }
  if(APP.isYearLocked && APP.isYearLocked(APP.yearOf(dt))){ APP.toast('سنة '+APP.yearOf(dt)+' مقفولة — مينفعش تسجل عقد جديد فيها'); return; }
  if(dt>APP.today() && f.dateAck!==dt){
    if(!ack){
      APP.askBox('تاريخ العقد بعد النهاردة',
        'تاريخ بداية العقد '+APP.fmtDate(dt)+' بعد النهاردة ('+APP.fmtDate(APP.today())+').\nأول قسط هيبقى '+APP.fmtDate(APP.addMonths(dt,1))+' والأقساط كلها هتتأجل معاه.',
        function(){ APP.previewContract(true); }, 'كمّل للمعاينة');
      return;
    }
    f.dateAck=dt;
  }
  var cust=f._cid?APP.customerOf(f._cid):null;
  if(cust && APP.guardNewOperation && !APP.guardNewOperation(cust)) return;
  var cbWarn='';
  if(cust && APP.creditBlocked){ var cb=APP.creditBlocked(cust, tt.total);
    if(cb) cbWarn='<div class="card" style="padding:10px 13px;background:#FDECEA;border-color:#F7D7D2;margin-bottom:10px">'+
      '<div style="font-size:12px;font-weight:700;color:#B3261E">تعدّى حد الائتمان</div>'+
      '<div style="font-size:11px;color:#7A3B35;margin-top:4px;line-height:1.7">رصيده الحالي '+APP.money(cb.before)+' ج.م + العقد الجديد '+APP.money(tt.total)+' = '+APP.money(cb.after)+' ج.م، والحد '+APP.money(cb.limit)+' ج.م. زوّد الحد من ملف العميل أو قلّل قيمة العقد — الحفظ متوقف.</div></div>'; }
  var name=cust?cust.name:(f.name||'').trim();
  var sch=tt.sch;
  var first=sch.length?sch[0].amount:0, last=sch.length?sch[sch.length-1].amount:0;
  var rows=sch.map(function(it){
    return '<div class="sched"><div class="n">'+it.n+'</div><div class="dt">'+APP.fmtDate(it.due)+'</div>'+
      '<div class="st" style="color:#9AA69D">'+APP.dayName(it.due)+'</div>'+
      '<div class="amt" style="font-size:12px;min-width:60px">'+APP.money(it.amount)+'</div></div>';
  }).join('');
  var kv=function(a,b){ return '<div style="display:flex;justify-content:space-between;font-size:12px;padding:5px 0;border-bottom:1px dashed #F1F4F1"><span style="color:#6B7A70">'+a+'</span><b>'+b+'</b></div>'; };
  var d=document.createElement('div'); d.id='overlay';
  d.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>معاينة العقد</h1></div>'+
    '<div class="scroll">'+
    '<div class="hero"><div class="l">إجمالي العقد</div><div class="v">'+APP.money(tt.total)+'</div>'+
      '<div class="s">'+mo+' قسط · قسط شهري '+APP.money(first)+' · مقدم '+APP.money(dep)+'</div></div>'+
    cbWarn+
    '<div class="card" style="padding:10px 13px">'+
      kv('العميل', APP.esc(name))+
      (cust&&cust.phone? kv('التليفون', APP.esc(APP.ltrNum(cust.phone))) : '')+
      kv('الصنف', APP.esc((f.item||'').trim()||'—'))+
      kv('تاريخ بداية العقد', APP.fmtDate(dt)+' · '+APP.dayName(dt))+
      kv('تاريخ التسجيل', APP.fmtDate(APP.today())+' (بيتسجل لوحده ومش بيتغير)')+
      kv('سعر الكاش', APP.money(tt.cash)+' ج.م')+
      kv('تمن البضاعة خرج من الخزنة؟', f.cashOut==='yes' ? ('أيوه — هيتسجل خروج '+APP.money(tt.cash)+' ج.م من الخزنة') : 'لأ — مفيش حركة خزنة')+
      kv('المقدم', APP.money(dep)+' ج.م')+
      kv('نسبة المكسب', APP.money(mk)+'%')+
      kv('عدد الأقساط', mo+' قسط')+
      kv('أول قسط', APP.fmtDate(sch.length?sch[0].due:'')+' · '+APP.money(first))+
      kv('آخر قسط', APP.fmtDate(sch.length?sch[sch.length-1].due:'')+' · '+APP.money(last))+
    '</div>'+
    '<div class="sectionhead"><h2>جدول الأقساط</h2></div>'+
    '<div class="card" style="padding:0;max-height:300px;overflow:auto">'+rows+'</div>'+
    '<button class="btn" onclick="APP.confirmSaveContract()">تأكيد وحفظ العقد</button>'+
    '<button class="btn ghost" onclick="APP.closeOverlay()">رجوع للتعديل</button>'+
    '<div style="height:12px"></div></div></div>';
  document.body.appendChild(d);
};
APP.confirmSaveContract = function(){ APP.closeOverlay(); APP.saveContract(); };

APP.saveContract = function(){
  var f=APP._nc, dep=+f.deposit||0, mo=+f.months||0, tt=APP.ncTotals(), cash=tt.cash;
  var dt=f.date||'';
  if(!dt){ APP.toast('اختار تاريخ بداية العقد'); return; }
  if(APP.isYearLocked && APP.isYearLocked(APP.yearOf(dt))){ APP.toast('سنة '+APP.yearOf(dt)+' مقفولة — مينفعش تسجل عقد جديد فيها'); return; }
  if(cash<=0){ APP.toast(f.mode==='rev'?'أدخل القسط الشهري':'أدخل سعر الكاش'); return; }
  if(mo<=0){ APP.toast('اختر عدد الشهور'); return; }
  if(APP.markupInfo(f.markup).bad){ APP.toast('النسبة لازم تكون من 0 لـ 300٪'); return; }
  var cid=f._cid;
  if(cid){
    var _c=APP.customerOf(cid);
    if(_c && APP.guardNewOperation && !APP.guardNewOperation(_c)) return;
  }
  if(!cid){
    if(!(f.name||'').trim()){ APP.toast('أدخل اسم العميل'); return; }
    var c={id:APP.uid('c'), name:(f.name||'').trim(), phone:(f.phone||'').trim(), createdAt:APP.today()};
    APP.db.customers.push(c); cid=c.id;
  }
  var total=tt.total;
  var _cc=APP.customerOf(cid);
  if(_cc && APP.creditBlocked){ var _cbk=APP.creditBlocked(_cc, total);
    if(_cbk){ APP.toast('حد الائتمان '+APP.money(_cbk.limit)+' ج.م — رصيده '+APP.money(_cbk.before)+' وهيصبح '+APP.money(_cbk.after)+'. زوّد الحد من ملف العميل.'); return; } }
  if(!f.cashOut){ APP.toast('جاوب سؤال الخزنة الأول: تمن البضاعة خرج من الخزنة؟'); return; }
  var k={id:APP.uid('k'), customerId:cid, item:(f.item||'').trim(), date:dt, regDate:APP.today(), createdAt:new Date().toISOString(), cash:cash, cashOut:(f.cashOut==='yes'?1:0), depDeduct:(f.depDeduct!==false),
         deposit:dep, markup:APP.markupInfo(f.markup).v, months:mo, total:total, roundMode:'ceil10', note:'', warrantyMonths:12};
  var dev={type:(f.devType||'').trim(), model:(f.devModel||'').trim(), serial:(f.devSerial||'').trim(), buyDate:f.devBuyDate||'', photo:f.devPhoto||''};
  if(dev.type||dev.model||dev.serial||dev.buyDate||dev.photo) k.dev=dev;
  APP.db.contracts.push(k); APP.save();
  APP._nc=null;
  APP.toast('تم حفظ العقد');
  APP.go('#/customer/'+cid);
};

/* ---------- صورة الجهاز: تصغير وحفظ جوه التطبيق ---------- */
APP.devPhotoPicked=function(input){
  var f=input && input.files && input.files[0];
  if(!f) return;
  var fr=new FileReader();
  fr.onload=function(){
    var img=new Image();
    img.onload=function(){
      var max=900, w=img.width, h=img.height;
      if(w>h && w>max){ h=Math.round(h*max/w); w=max; } else if(h>=w && h>max){ w=Math.round(w*max/h); h=max; }
      var cv=document.createElement('canvas'); cv.width=w; cv.height=h;
      cv.getContext('2d').drawImage(img,0,0,w,h);
      var data='';
      try{ data=cv.toDataURL('image/jpeg',0.72); }catch(e){ data=''; }
      if(!data){ APP.toast('مش قادر أقرا الصورة'); return; }
      if(APP._devEdit){
        var k=APP.db.contracts.filter(function(x){ return x.id===APP._devEdit; })[0];
        if(k){ k.dev=k.dev||{}; k.dev.photo=data; APP.save(); APP.closeOverlay(); APP.editDevice(APP._devEdit); }
        return;
      }
      APP._nc.devPhoto=data;
      APP.VIEWS.newContract(APP._nc._cid||null);
    };
    img.onerror=function(){ APP.toast('الصورة مش مقروءة'); };
    img.src=fr.result;
  };
  fr.onerror=function(){ APP.toast('مش قادر أقرا الملف'); };
  fr.readAsDataURL(f);
  try{ input.value=''; }catch(e){}
};
/* تعديل بيانات الجهاز لعقد موجود */
APP.editDevice=function(kid){
  var k=APP.db.contracts.filter(function(x){ return x.id===kid; })[0];
  if(!k) return;
  APP._devEdit=kid;
  var d=k.dev||{};
  var ov='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>بيانات الجهاز</h1></div><div class="scroll">'+
    '<div class="card" style="padding:11px 13px"><div class="nm">'+APP.esc(k.item||'عقد')+'</div><div class="meta">'+(d.serial?('سيريال '+APP.esc(d.serial)):'مفيش سيريال مسجل')+'</div></div>'+
    '<div class="pair">'+
      '<div class="inp" style="flex:1"><label>النوع</label><input class="name" id="d-type" value="'+APP.esc(d.type||'')+'"></div>'+
      '<div class="inp" style="flex:1"><label>الموديل</label><input class="name" id="d-model" value="'+APP.esc(d.model||'')+'"></div>'+
    '</div>'+
    '<div class="pair">'+
      '<div class="inp" style="flex:1"><label>السيريال</label><input id="d-serial" value="'+APP.esc(d.serial||'')+'"></div>'+
      '<div class="inp" style="flex:1"><label>تاريخ الشراء</label><input type="date" id="d-buy" value="'+APP.esc(d.buyDate||'')+'"></div>'+
    '</div>'+
    '<div class="inp" style="align-items:center"><label>صورة الجهاز</label><span style="flex:1;text-align:left;font-size:11.5px;color:'+(d.photo?'#1B6B3A':'#9AA69D')+'">'+(d.photo?'صورة محفوظة':'مفيش صورة')+'</span>'+
      '<button class="paybtn" onclick="document.getElementById(\'dev-img2\').click()">'+(d.photo?'تغيير':'صورة')+'</button></div>'+
    '<input type="file" id="dev-img2" accept="image/*" style="display:none" onchange="APP.devPhotoPicked(this)">'+
    (d.photo?'<div style="margin:-2px 2px 10px"><img src="'+d.photo+'" style="width:120px;height:120px;object-fit:cover;border-radius:12px;border:1px solid #E7ECE8"></div>':'')+
    '<button class="btn" onclick="APP.saveDevice(\''+kid+'\')">حفظ</button>'+
    '<button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button>'+
    '<div style="height:12px"></div></div></div>';
  var w=document.createElement('div'); w.id='overlay'; w.innerHTML=ov; document.body.appendChild(w);
};
APP.saveDevice=function(kid){
  var k=APP.db.contracts.filter(function(x){ return x.id===kid; })[0];
  if(!k){ APP.closeOverlay(); return; }
  var g=function(id){ var e=document.getElementById(id); return e?String(e.value||'').trim():''; };
  var old=k.dev||{};
  var dev={type:g('d-type'), model:g('d-model'), serial:g('d-serial'), buyDate:g('d-buy'), photo:old.photo||''};
  if(dev.type||dev.model||dev.serial||dev.buyDate||dev.photo) k.dev=dev; else delete k.dev;
  if(APP.audit) APP.audit('تعديل بيانات الجهاز', (k.item||'عقد')+' · سيريال '+(dev.serial||'—')+' · موديل '+(dev.model||'—'));
  APP.save(); APP.closeOverlay(); APP.toast('اتحفظ');
  APP.go('#/customer/'+k.customerId);
};

/* ---------------- payment ---------------- */
APP.openPay = function(kid, cid){
  var contracts = kid ? APP.db.contracts.filter(function(k){ return k.id===kid; })
                      : APP.contractsOf(cid).filter(function(k){ return APP.contractState(k).balance>0.5; });
  if(!contracts.length){ APP.toast('لا يوجد عقد عليه مبلغ'); return; }
  contracts.sort(function(a,b){ var x=APP.contractState(a).next, y=APP.contractState(b).next;
    return (x?x.due:'9999')<(y?y.due:'9999')?-1:1; });
  var k=contracts[0], ks=APP.contractState(k);
  var due = ks.overdueAmt+ks.dueTodayAmt;
  var amount = due>0 ? due : (ks.next? ks.next.amount : ks.balance);
  APP._payBusy=false;
  APP._pay={kid:k.id, cid:k.customerId, amount:APP.round2(Math.min(amount, ks.balance)), method:'كاش', date:APP.today(), note:''};
  var opts = contracts.length>1 ? '<div class="lbl2">العقد</div><div class="inp"><label>العقد</label><select onchange="APP.payPick(this.value)">'+
      contracts.map(function(kk){ var s2=APP.contractState(kk);
        return '<option value="'+kk.id+'">'+APP.esc(kk.item||'عقد')+' · متبقي '+APP.money(s2.balance)+'</option>'; }).join('')+'</select></div>' : '';
  var c=APP.customerOf(k.customerId);
  var ov='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>تسجيل دفعة</h1></div><div class="scroll">'+
    '<div class="card" style="padding:11px 13px"><div style="display:flex;align-items:center;gap:10px"><div class="av">'+APP.PERSON+'</div>'+
    '<div style="flex:1;min-width:0"><div class="nm" style="font-size:14px">'+APP.esc(c?c.name:'')+'</div><div class="meta">'+APP.esc(k.item||'')+'</div></div>'+
    '<div style="text-align:left"><div class="amt">'+APP.money(ks.balance)+'</div><span class="chip n">المتبقي</span></div></div></div>'+
    opts+
    '<div class="lbl2">المبلغ المستلم</div><div class="amount"><input id="pay-amount" type="number" inputmode="decimal" value="'+APP._pay.amount+'" oninput="APP._pay.amount=this.value">'+
    '<div class="hint">المستحق الآن '+APP.money(due)+' · المتبقي '+APP.money(ks.balance)+'</div></div>'+
    '<div class="lbl2">طريقة الدفع</div><div class="methods" id="pm-row">'+
    ['كاش','راتب','حافز','عمولة','فيزا'].map(function(m,i){ return '<button class="m '+(i===0?'on':'')+'" onclick="APP.payMethod(\''+m+'\',this)">'+m+'</button>'; }).join('')+'</div>'+
    '<div class="lbl2">التاريخ والملاحظة</div>'+
    '<div class="inp"><label>التاريخ</label><input type="date" value="'+APP.today()+'" onchange="APP._pay.date=this.value"></div>'+
    '<div class="inp"><label>ملاحظة</label><input class="name" placeholder="اختياري" oninput="APP._pay.note=this.value"></div>'+
    '<button class="btn" style="margin-top:14px" onclick="APP.savePay()">تأكيد الدفع</button>'+
    '<button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button>'+
    '</div></div>';
  var d=document.createElement('div'); d.id='overlay'; d.innerHTML=ov; document.body.appendChild(d);
};

APP.payPick = function(kid){
  var k=APP.db.contracts.filter(function(x){ return x.id===kid; })[0];
  if(!k) return;
  var ks=APP.contractState(k);
  APP._pay.kid=kid; APP._pay.cid=k.customerId;
  APP._pay.amount=APP.round2(Math.min(ks.overdueAmt+ks.dueTodayAmt || (ks.next?ks.next.amount:ks.balance), ks.balance));
  document.getElementById('pay-amount').value=APP._pay.amount;
  var hint=document.querySelector('#overlay .amount .hint');
  if(hint) hint.textContent='المستحق الآن '+APP.money(ks.overdueAmt+ks.dueTodayAmt)+' · المتبقي '+APP.money(ks.balance);
};
APP.payMethod = function(m, btn){
  APP._pay.method=m;
  Array.prototype.forEach.call(btn.parentNode.children,function(b){ b.className='m'; });
  btn.className='m on';
};
APP.closeOverlay = function(){ var d=document.getElementById('overlay'); if(d) d.remove(); };

APP.savePay = function(){
  if(APP._payBusy) return;   /* حارس ضد الدوس مرتين على «تأكيد الدفع» */
  var p=APP._pay, amt=APP.round2(+p.amount||0);
  if(amt<=0){ APP.toast('أدخل المبلغ'); return; }
  if(!APP.dateOK(p.date)){ APP.toast('التاريخ مطلوب — اختار تاريخ الدفعة (افتراضيًا النهاردة)'); return; }
  if(p.date>APP.today()){ APP.toast('تاريخ الدفعة بعد النهاردة — صحّحه'); return; }
  var py=APP.yearOf(p.date);
  if(APP.isYearLocked(py)){ APP.toast('سنة '+py+' مقفولة — غيّر التاريخ لسنة مفتوحة'); return; }
  /* حماية من التكرار: نفس العقد + نفس المبلغ + نفس التاريخ اتسجل قبل كده قريب؟
     بنسأل قبل ما تتسجل، ومفيش حاجة بتتسجل من غير موافقة. */
  if(!p._dupOk){
    var _now=Date.now();
    var _dup=(APP.db.payments||[]).filter(function(x){
      if(String(x.contractId)!==String(p.kid)) return false;
      if(APP.round2(+x.amount||0)!==amt) return false;
      if(String(x.date||'')!==String(p.date||'')) return false;
      var t=Date.parse(x.createdAt||'');
      return !isNaN(t) && (_now-t)<30*60*1000;
    })[0];
    if(_dup){
      APP.askBox('دفعة مكررة؟',
        'فيه دفعة بنفس المبلغ ('+APP.money(amt)+') على نفس العقد بنفس التاريخ اتسجلت '+APP.fmtWhen(_dup.createdAt)+'.\n\nلو دي نفس الدفعة، متسجلهاش تاني. اضغط «سجّل برضه» بس لو العميل دفع فعلاً مرتين.',
        function(){ APP._busy['fn:savePay']=0; APP._pay._dupOk=true; APP.savePay(); },
        'سجّل برضه', 'رجوع');
      return;
    }
  }
  APP._payBusy=true; setTimeout(function(){ APP._payBusy=false; }, 1500);
  var pid=APP.uid('p');
  APP.db.payments.push({id:pid, contractId:p.kid, amount:amt, date:p.date, createdAt:new Date().toISOString(), method:p.method, note:p.note||''});
  if(APP.settlePromises) APP.settlePromises(p.kid, amt);
  if(APP.audit){ var _c=APP.customerOf(p.cid), _en=APP.payEntryNoteForDate(p.date);
    APP.audit('تسجيل دفعة', (_c?_c.name:'')+' — '+APP.money(amt)+' في '+APP.fmtDate(p.date||APP.today())+(_en?(' · '+_en):''), null, {p:pid, k:p.kid, c:p.cid}); }
  APP.save(); APP.closeOverlay();
  if(APP.payFeedback) APP.payFeedback();
  APP.toast('تم تسجيل الدفعة');
  route();
  APP.openReceipt(pid);
};

/* ---------------- reports ---------------- */
APP.VIEWS.reports = function(){
  var s=APP.stats();
  var total=0; APP.REP_GROUPS.forEach(function(g){ total+=g.items.length; });
  var h=APP.header({title:'التقارير',sub:'مجموعات منفصلة · كل مجموعة شاشة'});
  h+='<div class="scroll">';
  h+='<div class="grid">'+
     '<div class="kpi"><div class="lbl">محصّل هذا الشهر</div><div class="val">'+APP.money(s.collectedMonth)+'</div><div class="note">'+s.collectedCount+' دفعة</div></div>'+
     '<div class="kpi red"><div class="lbl">متأخر</div><div class="val">'+APP.money(s.overdueAmt)+'</div><div class="note">'+s.overdueCount+' قسط</div></div>'+
     '<div class="kpi green"><div class="lbl">إجمالي المتبقي</div><div class="val">'+APP.money(s.balance)+'</div><div class="note">'+s.contracts+' عقد</div></div>'+
     '<div class="kpi gold"><div class="lbl">الربح المتوقع</div><div class="val">'+APP.money(s.profitExpected)+'</div><div class="note">من كل العقود</div></div>'+
     '</div>';
  h+='<div class="sectionhead"><h2>مجموعات التقارير</h2><span style="font-size:11.5px;color:#1B6B3A;font-weight:600">'+total+' تقرير</span></div>';
  h+=APP.REP_GROUPS.map(function(g){
    return '<button class="gcard" onclick="APP.go(\'#/repgroup/'+g.key+'\')">'+
      '<div class="gic"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1B6B3A" stroke-width="1.8"><path d="'+g.icon+'"/></svg></div>'+
      '<div style="flex:1;min-width:0"><div class="gt">'+APP.esc(g.name)+'</div><div class="gs">'+APP.esc(g.sub)+'</div></div>'+
      '<span class="gc">'+g.items.length+'</span>'+
      '<span class="chev">'+APP.BACK+'</span></button>';
  }).join('');
  h+='<div class="sectionhead"><h2>أدوات</h2></div><div class="card">'+
     '<button class="row" onclick="APP.go(\'#/rep-export\')"><div class="av"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1B6B3A" stroke-width="1.8"><path d="M12 3v12M8 11l4 4 4-4M4 19h16"/></svg></div>'+
       '<div style="flex:1;min-width:0"><div class="nm">تصدير Excel</div><div class="meta">كل التقارير، كل تقرير في ورقة</div></div><div class="end"><span class="chip n">فتح</span></div></button>'+
     '<button class="row" onclick="APP.backup()"><div class="av"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1B6B3A" stroke-width="1.8"><path d="M12 3l8 4v6c0 5-3.6 8-8 9-4.4-1-8-4-8-9V7z"/></svg></div>'+
       '<div style="flex:1;min-width:0"><div class="nm">نسخة احتياطية</div><div class="meta">مشاركة ملف بالبيانات</div></div><div class="end"><span class="chip n">فتح</span></div></button>'+
     '</div>';
  h+='<div style="height:14px"></div></div>';
  APP.render(h,'reports');
};

APP.backup = function(ack){
  var msg='الملف ده JSON عادي مش مشفّر — أي حد يفتحه يشوف بيانات العملاء كاملة.\n\nلو عايز نسخة محمية، فعّل تشفير ZIP من الإعدادات واستخدم نسخة المجلد.\n\nأكمّل تصدير الملف غير المشفّر؟';
  if(!ack){ APP.askBox('تصدير ملف غير مشفّر', msg, function(){ APP.backup(true); }, 'صدّر الملف'); return; }
  var payload=JSON.stringify({version:1, exportedAt:new Date().toISOString(), db:APP.portableDb()});
  var name='taysir-backup-'+APP.today()+'-json.json';
  if(APP.audit) APP.audit('تصدير ملف بيانات غير مشفّر', name);
  if(window.A && A.shareTextFile){ A.shareTextFile(name, payload); APP.toast('ملف غير مشفّر — خليه في مكان آمن'); }
  else {
    /* على الكمبيوتر (من غير جسر أندرويد): بننزّل الملف على طول */
    try{
      var b64=btoa(unescape(encodeURIComponent(payload)));
      APP.saveFile(name, b64, 'application/json');
      APP.toast('النسخة اتنزّلت — خليها في مكان آمن');
    }catch(e){ APP.toast('النسخة جاهزة'); }
  }
};

/* ---------------- settings ---------------- */
APP.VIEWS.settings = function(){
  var s=APP.db.settings;
  var _u=APP.updateState();
  var __unusedUpdState = !APP.updateUrl() ? 'مفيش رابط متظبط — التحديث التلقائي متوقف'
    : (_u ? (_u.error ? ('آخر فحص فشل: '+_u.error)
      : (APP.updNewerNow(_u) ? ('فيه إصدار أحدث: '+((_u.info||{}).versionName||'')) : 'إنت على آخر إصدار'))
    : 'لسه مفحصش');
  var h=APP.header({back:'APP.go(\'#/reports\')', title:'الإعدادات'});
  h+='<div class="scroll">'+
    '<div class="lbl2">المظهر</div>'+
    '<div class="methods"><button class="m '+(APP.themePref()==='light'?'on':'')+'" onclick="APP.setTheme(\'light\')">نهاري</button>'+
    '<button class="m '+(APP.themePref()==='dark'?'on':'')+'" onclick="APP.setTheme(\'dark\')">ليلي</button>'+
    '<button class="m '+(APP.themePref()==='auto'?'on':'')+'" onclick="APP.setTheme(\'auto\')">يتبع الموبايل</button></div>'+
    '<div class="lbl2">الشركة</div>'+
    '<div class="inp"><label>الاسم</label><input class="name" value="'+APP.esc(s.company)+'" onchange="APP.setSetting(\'company\',this.value)"></div>'+
    '<div class="inp"><label>الوصف</label><input class="name" value="'+APP.esc(s.subtitle)+'" onchange="APP.setSetting(\'subtitle\',this.value)"></div>'+
    '<div class="lbl2">نسب المكسب الجاهزة</div>'+
    '<div class="card" style="padding:12px 13px"><div class="nm">أزرار النسبة في العقد الجديد وحاسبة العرض</div>'+
    '<div class="meta">تقدر تكتب أي نسبة بنفسك في الشاشة نفسها، والقايمة دي للاختصار بس. دوس على أي نسبة تمسحها، أو اكتب نسبة جديدة تحت وتضيفها.</div>'+
    '<div class="methods" style="margin-top:9px">'+APP.markupPresets().map(function(m){
      return '<button class="m" onclick="APP.delMarkupPreset('+m+')">'+m+'% ✕</button>'; }).join('')+'</div>'+
    '<div class="inp" style="margin-top:8px"><label>نسبة جديدة %</label><input type="number" inputmode="decimal" id="mk-add" placeholder="مثال 25"></div>'+
    '<button class="m" onclick="APP.addMarkupPreset(document.getElementById(\'mk-add\').value)">إضافة النسبة</button>'+
    '<div style="font-size:10.5px;color:#8A968D;margin-top:7px;line-height:1.7">من 0٪ لـ 300٪ · حتى ٦ أزرار. القايمة دي بتغيّر الأزرار بس — أي نسبة كتبتها في عقد محفوظ فاضلة زي ما هي.</div></div>'+
    '<div class="lbl2">تأكيد تسجيل الدفعة</div>'+
    '<div class="methods">'+
      '<button class="m '+(APP.payFeedbackMode()==='vibrate'?'on':'')+'" onclick="APP.setPayFeedback(\'vibrate\')">اهتزاز</button>'+
      '<button class="m '+(APP.payFeedbackMode()==='sound'?'on':'')+'" onclick="APP.setPayFeedback(\'sound\')">صوت</button>'+
      '<button class="m '+(APP.payFeedbackMode()==='both'?'on':'')+'" onclick="APP.setPayFeedback(\'both\')">اهتزاز وصوت</button>'+
      '<button class="m '+(APP.payFeedbackMode()==='off'?'on':'')+'" onclick="APP.setPayFeedback(\'off\')">مقفول</button></div>'+
    '<div style="font-size:10.5px;color:#8A968D;margin:8px 2px">بيحصل لما الدفعة تتسجل فعلاً — مش لما تفتح الشاشة.</div>'+
    '<div class="lbl2">النسخ الاحتياطي</div>'+
    '<div class="card" style="padding:12px 13px"><div class="nm">النسخة الاحتياطية التلقائية</div>'+
    '<div class="meta">اختار مجلد مرة واحدة (تقدر تختار مجلد على Google Drive من قايمة الملفات). النسخة بتتحفظ لوحدها <b>مرة واحدة في اليوم</b>، ولو البيانات ما اتغيرتش مش بتتكتب من الأول.</div>'+
    '<div style="display:flex;gap:8px;margin-top:9px">'+
      '<button class="m" onclick="APP.pickBackupFolder()">اختيار المجلد</button>'+
      '<button class="m" onclick="APP.backupNow()">نسخة الآن</button>'+
    '</div>'+
    '<button class="m" style="width:100%;margin-top:8px;background:#1B6B3A;color:#fff;border-color:#1B6B3A" onclick="APP.driveUp()">ارفع على درايف دلوقتي</button>'+
    '<div id="du-state" style="font-size:11px;color:#6B7A70;margin-top:6px;font-weight:600;line-height:1.7">'+APP.driveUpLine()+'</div>'+
    '<div style="font-size:10.5px;color:#6B7A70;margin-top:5px;line-height:1.8">بيرفع النسخة الكاملة (ZIP) على مجلد ثابت في درايفك من غير شير ولا اختيار كل مرة. لو الإعداد لسه مش متظبط، ظبطه مرة واحدة من «إعداد الرفع المباشر» تحت.</div>'+
    '<details style="margin-top:9px;border-top:1px solid #E6EBE6;padding-top:8px"><summary style="font-size:12px;font-weight:700;cursor:pointer">إعداد الرفع المباشر (مرة واحدة)</summary>'+
    '<div style="font-size:10.5px;color:#6B7A70;margin-top:6px;line-height:1.8">الرابط والمفتاح بيجيلك من سكربت جوجل اللي بيحط النسخ في مجلد درايفك. الصقهما هنا مرة واحدة وخلاص.</div>'+
    '<div class="inp" style="margin-top:7px"><label>رابط الرفع</label><input id="du-url" dir="ltr" autocomplete="off" value="'+APP.esc(APP.driveUpCfg().url)+'" placeholder="https://script.google.com/macros/s/.../exec"></div>'+
    '<div class="inp"><label>مفتاح الرفع</label><input id="du-token" dir="ltr" autocomplete="off" value="'+APP.esc(APP.driveUpCfg().token)+'" placeholder="مفتاح الرفع"></div>'+
    '<div style="display:flex;gap:8px"><button class="m" onclick="APP.driveUpSet(document.getElementById(\'du-url\').value,document.getElementById(\'du-token\').value)">حفظ الإعداد</button>'+
    '<button class="m" onclick="APP.driveUp()">جرّب الرفع</button></div></details>'+
    '<button class="m" style="width:100%;margin-top:8px" onclick="APP.uploadDrive()">أو ارفع من شير أندرويد (ZIP + Excel)</button>'+
    '<div style="font-size:10.5px;color:#6B7A70;margin-top:7px;line-height:1.8">بيفتح شير أندرويد بالملفين مرة واحدة: <b>taysir-backup-&lt;التاريخ&gt;.zip</b> (النسخة الكاملة) و<b>taysir-&lt;التاريخ&gt;.xlsx</b>. اختار درايف من الشير وخلاص — مش محتاج مجلد متحدد.</div>'+
    '<div style="font-size:10.5px;color:#8A5A11;background:#FFF7E6;border-radius:8px;padding:7px 9px;margin-top:7px;line-height:1.8">ملف الإكسل للقراءة والمشاركة بس — مش بيرجّع صور ولا مستندات. الاسترجاع من الـZIP بس.</div>'+
    '<div style="font-size:10.5px;color:#8A968D;margin-top:7px" id="bk-state">'+'</div>'+
    (function(){ var a=APP.backupAge(), w=APP.backupWhenTxt(); return '<div style="font-size:10.5px;'+(a===null?'color:#B3261E':'color:#6B7A70')+';margin-top:5px;font-weight:600">'+
      (a===null?'عمرك ما خدت نسخة على مجلد — بياناتك على التليفون بس':('آخر نسخة اتحفظت: '+w+(a>3?(' · فات عليها '+a+' يوم'):'')))+'</div>'; })()+
    '<div style="font-size:10.5px;color:#8A968D;margin-top:5px;line-height:1.8">التلقائي بقى نسخة واحدة في اليوم، ولو البيانات ما اتغيرتش مش بيكتب نسخة جديدة. بنحتفظ بآخر ٧ نسخ وبيمسح الأقدم — وبيمسح ملفات النسخ بتاعتنا بس.</div>'+
    '</div>'+
    '<div class="lbl2">استيراد عملاء وعقود من Excel</div>'+
    '<div class="card" style="padding:12px 13px"><div class="nm">نزّل القالب، املا الأعمدة، وارفع الملف</div>'+
    '<div class="meta">الاستيراد إضافي بس: بيضيف الجديد ومابيمسحش ومابيعدّلش. المراجع الموجودة عندك بتتخطى، وأي صف فيه مشكلة بيترفض لوحده والسبب بيظهرلك قبل ما توافق.</div>'+
    '<div style="display:flex;gap:8px;margin-top:9px">'+
      '<button class="m" onclick="APP.impTemplateCustomers()">قالب العملاء (Excel)</button>'+
      '<button class="m" onclick="APP.impTemplateContracts()">قالب العقود (Excel)</button>'+
    '</div>'+
    '<button class="m" style="width:100%;margin-top:8px" onclick="APP.impPick()">اختيار ملف Excel للاستيراد</button>'+
    '<input type="file" id="phones-file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" style="display:none" onchange="APP.phonesFilePicked(this)">'+
    '<div class="lbl2" style="margin-top:14px">العملاء اللي بلا رقم</div>'+
    '<div style="font-size:10.5px;color:#6B7A70;line-height:1.8">نزّل القايمة في أي وقت، اكتب الموبايل في عمود «الموبايل» بس، وارجع استوردها: بيتحدّث رقم التليفون بس — مفيش أي خانة تانية ولا أي مبلغ بيتلمس، وأي رقم بصيغة غلط بيترفض بسببه.</div>'+
    '<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">'+
      '<button class="m" style="flex:1;min-width:140px" onclick="APP.phonesExport()">نزّل العملاء بلا رقم ('+APP.phonesMissing().length+')</button>'+
      '<button class="m" style="flex:1;min-width:140px" onclick="APP.phonesPick()">استيراد الأرقام</button>'+
    '</div>'+
    '<div style="font-size:10.5px;color:#8A968D;margin-top:7px;line-height:1.7">قالبين منفصلين من نفس حقول البرنامج: العملاء (المرجع · الاسم · التليفون · المنطقة · تاريخ الميلاد · العنوان · ملاحظة · حد الائتمان) والعقود (المرجع · مرجع العميل · اسم العميل · الصنف · تاريخ بداية العقد · تاريخ التسجيل · سعر الكاش · المقدم · نسبة المكسب · عدد الشهور · تقريب القسط · إزاحة يوم القسط · الضمان · ملاحظة). وورقة «الأقساط» اختيارية لو عندك جدول أقساط جاهز تمشي عليه زي ما هو.</div></div>'+
    '<div class="lbl2">ترخيص النسخة</div>'+
    '<div class="card" style="padding:12px 13px"><div class="nm">'+
      (APP.isActivated()? (APP.licCode()==='grandfathered'?'مفعّلة (ترقية من نسخة قديمة)':(APP.licCode()?((APP.licMaster&&APP.licMaster())?'مفعّلة — ترخيص خاص':'مفعّلة'):'نسخة تجربة')) : 'محتاجة كود تفعيل')+'</div>'+
      '<div class="meta">'+
        /* لو فيه ترخيص سليم: مفيش أي كلام عن التجربة خالص — التجربة سطر بيخص غير المفعّلين بس */
        (APP.licCode()
          ? (APP.licCode()==='grandfathered'
              ? 'مفعّلة من نسخة قديمة — مفيش كود ومفيش تجربة، والتطبيق مفتوح على الجهاز ده.'
              : ((APP.licMaster&&APP.licMaster())
                  ? 'ترخيص خاص — شغال على أي جهاز، ومش مربوط برقم الجهاز ولا بتاريخ انتهاء.'
                  : ('الكود: '+APP.esc(APP.licCode())+' — التفعيل مدى الحياة على الجهاز ده.')))
          : (APP.licTrialLeft()>0
              ? (APP.licTrialLabel()+' — باقي '+APP.licTrialLeft()+' يوم، وبعدها التطبيق بيطلب كود تفعيل.')
              : 'التطبيق مقفول لحد ما تدخل كود التفعيل.'))+
      '</div>'+
      (!APP.licCode() ? '<button class="m" style="margin-top:9px;width:100%" onclick="APP.go(\'#/activate\')">شاشة التفعيل</button>' : '')+
      '<div style="font-size:10.5px;color:#8A968D;margin-top:6px">رقم الجهاز: <span style="direction:ltr;display:inline-block">'+APP.esc(APP.licDeviceId())+'</span></div>'+
    '</div>'+
    '<div class="lbl2">قفل التطبيق</div>'+
    '<div class="card" style="padding:12px 13px"><div style="display:flex;align-items:center;gap:10px">'+
      '<div style="flex:1"><div class="nm">قفل ببصمة أو رمز الجهاز</div><div class="meta">كل مرة يفتح التطبيق يطلب بصمة أو رمز التليفون.</div></div>'+
      '<button class="switch '+(APP.lockOn()?'on':'')+'" onclick="APP.setLock('+(APP.lockOn()?'false':'true')+')"></button></div></div>'+
    '<div class="lbl2">إشعار الأقساط</div>'+
    '<div class="card" style="padding:12px 13px"><div style="display:flex;align-items:center;gap:10px">'+
      '<div style="flex:1"><div class="nm">إشعار لكل عميل مستحق</div><div class="meta">كل يوم ٩ الصبح: إشعار لكل عميل عليه قسط النهاردة، وإشعار بأقساط بعد ٣ أيام. أكتر من ٥ عملاء في يوم = إشعار واحد مجمّع، وإشعار بالمتأخرات.</div></div>'+
      '<button class="switch '+(APP.notifOn()?'on':'')+'" onclick="APP.toggleNotif()"></button></div>'+
      '<div style="font-size:10.5px;color:#6B7A70;margin-top:8px;line-height:1.8">'+APP.esc(APP.notifLine())+'</div>'+
      '<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">'+
        '<button class="m" onclick="APP.notifTest()">جرّب إشعار دلوقتي</button>'+
        '<button class="m" onclick="APP.notifExact()">اسمح بالمنبهات</button>'+
      '</div></div>'+
    '<div class="lbl2">تشفير النسخ الاحتياطي</div>'+
    '<div class="card" style="padding:12px 13px"><div style="display:flex;align-items:center;gap:10px">'+
      '<div style="flex:1"><div class="nm">'+(APP.zipPassOn()?'التشفير شغال (AES-256)':(APP.zipLocked()?'التشفير مفعّل — محتاج كلمة السر':'التشفير مقفول'))+'</div><div class="meta">'+
        (APP.zipPassOn()?'النسخ بتتكتب مشفّرة بكلمة سرك وبتتفتح بـ7-Zip. الكلمة في الذاكرة بس — لو قفلت التطبيق هتكتبها تاني.'
         :(APP.zipLocked()?'النسخ واقفة لحد ما تكتب كلمة السر — مش بنكتب نسخة غير مشفّرة.'
                          :'شغّله عشان كل نسخة احتياطية تتكتب AES-256 بكلمة سر تحددها انت.'))+'</div></div>'+
      '<button class="m" onclick="APP.openZipPass()">'+(APP.zipPassOn()?'تغيير':(APP.zipLocked()?'اكتب الكلمة':'تفعيل'))+'</button></div></div>'+
    APP.waSettingsBlock()+
    '<div class="lbl2">المساهمين</div>'+
    '<button class="m" style="width:100%" onclick="APP.goPartnersSettings()">إعدادات المساهمين — المبالغ والنسب والمسحوبات</button>'+
    '<div class="lbl2">ملف البيانات — نسخة الكمبيوتر</div>'+
    '<div class="card" style="padding:12px 13px"><div class="nm">ملف واحد للجهازين</div>'+
    '<div class="meta">صدّر ملف البيانات من هنا، وافتحه في نسخة الكمبيوتر بالاستيراد. نفس الملف ونفس الأرقام — مفيش دفتر تاني.</div>'+
    '<div style="display:flex;gap:8px;margin-top:9px">'+
      '<button class="m" onclick="APP.backup()">تصدير ملف البيانات (JSON غير مشفّر)</button>'+
      '<button class="m" onclick="document.getElementById(\'imp\').click()">استيراد ملف (بمراجعة)</button>'+
    '</div><input type="file" id="imp" accept=".json,application/json" style="display:none" onchange="APP.importData(this)"></div>'+
    '<div class="lbl2">أدوات</div>'+
    '<div class="card" style="padding:6px 0">'+
      '<button class="row" onclick="APP.go(\'#/guide\')"><div class="av"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1B6B3A" stroke-width="1.8"><path d="M4 5h7a3 3 0 0 1 3 3v11a2 2 0 0 0-2-2H4zM20 5h-7v14h5a2 2 0 0 0 2-2z"/></svg></div><div><div class="nm">دليل الاستخدام</div><div class="meta">كل حاجة بالتفصيل — من الترحيب لحد الطباعة</div></div></button>'+
      '<button class="row" onclick="APP.go(\'#/payments\')"><div class="av"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1B6B3A" stroke-width="1.8"><path d="M3 7h18M3 12h18M3 17h12"/></svg></div><div><div class="nm">سجل الدفعات</div><div class="meta">تعديل أو حذف أي دفعة اتسجلت</div></div></button>'+
      '<button class="row" onclick="APP.go(\'#/audit\')"><div class="av"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1B6B3A" stroke-width="1.8"><path d="M12 8v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18"/></svg></div><div><div class="nm">سجل التعديلات</div><div class="meta">مين غيّر إيه وامتى</div></div></button>'+
      '<button class="row" onclick="APP.go(\'#/phones\')"><div class="av"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1B6B3A" stroke-width="1.8"><path d="M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg></div><div><div class="nm">أرقام ناقصة</div><div class="meta">اكتب أرقام العملاء اللي من غير رقم</div></div></button>'+
      '<button class="row" onclick="APP.restoreFromFolder()"><div class="av"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1B6B3A" stroke-width="1.8"><path d="M12 21V9M8 13l4-4 4 4M4 5h16"/></svg></div><div><div class="nm">استرجاع آخر نسخة</div><div class="meta">من مجلد النسخة الاحتياطية — بدمج آمن</div></div></button>'+
      '<button class="row" onclick="APP.go(\'#/safety\')"><div class="av"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1B6B3A" stroke-width="1.8"><path d="M12 3l8 4v6c0 5-3.5 7.5-8 8-4.5-.5-8-3-8-8V7z"/></svg></div><div><div class="nm">نسخ الأمان على الجهاز</div><div class="meta">بتتعمل لوحدها قبل أي استيراد — ترجّعها في أي وقت</div></div></button>'+
      '<button class="row" onclick="APP.go(\'#/perms\')"><div class="av"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1B6B3A" stroke-width="1.8"><path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 8v.01M11 12h1v5h1"/></svg></div><div><div class="nm">الصلاحيات وليه</div><div class="meta">سبب كل إذن في التطبيق</div></div></button>'+
    '</div>'+
    '<div class="lbl2">السنوات المقفولة</div>'+
    '<div class="card" style="padding:12px 13px">'+
    ((APP.lockedYears().length) ? APP.lockedYears().map(function(y){
        return '<div style="display:flex;align-items:center;gap:8px;padding:7px 0;border-top:1px solid #F1F4F1">'+
          '<div style="flex:1;font-size:12.5px">سنة '+y+'</div>'+
          '<button class="m" onclick="APP.toggleYearLock('+y+')">فتح</button></div>';
      }).join('') : '<div class="empty" style="padding:10px 0">مفيش سنوات مقفولة</div>')+
    '<div style="font-size:10.5px;color:#8A968D;margin-top:7px">السنة المقفولة للقراءة بس: مفيش تعديل على عقودها ولا دفعاتها، والأرصدة المتبقية بتتحصّل عادي بدفعات السنة الجديدة.</div>'+
    '<button class="m" style="margin-top:8px" onclick="APP.go(\'#/rep-closing\')">التقفيل السنوي</button></div>'+
    /* كارت شاشة الترحيب اتشال من الإعدادات — الشاشة بتظهر دايمًا ٣ ثواني (ثابتة في الكود) */
    APP.tpCard()+
    '<div class="lbl2" id="sec-upd">آخر تحديث</div>'+
    '<div class="card" style="padding:11px 13px"><div class="nm">إصدار '+(APP.VER||'')+'</div></div>'+
    '<div style="display:flex;gap:8px;margin-top:8px"><button class="m" onclick="APP.go(\'#/recon\')">مطابقة المدفوعات</button></div>'+
    '<div class="lbl2">بدء جديد</div>'+
    '<button class="btn" onclick="APP.exportFullExcel()">تصدير كل البيانات إكسل</button>'+
    '<div style="font-size:10.5px;color:#8A968D;margin:6px 0 10px;line-height:1.7">ملف واحد فيه سبع شيتات: العملاء · العقود · الدفعات · المصروفات · المسحوبات · المساهمين · ملخص. للقراءة والتعديل برّه — أي تعديل فيه مش بيرجع للتطبيق.</div>'+
    '<button class="btn ghost" style="color:#B3261E;border-color:#E8C4C0" onclick="APP.confirmReset()">حذف كل البيانات والبدء من جديد</button>'+
    '<div style="font-size:10.5px;color:#B3261E;margin:8px 2px;line-height:1.7">بيمسح كل العملاء والعقود والدفعات من التطبيق ويفتح على قاعدة بيانات فاضية — مش بيرجّع بيانات ملف الإكسل. مفيش رجوع بعد التأكيد إلا من نسخة احتياطية.</div>'+
    '<div style="height:14px"></div><div style="text-align:center;font-size:10.5px;color:#9AA69D">التيسير للتقسيط · إصدار '+(APP.VER||'2.4')+'</div>'+
    '<div style="text-align:center;font-size:11.5px;font-weight:600;color:#6B7A70;margin:6px 2px 0">'+(APP.SIGN||'تصميم مهندس/ أحمد عيسى')+'</div>'+
    '</div>';
  APP.render(h,null);
  APP.backupState();
};
APP.setSetting = function(k,v){ APP.db.settings[k]=v; APP.save(); APP.toast('تم الحفظ'); };
APP.toggleDeposit = function(){ APP.db.settings.depositDeductsFromTotal = !(APP.db.settings.depositDeductsFromTotal!==false); APP.save(); APP.VIEWS.settings(); };
/* نسب المساهمين بقت بتتحسب من المبالغ — مفيش نسبة تتكتب بالإيد */
APP.setRounding = function(v){ APP.db.settings.installmentRounding=v; APP.save(); APP.VIEWS.settings(); };
APP.setExtendMax = function(n){ APP.db.settings.extendMax=Math.max(0,Math.min(15,Math.round(+n||0))); APP.save(); APP.toast('اتحفظ أقصى تمديد'); APP.VIEWS.settings(); };
APP.setBlockDays = function(v){ var n=Math.round(+v||20); APP.db.settings.blockDays=Math.max(1,Math.min(120,n)); APP.save(); APP.toast('اتحفظ حد المنع'); APP.VIEWS.settings(); };

/* ---------- تأكيد تسجيل الدفعة: اهتزاز / صوت ---------- */
APP.payFeedbackMode = function(){ return APP.db.settings.payFeedback || 'vibrate'; };
APP.setPayFeedback = function(v){ APP.db.settings.payFeedback=v; APP.save(); APP.VIEWS.settings(); };
APP.payFeedback = function(){
  var m=APP.payFeedbackMode();
  if(m==='off') return;
  if(m==='vibrate' || m==='both'){
    try{ if(navigator.vibrate) navigator.vibrate([45,70,45]); }catch(e){}
  }
  if(m==='sound' || m==='both'){
    try{
      var AC=window.AudioContext||window.webkitAudioContext;
      if(AC){
        APP._ac=APP._ac||new AC();
        var ctx=APP._ac;
        if(ctx.state==='suspended') ctx.resume();
        var t0=ctx.currentTime;
        [880,1320].forEach(function(f,i){
          var o=ctx.createOscillator(), g=ctx.createGain(), t=t0+i*0.1;
          o.type='sine'; o.frequency.value=f;
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(0.18, t+0.012);
          g.gain.exponentialRampToValueAtTime(0.0001, t+0.085);
          o.connect(g); g.connect(ctx.destination);
          o.start(t); o.stop(t+0.1);
        });
      }
    }catch(e){}
  }
};

/* ---------- ملخص سريع أول ما التطبيق يفتح ---------- */
/* الملخص السريع بقى مفعّل دايمًا — مفيش مفتاح يوقفه */
APP.openSummaryOn = function(){ return true; };
APP.toggleOpenSummary = function(){ APP.db.settings.openSummary = !APP.openSummaryOn(); APP.save(); APP.VIEWS.settings(); };
APP.showOpenSummary = function(){
  if(APP._noSummary) return;
  if(!APP.openSummaryOn()) return;
  if(document.getElementById('open-summary')) return;
  var t=APP.todayRows();
  function ln(lbl,val,note){
    return '<div class="row"><div style="flex:1"><div class="nm">'+lbl+'</div><div class="meta">'+note+'</div></div>'+
      '<div class="end"><div class="amt">'+APP.money(val)+'</div></div></div>';
  }
  var d=document.createElement('div'); d.id='open-summary';
  d.innerHTML='<div class="overlay"><div class="topbar"><h1>ملخص سريع</h1></div><div class="scroll">'+
    '<div style="font-size:11px;color:#6B7A70;margin:2px 3px 9px">'+APP.fmtDate(t.today)+' · '+APP.dayName(t.today)+'</div>'+
    '<div class="card" style="padding:0">'+
      ln('مستحق اليوم', t.dueSum, t.due.length+' قسط')+
      ln('متأخر', t.overSum, t.over.length+' قسط')+
      ln('قبل الميعاد ('+t.days+' أيام)', t.soonSum, t.soon.length+' قسط')+
    '</div>'+
    '<button class="btn" onclick="APP.closeOpenSummary()">تمام</button>'+
    '<button class="btn ghost" onclick="APP.closeOpenSummary();APP.go(\'#/today\')">لوحة النهاردة</button>'+
    '</div></div>';
  document.body.appendChild(d);
};
APP.closeOpenSummary = function(){ var d=document.getElementById('open-summary'); if(d) d.remove(); };
APP.confirmReset = function(){
  var d=document.createElement('div'); d.id='overlay';
  var bkn=APP.db.customers.length+' عميل · '+APP.db.contracts.length+' عقد · '+APP.db.payments.length+' دفعة';
  d.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>حذف كل البيانات</h1></div>'+
   '<div class="scroll"><div class="card" style="padding:14px"><div style="font-size:13px;line-height:1.8;color:#B3261E;font-weight:600">هيتم حذف كل البيانات الموجودة نهائيًا والبدء بقاعدة بيانات فاضية.</div>'+
   '<div style="font-size:12px;line-height:1.8;margin-top:6px">اللي هيتمسح دلوقتي: '+bkn+'. ومش بيرجّع بيانات ملف الإكسل الأصلي — التطبيق بيفتح فاضي.</div>'+
   '<div style="font-size:11.5px;line-height:1.8;margin-top:8px;color:#6B7A70">مفيش رجوع بعد التأكيد إلا لو عندك نسخة احتياطية محفوظة (الإعدادات ← النسخ الاحتياطي).</div></div>'+
   '<button class="btn" style="background:#B3261E" onclick="APP.doReset()">أيوة، احذف كل البيانات</button><button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button></div></div>';
  document.body.appendChild(d);
};
APP.doReset = function(){ APP.reset(); APP.closeOverlay(); APP.toast('اتمسحت كل البيانات — التطبيق بقى فاضي'); APP.go('#/home'); };

/* ---------------- customer edit / contract menu ---------------- */
APP.editCustomer = function(id){
  var c=APP.customerOf(id);
  var d=document.createElement('div'); d.id='overlay';
  d.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>تعديل العميل</h1></div><div class="scroll">'+
    '<div class="inp"><label>الاسم</label><input class="name" id="ec-name" value="'+APP.esc(c.name)+'"></div>'+
    '<div class="inp"><label>التليفون</label><input id="ec-phone" value="'+APP.esc(c.phone||'')+'"></div>'+
    '<div class="inp"><label>المنطقة</label><input class="name" id="ec-area" placeholder="مثال: سيدي جابر" value="'+APP.esc(c.area||'')+'"></div>'+
    '<div class="inp"><label>تاريخ الميلاد</label><input type="date" id="ec-birth" value="'+APP.esc(c.birth||'')+'"></div>'+
    '<div class="inp"><label>العنوان</label><input class="name" id="ec-addr" placeholder="الشارع والرقم" value="'+APP.esc(c.address||'')+'"></div>'+
    '<div class="lbl2">ملاحظة على العميل</div>'+
    '<div class="inp" style="display:block"><textarea id="ec-note" placeholder="مثال: وعد بالسداد يوم 15" style="width:100%;border:0;outline:0;background:none;font:inherit;font-size:13px;color:inherit;resize:vertical;min-height:70px;line-height:1.6">'+APP.esc(c.note||'')+'</textarea></div>'+
    '<button class="btn" onclick="APP.saveCustomer(\''+id+'\')">حفظ</button><button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button></div></div>';
  document.body.appendChild(d);
};
APP.saveCustomer = function(id){
  var c=APP.customerOf(id);
  c.name=(document.getElementById('ec-name').value||'').trim()||c.name;
  c.phone=(document.getElementById('ec-phone').value||'').trim();
  var elN=document.getElementById('ec-note');
  if(elN) c.note=(elN.value||'').trim();
  var elA=document.getElementById('ec-area'), elAd=document.getElementById('ec-addr');
  if(elA) c.area=(elA.value||'').trim();
  if(elAd) c.address=(elAd.value||'').trim();
  var elB=document.getElementById('ec-birth');
  if(elB){
    var bv=(elB.value||'').trim();
    if(!bv) delete c.birth;
    else if(/^\d{4}-\d{2}-\d{2}$/.test(bv)) c.birth=bv;
  }
  APP.save(); APP.closeOverlay(); APP.toast('تم الحفظ'); route();
};
/* ملاحظة العميل + آخر مرة اتواصل معاه */
APP.custNote = function(id){
  var c=APP.customerOf(id); if(!c) return;
  var d=document.createElement('div'); d.id='overlay';
  d.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>ملاحظة العميل</h1></div><div class="scroll">'+
    '<div class="inp" style="display:block"><textarea id="cn-txt" placeholder="مثال: وعد بالسداد يوم 15" style="width:100%;border:0;outline:0;background:none;font:inherit;font-size:13px;color:inherit;resize:vertical;min-height:90px;line-height:1.6">'+APP.esc(c.note||'')+'</textarea></div>'+
    '<button class="btn" onclick="APP.saveCustNote(\''+id+'\')">حفظ</button><button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button></div></div>';
  document.body.appendChild(d);
};
APP.saveCustNote = function(id){
  var c=APP.customerOf(id); if(!c) return;
  var el=document.getElementById('cn-txt');
  var v=el?(el.value||'').trim():'';
  var old=c.note||'';
  c.note=v;
  if(v!==old) APP.audit('ملاحظة عميل', c.name+' — '+(v? v.slice(0,120) : 'اتشالت'), null, {c:id});
  APP.save(); APP.closeOverlay(); APP.toast('اتحفظت الملاحظة'); route();
};
APP.toggleVip = function(id){
  var c=APP.customerOf(id); if(!c) return;
  if(c.vip){ delete c.vip; } else { c.vip=true; }
  APP.audit(c.vip?'عميل مميز':'شيل علامة العميل المميز', c.name, null, {c:id});
  APP.save(); APP.toast(c.vip?'اتعلّم كعميل مميز ★':'اتشالت النجمة'); route();
};
APP.birthdayGreet = function(cid){
  var c=APP.customerOf(cid); if(!c) return;
  var num=APP.waDigits(c.phone);
  if(!num || num.length<9){ APP.toast('العميل من غير رقم — اكتبه الأول'); APP.go('#/phones'); return; }
  var co=((APP.db.settings||{}).company||'');
  var txt='كل سنة وانت طيب يا '+c.name+' 🎂\nعقبال ١٠٠ سنة إن شاء الله.\n— '+co;
  APP.openLink('https://wa.me/'+num+'?text='+encodeURIComponent(txt));
};
/* بحث جوه ملف العميل — بيخفي الكروت من غير ما يعيد رسم الشاشة (الكيبورد مبيقعش) */
APP.custSearch = function(v){
  var q=(v||'').trim();
  var cards=document.querySelectorAll('#app .ccard'), shown=0, i;
  for(i=0;i<cards.length;i++){
    var t=cards[i].getAttribute('data-q')||'';
    var ok=(!q || t.indexOf(q)>=0);
    cards[i].style.display = ok ? '' : 'none';
    if(ok) shown++;
  }
  var none=document.getElementById('cq-none');
  if(none) none.style.display = (q && !shown) ? '' : 'none';
};
APP.markContact = function(id){
  var c=APP.customerOf(id); if(!c) return;
  var prev=c.lastContact||'';
  c.lastContact=APP.today();
  APP.audit('تواصل مع عميل', c.name+' — '+APP.fmtDate(c.lastContact)+(prev?' (قبلها '+APP.fmtDate(prev)+')':''), null, {c:id});
  APP.save(); APP.toast('اتسجل التواصل النهاردة'); route();
};
APP.contractMenu = function(kid){
  var k=APP.db.contracts.filter(function(x){ return x.id===kid; })[0];
  var d=document.createElement('div'); d.id='overlay';
  d.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>'+APP.esc(k.item||'عقد')+'</h1></div><div class="scroll">'+
    '<div class="card"><div class="tt"><span>سعر الكاش</span><b>'+APP.money(k.cash)+'</b></div>'+
    '<div class="tt"><span>المقدم</span><b>'+APP.money(k.deposit)+'</b></div>'+
    '<div class="tt"><span>الإجمالي</span><b>'+APP.money(APP.round2((+k.total||0)+(+k.adjTotal||0)))+'</b></div>'+
    ((+k.adjTotal||0)?('<div class="tt"><span>تعديل على العقد</span><b>'+((+k.adjTotal>0?'+':'')+APP.money(k.adjTotal))+'</b></div>'):'')+
    '<div class="tt"><span>عدد الأقساط</span><b>'+k.months+'</b></div>'+
    '<div class="tt"><span>تاريخ بداية العقد</span><b>'+APP.fmtDate(k.date)+'</b></div>'+
    '<div class="tt"><span>تاريخ التسجيل</span><b>'+APP.fmtDate(APP.regDateOf(k))+'</b></div>'+
    '<div class="tt"><span>الضمان</span><b>'+(+k.warrantyMonths? (+k.warrantyMonths)+' شهر — ينتهي '+APP.fmtDate(APP.warrantyEnd(k)) : 'بدون')+'</b></div></div>'+
    '<div class="card" style="padding:11px 13px"><div class="nm" style="margin-bottom:6px">مدة الضمان</div>'+
      '<select class="sel" onchange="APP.setWarranty(\''+kid+'\',this.value)">'+
        [0,6,12,18,24,36].map(function(m){ return '<option value="'+m+'" '+((+k.warrantyMonths||0)===m?'selected':'')+'>'+(m?m+' شهر':'بدون ضمان')+'</option>'; }).join('')+
      '</select></div>'+
    '<div style="font-size:10.5px;color:#6B7A70;margin:2px 2px 8px;line-height:1.7">تقريب القسط: كل قسط لسه ما اتدفعش مقرّب لفوق لأقرب ١٠ جنيه — وإجمالي العقد = مجموع الأقساط.</div>'+
    (k.cancelled? '<div class="card" style="padding:11px 13px"><div class="nm" style="color:#B3261E">العقد ملغي</div><div class="meta">'+APP.fmtDate(k.cancelled.date)+(k.cancelled.reason?' · '+APP.esc(k.cancelled.reason):'')+' · مشطوب '+APP.money(k.cancelled.writtenOff)+'</div></div>' :
     '<div class="methods" style="margin-top:8px">'+
       '<button class="m" onclick="APP.closeOverlay();APP.editContract(\''+kid+'\')">تعديل العقد</button>'+
       '<button class="m" onclick="APP.closeOverlay();APP.openPromise(APP.db.contracts.filter(function(x){return x.id===\''+kid+'\';})[0].customerId,\''+kid+'\')">وعد سداد</button>'+
       '<button class="m" onclick="APP.closeOverlay();APP.openReschedule(\''+kid+'\')">إعادة جدولة</button>'+
       '<button class="m" onclick="APP.closeOverlay();APP.openEarlySettle(\''+kid+'\')">تسديد مبكر</button>'+
       '<button class="m" onclick="APP.closeOverlay();APP.openBulk(\''+kid+'\')">تعديل الجدول (جماعي)</button>'+
       '<button class="m" onclick="APP.closeOverlay();APP.openPostpone(\''+kid+'\')">تأجيل قسط</button>'+
       '<button class="m" onclick="APP.closeOverlay();APP.openDiscount(\''+kid+'\')">إعفاء/تسوية</button>'+
       '<button class="m" onclick="APP.closeOverlay();APP.openCancel(\''+kid+'\')">إلغاء العقد</button>'+
     '</div>')+
    '<div class="methods" style="margin-top:8px">'+
      '<button class="m" onclick="APP.printDoc(\'contract\',\''+kid+'\')">طباعة العقد</button>'+
      '<button class="m" onclick="APP.imgContract(\''+kid+'\')">العقد كصورة</button>'+
    '</div>'+
    '<div class="methods" style="margin-top:6px">'+
      '<button class="m" onclick="APP.printDoc(\'schedule\',\''+kid+'\')">طباعة جدول الأقساط</button>'+
      '<button class="m" onclick="APP.imgSchedule(\''+kid+'\')">الجدول كصورة</button>'+
    '</div>'+
    '<div class="methods" style="margin-top:6px">'+
      (k.freezeFrom
        ? '<button class="m" onclick="APP.closeOverlay();APP.unfreezeContract(\''+kid+'\')">تشغيل العقد تاني</button>'
        : '<button class="m" onclick="APP.closeOverlay();APP.freezeContract(\''+kid+'\')">تجميد العقد</button>')+
    '</div>'+
    '<button class="btn ghost" onclick="APP.closeOverlay();APP.delContract(\''+kid+'\')">حذف العقد ودفعاته</button>'+
    '<button class="btn" onclick="APP.closeOverlay()">إغلاق</button></div></div>';
  document.body.appendChild(d);
};
APP.setWarranty = function(kid,v){
  var k=APP.db.contracts.filter(function(x){ return x.id===kid; })[0]; if(!k) return;
  if(APP.isYearLocked(APP.yearOfContract(k))){ APP.toast('سنة '+APP.yearOfContract(k)+' مقفولة — العقد للقراءة بس'); return; }
  k.warrantyMonths=+v||0; APP.save(); APP.closeOverlay(); APP.toast('اتحفظ الضمان'); route();
};
/* حذف العقد: شاشة تأكيد بتقول اللي هيتحذف بالظبط + سبب — زي حذف الدفعة */
APP.delContract = function(kid){
  var kk=APP.db.contracts.filter(function(k){ return k.id===kid; })[0];
  if(!kk){ APP.toast('العقد مش موجود'); return; }
  if(APP.isYearLocked(APP.yearOfContract(kk))){ APP.toast('سنة '+APP.yearOfContract(kk)+' مقفولة — مينفعش تحذف عقودها'); return; }
  var c=APP.customerOf(kk.customerId)||{name:''};
  var pays=APP.db.payments.filter(function(p){ return p.contractId===kid; });
  var paySum=0; pays.forEach(function(p){ paySum=APP.round2(paySum+(+p.amount||0)); });
  var ks=APP.contractState(kk);
  APP._dc={kid:kid, reason:''};
  var d=document.createElement('div'); d.id='overlay';
  d.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>حذف العقد</h1></div><div class="scroll">'+
    '<div class="card" style="padding:12px 13px;background:#FDECEA;border-color:#F7D7D2">'+
      '<div style="font-size:13px;font-weight:700;color:#B3261E">متأكد إنك عايز تحذف العقد؟</div>'+
      '<div style="font-size:12px;color:#7A3B35;margin-top:5px">'+APP.esc(c.name||'')+' · '+APP.esc(kk.item||'عقد')+'<br>'+
      'إجمالي العقد '+APP.money(ks.total)+' ج.م · المدفوع '+APP.money(ks.paid)+' ج.م · تاريخ بداية العقد '+APP.fmtDate(kk.date)+'</div>'+
      '<div style="font-size:11px;color:#7A3B35;margin-top:7px">'+ (pays.length
        ? ('هيتحذف معاه '+pays.length+' دفعة بإجمالي '+APP.money(paySum)+' ج.م — وهتتشال من التحصيل ومن حسابات السنة.')
        : 'مفيش دفعات متسجلة على العقد ده.') +'</div>'+
      '<div style="font-size:11px;color:#7A3B35;margin-top:7px">الحذف نهائي: العقد ودفعاته بيتشالوا من التطبيق خالص، ومفيش رجوع إلا من نسخة احتياطية قديمة.</div></div>'+
    '<div class="inp"><label>سبب الحذف</label><input class="name" placeholder="مثال: العقد اتسجل بالغلط" oninput="APP._dc.reason=this.value"></div>'+
    '<button class="btn" style="margin-top:14px;background:#B3261E" onclick="APP.doDelContract()">تأكيد الحذف</button>'+
    '<button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button>'+
    '</div></div>';
  document.body.appendChild(d);
};
APP.doDelContract = function(){
  var q=APP._dc; if(!q) return;
  var kk=APP.db.contracts.filter(function(k){ return k.id===q.kid; })[0];
  if(!kk){ APP.closeOverlay(); return; }
  if(APP.isYearLocked(APP.yearOfContract(kk))){ APP.toast('سنة '+APP.yearOfContract(kk)+' مقفولة — مينفعش تحذف عقودها'); APP.closeOverlay(); return; }
  var c=APP.customerOf(kk.customerId)||{name:''};
  var pays=APP.db.payments.filter(function(p){ return p.contractId===q.kid; });
  if(pays.some(function(p){ return APP.isYearLocked(APP.yearOf(p.date||APP.regDateOf(kk))); })){ APP.toast('عليه دفعات في سنة مقفولة؛ مينفعش تحذف العقد'); return; }
  var paySum=0; pays.forEach(function(p){ paySum=APP.round2(paySum+(+p.amount||0)); });
  var ks=APP.contractState(kk);
  var detail=(c.name||'')+' — '+(kk.item||'عقد')+' · تاريخ بداية العقد '+APP.fmtDate(kk.date)+' · إجمالي '+APP.money(ks.total)+
    ' · مدفوع '+APP.money(ks.paid)+' · اتحذفت معاه '+pays.length+' دفعة بإجمالي '+APP.money(paySum)+(q.reason?(' · السبب: '+q.reason):'');
  APP.db.contracts=APP.db.contracts.filter(function(k){ return k.id!==q.kid; });
  APP.db.payments=APP.db.payments.filter(function(p){ return p.contractId!==q.kid; });
  if(APP.audit) APP.audit('حذف عقد', detail, null, {c:kk.customerId});
  APP._dc=null;
  APP.save(); APP.closeOverlay(); APP.toast('اتحذف العقد ودفعاته'); route();
};

/* ---------------- statement ---------------- */
APP.VIEWS.statement = function(cid){
  var c=APP.customerOf(cid); if(!c){ APP.go('#/customers'); return; }
  var st=APP.customerState(c), rows='';
  st.contracts.forEach(function(k){
    var ks=APP.contractState(k);
    rows+='<tr><td>'+APP.esc(k.item||'عقد')+'</td><td class="num">'+APP.fmtDate(k.date)+'</td><td class="num">'+APP.money(APP.cardTotal(k,ks))+'</td><td class="num">'+APP.money(ks.paid)+'</td><td class="num" style="font-weight:700">'+APP.money(ks.balance)+'</td></tr>';
  });
  var pays=APP.db.payments.filter(function(p){ return st.contracts.some(function(k){ return k.id===p.contractId; }); })
    .sort(function(a,b){ return (a.date||'')<(b.date||'')?1:-1; }).slice(0,4);
  var h=APP.header({back:'APP.go(\'#/customer/'+cid+'\')', title:'كشف حساب', sub:c.name});
  h+='<div class="scroll">'+
    '<div class="paper"><div class="ph"><img src="logo.png"></div>'+
    '<div style="padding:8px 13px;border-bottom:1px solid #F1F4F1;display:flex;justify-content:space-between;font-size:11.5px"><span style="color:#6B7A70">العميل</span><b>'+APP.esc(c.name)+'</b></div>'+
    '<table><thead><tr><th>الصنف</th><th>التاريخ</th><th>الإجمالي</th><th>مدفوع</th><th>متبقي</th></tr></thead><tbody>'+rows+'</tbody></table>'+
    '<div style="padding:7px 13px 2px;font-size:11px;color:#6B7A70;font-weight:600">آخر الدفعات</div>'+
    (pays.length? pays.map(function(p){ var _en=APP.payEntryNote(p); return '<div class="payrow"><span style="color:#8A968D">'+APP.fmtDate(p.date)+(_en?('<div style="font-size:9px;color:#8A6A18;margin-top:1px">'+_en+'</div>'):'')+'</span><span>'+APP.esc(p.method||'كاش')+'</span><span class="amt" style="margin-right:auto;font-size:11.5px">'+APP.money(p.amount)+'</span></div>'; }).join('') : '<div class="empty" style="padding:12px">لا توجد دفعات</div>')+
    '<div style="padding:8px 13px;background:#F6F8F6;border-top:1px solid #E7ECE8">'+
      '<div class="tt" style="padding:1px 0"><span>إجمالي مدفوع</span><b>'+APP.money(st.paid)+'</b></div>'+
      '<div class="tt" style="padding:1px 0"><span>متأخر</span><b style="color:#B3261E">'+APP.money(st.overdueAmt)+'</b></div>'+
      '<div class="tt" style="padding:5px 0 0;font-size:13.5px"><span style="font-weight:700">الرصيد المتبقي</span><b style="color:#1B6B3A;font-size:15px">'+APP.money(st.balance)+'</b></div>'+
    '</div>'+
    '<div style="padding:7px 13px;text-align:center;font-size:9.5px;color:#9AA69D">'+APP.esc(APP.db.settings.subtitle)+' · كشف حساب مُصدر من التطبيق · '+APP.fmtDate(APP.today())+'</div></div>'+
    '<button class="btn" onclick="APP.imgStatement(\''+cid+'\')">مشاركة كصورة مطبوعة</button>'+
    '<button class="btn ghost" onclick="APP.printDoc(\'statement\',\''+cid+'\')">طباعة كشف الحساب</button>'+
    '<button class="btn ghost" onclick="APP.shareStatementText(\''+cid+'\')">مشاركة كنص</button>'+
    '<button class="btn ghost" onclick="APP.exportStatement(\''+cid+'\')">تصدير Excel</button>'+
    '</div>';
  APP.render(h,null);
};

APP.statementLines = function(cid){
  var c=APP.customerOf(cid), st=APP.customerState(c), L=[];
  L.push(APP.db.settings.company+' — كشف حساب');
  L.push('العميل: '+c.name+(c.phone? ' · '+c.phone : ''));
  L.push('التاريخ: '+APP.fmtDate(APP.today()));
  L.push('');
  st.contracts.forEach(function(k){
    var ks=APP.contractState(k);
    L.push('• '+(k.item||'عقد')+' — إجمالي '+APP.money(APP.cardTotal(k,ks))+' · مدفوع '+APP.money(ks.paid)+' · متبقي '+APP.money(ks.balance));
  });
  L.push('');
  if(st.overdueAmt>0) L.push('متأخر: '+APP.money(st.overdueAmt));
  L.push('الرصيد المتبقي: '+APP.money(st.balance)+' ج.م');
  return L.join('\n');
};
APP.shareStatementText = function(cid){
  var txt=APP.statementLines(cid);
  if(window.A && A.shareText) A.shareText(txt); else APP.toast('لا يمكن المشاركة');
};

APP.shareStatement = function(cid){
  var c=APP.customerOf(cid), st=APP.customerState(c);
  var img=new Image();
  img.onload=function(){
    var W=760, H=1060, cv=document.createElement('canvas'); cv.width=W; cv.height=H;
    var x=cv.getContext('2d');
    x.fillStyle='#fff'; x.fillRect(0,0,W,H);
    x.direction='rtl'; x.textAlign='right';
    var lw=170, lh=lw*img.height/img.width;
    x.drawImage(img, W/2-lw/2, 26, lw, lh);
    var y=26+lh+34;
    x.fillStyle='#0E3D22'; x.font='700 26px "Noto Sans Arabic",sans-serif';
    x.fillText('كشف حساب', W-40, y); x.font='400 20px "Noto Sans Arabic",sans-serif';
    x.fillStyle='#6B7A70'; x.fillText(c.name, W-40, y+30);
    x.textAlign='left'; x.fillText(APP.fmtDate(APP.today()), 40, y+30); x.textAlign='right';
    y+=70;
    x.strokeStyle='#E7ECE8'; x.beginPath(); x.moveTo(40,y); x.lineTo(W-40,y); x.stroke(); y+=30;
    x.fillStyle='#6B7A70'; x.font='600 17px "Noto Sans Arabic",sans-serif';
    x.fillText('الصنف', W-40, y); x.fillText('الإجمالي', W-260, y); x.fillText('مدفوع', W-420, y); x.fillText('متبقي', W-570, y);
    y+=12; x.beginPath(); x.moveTo(40,y); x.lineTo(W-40,y); x.stroke(); y+=30;
    x.font='400 18px "Noto Sans Arabic",sans-serif';
    st.contracts.forEach(function(k){
      var ks=APP.contractState(k);
      x.fillStyle='#14211A'; x.fillText(String(k.item||'عقد').slice(0,22), W-40, y);
      x.fillText(APP.money(APP.cardTotal(k,ks)), W-260, y); x.fillText(APP.money(ks.paid), W-420, y);
      x.fillStyle='#0E3D22'; x.font='700 18px "Noto Sans Arabic",sans-serif'; x.fillText(APP.money(ks.balance), W-570, y);
      x.font='400 18px "Noto Sans Arabic",sans-serif'; y+=32;
      x.strokeStyle='#F1F4F1'; x.beginPath(); x.moveTo(40,y-12); x.lineTo(W-40,y-12); x.stroke();
    });
    y+=16;
    x.fillStyle='#F6F8F6'; x.fillRect(40,y,W-80,120); y+=36;
    x.fillStyle='#14211A'; x.font='400 19px "Noto Sans Arabic",sans-serif';
    x.fillText('إجمالي مدفوع', W-60, y); x.textAlign='left'; x.fillText(APP.money(st.paid), 60, y); x.textAlign='right'; y+=34;
    if(st.overdueAmt>0){ x.fillStyle='#B3261E'; x.fillText('متأخر', W-60, y); x.textAlign='left'; x.fillText(APP.money(st.overdueAmt), 60, y); x.textAlign='right'; y+=34; }
    x.fillStyle='#0E3D22'; x.font='700 22px "Noto Sans Arabic",sans-serif';
    x.fillText('الرصيد المتبقي', W-60, y); x.textAlign='left'; x.fillText(APP.money(st.balance)+' ج.م', 60, y);
    x.fillStyle='#9AA69D'; x.font='400 14px "Noto Sans Arabic",sans-serif'; x.textAlign='center';
    x.fillText(APP.db.settings.subtitle+' · صادر من التطبيق', W/2, H-40);
    var data=cv.toDataURL('image/png');
    if(window.A && A.shareImage) A.shareImage(data); else APP.toast('تعذر المشاركة');
  };
  img.onerror=function(){ APP.toast('تعذر إنشاء الصورة'); };
  img.src=(window.APP_LOGO_DATA||'logo.png');
};

/* ---------------- router ---------------- */
function route(){
  var h=location.hash.replace(/^#/,'')||'/home';
  var p=h.split('/').filter(Boolean);
  var v=p[0]||'home';
  if(v==='customers') APP.VIEWS.customers();
  else if(v==='customer') APP.VIEWS.customer(p[1]);
  else if(v==='new') APP.VIEWS.newContract(p[1]||null);
  else if(v==='collect') APP.VIEWS.collect();
  else if(v==='reports') APP.VIEWS.reports();
  else if(v==='repgroup') APP.VIEWS.repGroup(p[1]);
  else if(v==='kpi') APP.VIEWS.kpiDetail(p[1]);
  else if(v==='search') APP.VIEWS.search();
  else if(v==='partners-file') APP.VIEWS.partnersFile();
  else if(v==='due-tomorrow') APP.VIEWS.dueTomorrow();
  else if(v==='restore-list') APP.VIEWS.restoreList();
  else if(v==='settings') APP.VIEWS.settings();
  else if(v==='phones-preview') APP.VIEWS.phonesPreview();
  else if(v==='mergecust') APP.VIEWS.mergeCust(p[1]);
  else if(v==='mergeprev') APP.VIEWS.mergePrev(p[1],p[2]);
  else if(v==='statement') APP.VIEWS.statement(p[1]);
  else if(v==='rep-aging') APP.VIEWS.repAging();
  else if(v==='rep-week') APP.VIEWS.repWeek();
  else if(v==='rep-collect') APP.VIEWS.repCollect();
  else if(v==='rep-profit') APP.VIEWS.repProfit();
  else if(v==='rep-items') APP.VIEWS.repItems();
  else if(v==='rep-paidoff') APP.VIEWS.repPaidOff();
  else if(v==='rep-top10') APP.VIEWS.repTop10();
  else if(v==='rep-sales') APP.VIEWS.repSales();
  else if(v==='rep-collect12') APP.VIEWS.repCollect12();
  else if(v==='wa-bulk') APP.VIEWS.waBulk();
  else if(v==='rep-statements') APP.VIEWS.repStatements();
  else if(v==='rep-custom') APP.VIEWS.repCustom();
  else if(v==='rep-changes') APP.VIEWS.repChanges();
  else if(v==='rep-export') APP.VIEWS.repExport();
  else if(v==='ledger-import') APP.VIEWS.ledgerImport();
  else if(v==='cust-import') APP.VIEWS.custImport();
  else if(v==='activate') APP.VIEWS.activate();
  else if(v==='rep-remind') APP.VIEWS.remindAll();
  else if(v==='partners') APP.VIEWS.partners();
  else if(v==='partner') APP.VIEWS.partnerCard(p[1], p[2]?+p[2]:0);
  else if(v==='withdrawals') APP.VIEWS.withdrawals();
  else if(v==='warnings') APP.VIEWS.warnings();
  else if(v==='totalcheck') APP.VIEWS.totalcheck();
  else if(v==='rep-warranty') APP.VIEWS.repWarranty();
  else if(v==='rep-closing') APP.VIEWS.repClosing();
  else if(v==='recon') APP.VIEWS.recon();
  else if(v==='closing') APP.VIEWS.closing(p[1], (p[2]||'').replace(/^q/,''));

  else if(v==='today') APP.VIEWS.today();
  else if(v==='promises') APP.VIEWS.promises();
  else if(v==='expenses') APP.VIEWS.expenses();
  else if(v==='cashbox') APP.VIEWS.cashbox();
  else if(v==='missing-pay-dates') APP.VIEWS.missingPayDates();
  else if(v==='nodate-pays') APP.VIEWS.noDatePays();
  else if(v==='payments') APP.VIEWS.payments();
  else if(v==='audit') APP.VIEWS.audit();
  else if(v==='guide') APP.VIEWS.guide();
  else if(v==='phones') APP.VIEWS.phones();
  else if(v==='quote') APP.VIEWS.quote();
  else if(v==='safety') APP.VIEWS.safety();
  else if(v==='perms') APP.VIEWS.perms();
  else APP.VIEWS.home();
  var sc=document.querySelector('.scroll'); if(sc) sc.scrollTop=0;
}
APP.route = route;
window.addEventListener('hashchange', route);
})();
