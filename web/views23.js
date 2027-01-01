/* Al-Taysir — تعديل جماعي لجدول العقد (تأجيل الكل · مبلغ مجموعة أقساط · إعادة توزيع) */
(function(){
'use strict';
var APP=window.APP;

function unpaidOf(k){
  var ks=APP.contractState(k);
  return (ks.sch||[]).filter(function(it){ return it.status!=='paid' && APP.round2(it.amount-(it.paid||0))>0.005; });
}
function lockMsg(k){
  var y=APP.yearOfContract(k);
  if(APP.isYearLocked(y)) return 'سنة العقد '+y+' مقفولة — مينفعش تعديل أقساطها';
  return '';
}

APP.openBulk=function(kid){
  var k=APP.db.contracts.filter(function(x){ return x.id===kid; })[0]; if(!k) return;
  var lm=lockMsg(k); if(lm){ APP.toast(lm); return; }
  var un=unpaidOf(k);
  if(!un.length){ APP.toast('مفيش أقساط غير مدفوعة في العقد ده'); return; }
  var ks=APP.contractState(k);
  APP._bl={kid:kid, mode:'postpone', from:un[0].due, days:'25', unit:'days',
           rangeA:un[0].n, rangeB:un[un.length-1].n, amount:'', target:String(APP.round2(ks.balance))};
  var d=document.createElement('div'); d.id='overlay';
  d.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>تعديل الجدول</h1></div>'+
    '<div class="scroll">'+
    '<div class="card" style="padding:11px 13px"><div class="nm">'+APP.esc((APP.customerOf(k.customerId)||{}).name||'')+' · '+APP.esc(k.item||'عقد')+'</div>'+
    '<div class="meta">'+un.length+' قسط غير مدفوع · إجمالي العقد '+APP.money(ks.total)+' · المتبقي '+APP.money(ks.balance)+'</div></div>'+
    '<div class="lbl2">نوع التعديل</div><div class="methods" id="bl-modes">'+
      '<button class="m on" onclick="APP.blMode(\'postpone\',this)">تأجيل الكل</button>'+
      '<button class="m" onclick="APP.blMode(\'amount\',this)">مبلغ مجموعة</button>'+
      '<button class="m" onclick="APP.blMode(\'redist\',this)">إعادة توزيع</button></div>'+
    '<div id="bl-form"></div>'+
    '<div class="lbl2">اللي هيتغيّر</div><div id="bl-preview"></div>'+
    '<button class="btn" onclick="APP.blApply()">تنفيذ التعديل</button>'+
    '<button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button>'+
    '<div style="height:12px"></div></div></div>';
  document.body.appendChild(d);
  APP.blForm(); APP.blPreview();
};

APP.blMode=function(m,btn){
  APP._bl.mode=m;
  if(btn){ Array.prototype.forEach.call(btn.parentNode.children,function(b){ b.className='m'; }); btn.className='m on'; }
  APP.blForm(); APP.blPreview();
};
APP.blSet=function(k,v){
  if(k==='unit'){ APP._bl.unit=v; }
  else APP._bl[k]=v;
  APP.blPreview();
};

APP.blForm=function(){
  var b=APP._bl, el=document.getElementById('bl-form'); if(!el||!b) return;
  var k=APP.db.contracts.filter(function(x){ return x.id===b.kid; })[0];
  var un=unpaidOf(k), nums=un.map(function(it){ return it.n; });
  var first=nums[0], last=nums[nums.length-1];
  var h='';
  if(b.mode==='postpone'){
    h+='<div class="inp"><label>من تاريخ (كل قسط مستحق من التاريخ ده وطالع)</label>'+
       '<input type="date" value="'+b.from+'" onchange="APP.blSet(\'from\',this.value)"></div>'+
       '<div class="methods"><button class="m '+(b.unit==='days'?'on':'')+'" onclick="APP.blSet(\'unit\',\'days\')">أيام</button>'+
       '<button class="m '+(b.unit==='months'?'on':'')+'" onclick="APP.blSet(\'unit\',\'months\')">شهور</button></div>'+
       '<div class="inp"><label>'+(b.unit==='days'?'عدد الأيام':'عدد الشهور')+'</label>'+
       '<input type="number" inputmode="numeric" value="'+b.days+'" oninput="APP.blSet(\'days\',this.value)"></div>'+
       '<div style="font-size:10.5px;color:#8A6A1F;line-height:1.8;margin:6px 2px">التأجيل الجماعي بيغيّر تواريخ الاستحقاق بس — مبالغ الأقساط وإجمالي العقد مش بيتغيروا. القسط المدفوع مش بيتحرك.</div>';
  } else if(b.mode==='amount'){
    h+='<div class="pair"><div class="inp" style="flex:1"><label>من قسط</label><input type="number" inputmode="numeric" value="'+b.rangeA+'" oninput="APP.blSet(\'rangeA\',this.value)"></div>'+
       '<div class="inp" style="flex:1"><label>إلى قسط</label><input type="number" inputmode="numeric" value="'+b.rangeB+'" oninput="APP.blSet(\'rangeB\',this.value)"></div></div>'+
       '<div class="lbl2">المبلغ الجديد لكل قسط في المدى</div>'+
       '<div class="amount"><input type="number" inputmode="decimal" value="'+b.amount+'" placeholder="0" oninput="APP.blSet(\'amount\',this.value)"></div>'+
       '<div style="font-size:10.5px;color:#8A6A1F;line-height:1.8;margin:6px 2px">المبلغ بيتحفظ زي ما هو بالظبط (مفيش تقريب). إجمالي العقد = مجموع الأقساط، فلو المبلغ اتغير إجمالي العقد بيتغير معاه. الأقساط المدفوعة في المدى بتتخطى.</div>';
  } else {
    h+='<div class="lbl2">إجمالي المتبقي اللي عايز توزعه على الأقساط الباقية</div>'+
       '<div class="amount"><input type="number" inputmode="decimal" value="'+b.target+'" placeholder="0" oninput="APP.blSet(\'target\',this.value)"></div>'+
       '<div style="font-size:10.5px;color:#8A6A1F;line-height:1.8;margin:6px 2px">التوزيع بالتساوي مع تقريب لـ١٠ زي العقد الجديد، وأي فرق بيتحط على القسط الأخير ظاهر في الجدول. عدد الأقساط الباقية: '+un.length+' (من قسط '+first+' لـ'+last+').</div>';
  }
  el.innerHTML=h;
};

/* الحساب — بيرجّع الجدول قبل وبعد من غير ما يلمس البيانات */
APP.blCalc=function(){
  var b=APP._bl; if(!b) return null;
  var k=APP.db.contracts.filter(function(x){ return x.id===b.kid; })[0]; if(!k) return null;
  var ks=APP.contractState(k);
  var sch=(ks.sch||[]).map(function(it){ return {n:it.n, amount:APP.round2(it.amount), due:it.due, paid:APP.round2(it.paid||0), status:it.status}; });
  var after=sch.map(function(it){ return {n:it.n, amount:it.amount, due:it.due, paid:it.paid, status:it.status}; });
  var err='';
  if(b.mode==='postpone'){
    var n=+b.days||0;
    if(n<=0) err='اكتب عدد '+(b.unit==='days'?'أيام':'شهور')+' أكبر من صفر';
    if(!b.from) err='اختار التاريخ';
    if(!err){
      after.forEach(function(it){
        if(it.status==='paid') return;
        if(b.from && it.due < b.from) return;
        it.due = (b.unit==='months') ? APP.addMonths(it.due, n) : APP.addDays(it.due, n);
      });
    }
  } else if(b.mode==='amount'){
    var amt=APP.round2(+b.amount||0), a=+b.rangeA||0, z=+b.rangeB||0;
    if(a>z){ var t=a; a=z; z=t; }
    if(amt<=0) err='اكتب مبلغ أكبر من صفر';
    if(!err){
      var hit=0;
      after.forEach(function(it){
        if(it.n<a || it.n>z) return;
        if(it.status==='paid') return;
        if(it.paid>0.005 && amt<it.paid-0.005){ err='قسط '+it.n+' مدفوع منه '+APP.money(it.paid)+' — المبلغ الجديد أقل من المدفوع'; return; }
        it.amount=amt; hit++;
      });
      if(!err && !hit) err='مفيش أقساط غير مدفوعة في المدى ده';
    }
  } else {
    var T=APP.round2(+b.target||0);
    var list=after.filter(function(it){ return it.status!=='paid'; });
    if(T<=0) err='اكتب إجمالي أكبر من صفر';
    else if(!list.length) err='مفيش أقساط غير مدفوعة';
    else {
      var n2=list.length, base=Math.floor((T/n2)/10)*10;
      if(base<10) base=Math.floor(T/n2);
      var sumPaid=list.reduce(function(x,it){ return x+it.paid; },0);
      if(base<=0) err='الإجمالي صغير أوي على '+n2+' قسط';
      if(!err){
        list.forEach(function(it,i){ it.amount = (i===n2-1) ? APP.round2(T-base*(n2-1)) : base; });
        list.forEach(function(it){ if(it.amount < it.paid-0.005) err='قسط '+it.n+' مدفوع منه '+APP.money(it.paid)+' — التوزيع الجديد أقل من المدفوع'; });
        if(!err && list[n2-1].amount<=0) err='الفرق على القسط الأخير طلع صفر — زوّد الإجمالي شوية';
      }
    }
  }
  var totalBefore=APP.round2(sch.reduce(function(x,it){ return x+it.amount; },0));
  var totalAfter=APP.round2(after.reduce(function(x,it){ return x+it.amount; },0));
  var rows=after.filter(function(it,i){ return it.amount!==sch[i].amount || it.due!==sch[i].due; })
    .map(function(it){
      var i=sch.map(function(s){ return s.n; }).indexOf(it.n);
      return {n:it.n, beforeAmt:sch[i].amount, afterAmt:it.amount, beforeDue:sch[i].due, afterDue:it.due, paid:it.paid, status:it.status};
    });
  return {err:err, rows:rows, totalBefore:totalBefore, totalAfter:totalAfter, delta:APP.round2(totalAfter-totalBefore), sch:after};
};

APP.blPreview=function(){
  var el=document.getElementById('bl-preview'); if(!el) return;
  var r=APP.blCalc(); if(!r){ el.innerHTML=''; return; }
  if(r.err){ el.innerHTML='<div class="card" style="padding:11px 13px;background:#FDECEA;border-color:#F7D7D2"><div style="font-size:12px;color:#B3261E;font-weight:600">'+APP.esc(r.err)+'</div></div>'; return; }
  if(!r.rows.length){ el.innerHTML='<div class="card"><div class="empty">مفيش تغيير — عدّل القيم الأول</div></div>'; return; }
  var h='<div class="card" style="padding:6px 0"><table><thead><tr><th>#</th><th>المبلغ</th><th>التاريخ</th></tr></thead><tbody>';
  r.rows.forEach(function(x){
    var a = (x.beforeAmt!==x.afterAmt) ? (APP.money(x.beforeAmt)+' → <b>'+APP.money(x.afterAmt)+'</b>') : APP.money(x.beforeAmt);
    var d = (x.beforeDue!==x.afterDue) ? (APP.fmtDate(x.beforeDue)+' → <b>'+APP.fmtDate(x.afterDue)+'</b>') : APP.fmtDate(x.beforeDue);
    h+='<tr><td>'+x.n+'</td><td class="num" style="font-size:11px">'+a+'</td><td style="font-size:11px">'+d+'</td></tr>';
  });
  h+='</tbody></table></div>';
  h+='<div class="card" style="padding:11px 13px">'+
     '<div class="tt"><span>إجمالي العقد قبل</span><b>'+APP.money(r.totalBefore)+'</b></div>'+
     '<div class="tt"><span>إجمالي العقد بعد</span><b>'+APP.money(r.totalAfter)+'</b></div>'+
     (Math.abs(r.delta)>0.005
       ? '<div style="color:#8A5A00;font-weight:700;background:#FFF7E6;border-radius:8px;padding:7px 9px;margin-top:6px">الإجمالي '+(r.delta>0?'زاد ':'قل ')+APP.money(Math.abs(r.delta))+' جنيه بسبب التعديل الجماعي</div>'
       : '<div style="color:#1B6B3A;font-weight:700;margin-top:6px">إجمالي العقد زي ما هو</div>')+
     '</div>';
  el.innerHTML=h;
};

APP.blApply=function(ack){
  var b=APP._bl, r=APP.blCalc(); if(!b||!r) return;
  if(r.err){ APP.toast(r.err); return; }
  if(!r.rows.length){ APP.toast('مفيش تغيير'); return; }
  var k=APP.db.contracts.filter(function(x){ return x.id===b.kid; })[0]; if(!k) return;
  var lm=lockMsg(k); if(lm){ APP.toast(lm); return; }
  var msg='تنفيذ التعديل؟\n'+r.rows.length+' قسط هيتغير'+(Math.abs(r.delta)>0.005?('\nإجمالي العقد: '+APP.money(r.totalBefore)+' ← '+APP.money(r.totalAfter)):'');
  if(!ack){ APP.askBox('تعديل جماعي للجدول', msg, function(){ APP.blApply(true); }, 'نفّذ التعديل'); return; }
  var m=APP.freezeSchedule(k);
  if(!m){ APP.toast('الجدول مثبت من ملف استيراد — مش هينفع تعديل جماعي عليه'); return; }
  var before=APP.round2(APP.contractState(k).total);
  if(b.mode==='postpone'){
    if(!k.postpones) k.postpones=[];
    var n=+b.days||0, cnt=0;
    r.rows.forEach(function(x){
      k.postpones.push({n:x.n, from:x.beforeDue, to:x.afterDue, bulk:true, at:new Date().toISOString()});
      cnt++;
    });
    APP.audit('تأجيل جماعي لأقساط', (APP.customerOf(k.customerId)||{}).name+' — '+(k.item||'عقد')+' · '+cnt+' قسط · '+
      (b.unit==='months'?('+'+n+' شهر'):('+'+n+' يوم'))+' من '+APP.fmtDate(b.from));
  } else {
    r.rows.forEach(function(x){ if(x.beforeAmt!==x.afterAmt) k.instAmts[x.n]=x.afterAmt; });
    k.total=APP.schTotal(APP.schedule(k));
    var after=APP.contractState(k).total, diff=APP.round2(after-before);
    APP.audit('تعديل جماعي لمبالغ الأقساط', (APP.customerOf(k.customerId)||{}).name+' — '+(k.item||'عقد')+' · '+
      r.rows.length+' قسط · إجمالي العقد من '+APP.money(before)+' إلى '+APP.money(after)+
      ' ('+(Math.abs(diff)<0.005?'زي ما هو':(diff>0?('زاد '+APP.money(diff)):('قل '+APP.money(-diff))))+')');
  }
  APP.save(); APP.closeOverlay();
  APP.toast(b.mode==='postpone'?('اتأجل '+r.rows.length+' قسط'):('اتعدّل '+r.rows.length+' قسط'));
  APP.route();
};
})();
