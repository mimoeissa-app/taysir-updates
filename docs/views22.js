/* Al-Taysir — المصروفات (إيجار · كهربا · رواتب · بضاعة · تانية) */
(function(){
'use strict';
var APP=window.APP;

APP.EXP_CATS=['إيجار','كهربا','رواتب','بضاعة','أخرى'];

APP.ensureExpenses=function(){ if(!APP.db.expenses) APP.db.expenses=[]; };
APP.expenseCats=function(){
  var extra=((APP.db.settings||{}).expenseCatsExtra||[]).slice();
  var out=APP.EXP_CATS.slice();
  extra.forEach(function(x){ if(x && out.indexOf(x)<0) out.push(x); });
  return out;
};
APP.expenseYears=function(){
  APP.ensureExpenses();
  var m={};
  (APP.db.expenses||[]).forEach(function(e){ var y=String(e.date||'').slice(0,4); if(y) m[y]=1; });
  m[APP.yearOf(APP.today())]=1;
  return Object.keys(m).sort().reverse();
};
APP.expensesOfYear=function(y){
  APP.ensureExpenses();
  return (APP.db.expenses||[]).filter(function(e){ return !y || String(e.date||'').slice(0,4)===String(y); })
    .slice().sort(function(a,b){ var x=String(a.date||''), z=String(b.date||''); return x===z?0:(x<z?1:-1); });
};
APP.expenseTotal=function(y){
  var t=0;
  APP.expensesOfYear(y).forEach(function(e){ t=APP.round2(t+(+e.amount||0)); });
  return t;
};
APP.expenseByCat=function(y){
  var m={}, names=APP.expenseCats();
  APP.expensesOfYear(y).forEach(function(e){
    var c=e.cat||'أخرى'; if(names.indexOf(c)<0) names.push(c);
    m[c]=APP.round2((m[c]||0)+(+e.amount||0));
  });
  return names.map(function(c){ return {cat:c, total:APP.round2(m[c]||0)}; })
    .filter(function(r){ return r.total>0; }).sort(function(a,b){ return b.total-a.total; });
};
APP.expenseByMonth=function(y){
  var m={}, i;
  for(i=1;i<=12;i++) m[i]=0;
  APP.expensesOfYear(y).forEach(function(e){ var mo=+String(e.date||'').slice(5,7); if(mo>=1&&mo<=12) m[mo]=APP.round2(m[mo]+(+e.amount||0)); });
  return m;
};

/* ---------- إضافة / تعديل ---------- */
APP.openExpense=function(id){
  var e=id ? (APP.db.expenses||[]).filter(function(x){ return x.id===id; })[0] : null;
  if(id && !e) return;
  APP._ex={id:e?e.id:null, date:(e&&e.date)||APP.today(), cat:(e&&e.cat)||APP.EXP_CATS[0],
           amount:e?e.amount:0, note:(e&&e.note)||'', method:(e&&e.method)||'كاش'};
  var cats=APP.expenseCats();
  var d=document.createElement('div'); d.id='overlay';
  d.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>'+(e?'تعديل مصروف':'مصروف جديد')+'</h1></div><div class="scroll">'+
   '<div class="lbl2">التصنيف</div><div class="methods" id="ex-cats">'+
     cats.map(function(c,i){ return '<button class="m '+(c===APP._ex.cat?'on':'')+'" onclick="APP.exCat(\''+APP.esc(c)+'\',this)">'+APP.esc(c)+'</button>'; }).join('')+
   '</div>'+
   '<div class="lbl2">المبلغ</div><div class="amount"><input id="ex-amount" type="number" inputmode="decimal" placeholder="0" value="'+(e?e.amount:'')+'" oninput="APP._ex.amount=this.value"></div>'+
   '<div class="inp"><label>التاريخ</label><input type="date" value="'+APP._ex.date+'" onchange="APP._ex.date=this.value"></div>'+
   '<div class="lbl2">طريقة الدفع</div><div class="methods">'+
     ['كاش','فيزا','تحويل بنكي'].map(function(m){ return '<button class="m '+(m===APP._ex.method?'on':'')+'" onclick="APP.exMethod(\''+m+'\',this)">'+m+'</button>'; }).join('')+
   '</div>'+
   '<div class="inp"><label>البيان</label><input class="name" placeholder="مثال: إيجار شهر ديسمبر" value="'+APP.esc(APP._ex.note)+'" oninput="APP._ex.note=this.value"></div>'+
   '<button class="btn" onclick="APP.saveExpense()">'+(e?'حفظ التعديل':'حفظ المصروف')+'</button>'+
   '<button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button>'+
   (e?'<button class="btn ghost" style="color:#B3261E;border-color:#E8C4C0" onclick="APP.askDeleteExpense(\''+e.id+'\')">حذف المصروف</button>':'')+
   '<div style="height:12px"></div></div></div>';
  document.body.appendChild(d);
};
APP.exCat=function(c,btn){
  APP._ex.cat=c;
  Array.prototype.forEach.call(btn.parentNode.children,function(b){ b.className='m'; });
  btn.className='m on';
};
APP.exMethod=function(m,btn){
  APP._ex.method=m;
  Array.prototype.forEach.call(btn.parentNode.children,function(b){ b.className='m'; });
  btn.className='m on';
};
APP.saveExpense=function(){
  var e=APP._ex||{}, amt=APP.round2(+e.amount||0);
  if(amt<=0){ APP.toast('أدخل المبلغ'); return; }
  if(!APP.dateOK(e.date)){ APP.toast('التاريخ مطلوب — اختار تاريخ المصروف'); return; }
  if(e.date>APP.today()){ APP.toast('تاريخ المصروف بعد النهاردة — صحّحه'); return; }
  var y=APP.yearOf(e.date);
  if(APP.isYearLocked(y)){ APP.toast('سنة '+y+' مقفولة — افتحها الأول من الإعدادات'); return; }
  APP.ensureExpenses();
  if(e.id){
    var old=(APP.db.expenses||[]).filter(function(x){ return x.id===e.id; })[0];
    if(!old) return;
    if(APP.isYearLocked(APP.yearOf(old.date))){ APP.toast('سنة '+APP.yearOf(old.date)+' مقفولة — مينفعش تعدل مصروفها'); return; }
    var before=APP.money(old.amount)+' · '+old.cat+' · '+APP.fmtDate(old.date);
    old.date=e.date; old.cat=e.cat; old.amount=amt; old.note=e.note||''; old.method=e.method||'كاش';
    if(APP.audit) APP.audit('تعديل مصروف', before+' ← '+APP.money(amt)+' · '+e.cat+' · '+APP.fmtDate(e.date));
  } else {
    APP.db.expenses.push({id:APP.uid('x'), date:e.date, cat:e.cat||'أخرى', amount:amt,
      note:e.note||'', method:e.method||'كاش', createdAt:new Date().toISOString()});
    if(APP.audit) APP.audit('مصروف جديد', (e.cat||'أخرى')+' — '+APP.money(amt)+' في '+APP.fmtDate(e.date)+(e.note?(' · '+e.note):''));
  }
  APP.save(); APP.closeOverlay(); APP.toast('اتحفظ المصروف'); APP.route();
};
APP.askDeleteExpense=function(id){
  var e=(APP.db.expenses||[]).filter(function(x){ return x.id===id; })[0]; if(!e) return;
  if(APP.isYearLocked(APP.yearOf(e.date))){ APP.toast('سنة '+APP.yearOf(e.date)+' مقفولة — مينفعش تحذف مصروفها'); return; }
  var reason=prompt('سبب حذف المصروف ('+APP.money(e.amount)+' · '+e.cat+'):','');
  if(reason===null) return;
  if(!String(reason).trim()){ APP.toast('لازم تكتب سبب الحذف'); return; }
  APP.db.expenses=APP.db.expenses.filter(function(x){ return x.id!==id; });
  if(APP.audit) APP.audit('حذف مصروف', (e.cat||'')+' — '+APP.money(e.amount)+' · '+APP.fmtDate(e.date)+' · السبب: '+String(reason).trim());
  APP.save(); APP.closeOverlay(); APP.toast('اتحذف المصروف'); APP.route();
};

/* ---------- الشاشة ---------- */
APP.expYear=function(y){ APP._expY=String(y); APP.VIEWS.expenses(); };
APP.expYearSel=function(){
  APP.ensureExpenses();
  var years=APP.expenseYears();
  var y=APP._expY || years[0] || APP.yearOf(APP.today());
  return y;
};
APP.expListHtml=function(){
  var y=APP.expYearSel();
  var list=APP.lsFilter('exp', APP.expensesOfYear(y), function(e,q){
    return APP.nameMatch((e.cat||'')+' '+(e.note||''), '', q);
  });
  var q=APP.lsGet('exp').trim();
  var head=APP.lsNote('exp', list.length, 'حركة');
  if(!list.length) return head+'<div class="card"><div class="empty">'+(q?'مفيش مصروفات مطابقة للبحث':'مفيش مصروفات مسجلة في '+y)+'</div></div>';
  return head+'<div class="card">'+list.map(function(e){
    return '<button class="row" onclick="APP.openExpense(\''+e.id+'\')"><div class="av">'+APP.PERSON+'</div>'+
      '<div><div class="nm">'+APP.esc(e.cat||'أخرى')+(e.note?(' — '+APP.esc(e.note)):'')+'</div>'+
      '<div class="meta">'+APP.fmtDate(e.date)+' · '+(e.method||'كاش')+'</div></div>'+
      '<div class="end"><div class="amt">'+APP.money(e.amount)+'</div></div></button>';
  }).join('')+'</div>';
};
APP.lsHtml('exp', APP.expListHtml);
/* ===== ٣ خانات مصروفات فاضية (اسم + مبلغ) — تتكتب وقت الحاجة =====
   غير التصنيفات الثابتة: تكتب اسم المصروف والمبلغ وتدوس «تسجيل»، بيتسجل بتاريخ النهاردة
   كتصنيف مستقل باسمه، وبيظهر بعد كده مع باقي التصنيفات في الجدول والفلتر والتصدير. */
APP.EXP_SLOT_N=3;
APP.expSlotRow=function(i){
  return '<div style="display:flex;gap:6px;margin-top:8px;align-items:center">'+
    '<input id="qx-name-'+i+'" placeholder="اسم المصروف" style="flex:1.2;min-width:0;border:1px solid #E7ECE8;border-radius:10px;padding:9px 11px;font-family:inherit;font-size:12.5px">'+
    '<input id="qx-amt-'+i+'" type="number" inputmode="decimal" placeholder="المبلغ" style="flex:.8;min-width:0;border:1px solid #E7ECE8;border-radius:10px;padding:9px 11px;font-family:inherit;font-size:12.5px">'+
    '<button class="m" style="flex:none" onclick="APP.saveQuickExpense('+i+')">تسجيل</button></div>';
};
APP.expSlotsBlock=function(){
  var rows='', i;
  for(i=0;i<APP.EXP_SLOT_N;i++) rows+=APP.expSlotRow(i);
  return '<div class="sectionhead"><h2>خانات مصروفات إضافية</h2></div>'+
    '<div class="card" style="padding:12px 13px">'+
    '<div class="meta" style="line-height:1.75">اكتب اسم المصروف والمبلغ وقت ما تحتاجه — مش لازم يكون من التصنيفات الجاهزة. بيتسجل بتاريخ النهاردة (طريقة الدفع كاش) وتقدر تعدّله أو تحذفه من «الحركات».</div>'+
    rows+'</div>';
};
APP.saveQuickExpense=function(i){
  var n=document.getElementById('qx-name-'+i), a=document.getElementById('qx-amt-'+i);
  var name=(n && n.value || '').trim();
  var amt=APP.round2(+(a && a.value)||0);
  if(!name){ APP.toast('اكتب اسم المصروف'); return; }
  if(!(amt>0)){ APP.toast('اكتب مبلغ صحيح'); return; }
  var date=APP.today(), y=APP.yearOf(date);
  if(APP.isYearLocked(y)){ APP.toast('سنة '+y+' مقفولة — افتحها الأول من الإعدادات'); return; }
  APP.ensureExpenses();
  APP.db.expenses.push({id:APP.uid('x'), date:date, cat:name, amount:amt,
    note:'', method:'كاش', createdAt:new Date().toISOString()});
  if(APP.audit) APP.audit('مصروف جديد', name+' — '+APP.money(amt)+' في '+APP.fmtDate(date)+' (خانة سريعة)');
  APP.save(); APP.toast('اتسجل: '+name+' — '+APP.money(amt)); APP.VIEWS.expenses();
};
APP.VIEWS.expenses=function(){
  APP.ensureExpenses();
  var years=APP.expenseYears();
  var y=APP._expY || years[0] || APP.yearOf(APP.today());
  y=String(y); if(years.indexOf(y)<0) years.unshift(y);
  var list=APP.expensesOfYear(y), total=APP.expenseTotal(y), byCat=APP.expenseByCat(y), byMonth=APP.expenseByMonth(y);
  var locked=APP.isYearLocked(y);
  var h=APP.header({back:'APP.go(\'#/reports\')', title:'المصروفات', sub:'سنة '+y+(locked?' · مقفولة':'')});
  h+='<div class="scroll">';
  h+='<div class="methods">'+years.map(function(yy){
      return '<button class="m '+(+yy===+y?'on':'')+'" onclick="APP.expYear('+yy+')">'+yy+'</button>'; }).join('')+'</div>';
  h+='<div class="grid">'+
     '<div class="kpi red"><div class="lbl">إجمالي مصروفات '+y+'</div><div class="val">'+APP.money(total)+'</div><div class="note">'+list.length+' حركة</div></div>'+
     '<div class="kpi"><div class="lbl">أكبر تصنيف</div><div class="val">'+(byCat.length?APP.money(byCat[0].total):'0')+'</div><div class="note">'+(byCat.length?byCat[0].cat:'—')+'</div></div>'+
     '</div>';
  if(byCat.length){
    h+='<div class="sectionhead"><h2>بالتصنيف</h2></div><div class="card"><table><thead><tr><th>التصنيف</th><th>المبلغ</th><th>النسبة</th></tr></thead><tbody>'+
      byCat.map(function(r){ return '<tr><td>'+APP.esc(r.cat)+'</td><td class="num">'+APP.money(r.total)+'</td><td class="num">'+(total?Math.round(r.total/total*100):0)+'%</td></tr>'; }).join('')+
      '<tr><td><b>الإجمالي</b></td><td class="num"><b>'+APP.money(total)+'</b></td><td class="num">100%</td></tr>'+
      '</tbody></table></div>';
    h+='<div class="sectionhead"><h2>بالشهر</h2></div><div class="card"><table><thead><tr><th>الشهر</th><th>المبلغ</th></tr></thead><tbody>'+
      Object.keys(byMonth).filter(function(m){ return byMonth[m]>0; }).map(function(m){ return '<tr><td>'+APP.monthName(y+'-'+(m<10?'0':'')+m)+'</td><td class="num">'+APP.money(byMonth[m])+'</td></tr>'; }).join('')+
      '</tbody></table></div>';
  }
  h+='<div class="sectionhead"><h2>الحركات</h2></div>';
  h+=APP.lsBox('exp','ابحث في المصروفات — التصنيف أو الملاحظة');
  h+='<div id="exp-list">'+APP.expListHtml()+'</div>';
  if(!locked) h+=APP.expSlotsBlock();
  if(locked) h+='<div class="card" style="padding:11px 13px;background:#FFF7E6;border-color:#F3E2BE"><div style="font-size:11.5px;color:#8A5A11;line-height:1.8">سنة '+y+' مقفولة — المصروفات للقراءة بس. افتح السنة من الإعدادات ← «السنوات المقفولة» لو لازم تعدّل.</div></div>';
  else h+='<button class="btn" onclick="APP.openExpense(null)">تسجيل مصروف</button>';
  h+='<div style="display:flex;gap:8px"><button class="m" style="flex:1" onclick="APP.printScreenDoc()">طباعة</button>'+
     '<button class="m" style="flex:1" onclick="APP.imgScreenDoc()">إرسال كصورة</button></div>';
  h+='<div style="font-size:10.5px;color:#8A968D;margin:10px 3px;line-height:1.8">المصروفات بند منفصل: بتتخصم في «صافي بعد المصروفات» وملخص السنة والتقفيل — وتوزيع أرباح المساهمين بيفضل على الربح المحقّق زي ما هو. مسحوبات المساهمين بند تاني مستقل.</div>';
  h+='<div style="height:14px"></div></div>';
  APP.render(h,null);
};
})();
