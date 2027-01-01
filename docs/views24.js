/* Al-Taysir — تسديد مبكر: سداد كامل الآن · تقصير الجدول · خصم اختياري */
(function(){
'use strict';
var APP=window.APP;

function lockMsg(k){
  var y=APP.yearOfContract(k);
  if(APP.isYearLocked(y)) return 'سنة العقد '+y+' مقفولة — مينفعش تعديل أقساطها';
  return '';
}
function rem(it){ return APP.round2((it.amount||0)-(it.paid||0)); }
function sum(a,f){ var t=0; a.forEach(function(x){ t+=f?f(x):x; }); return APP.round2(t); }
function clone(it){ return {n:it.n, due:it.due, amount:APP.round2(it.amount), paid:APP.round2(it.paid||0), status:it.status}; }
function isPaid(it){ return it.status==='paid' || rem(it)<=0.005; }

APP.esInfo=function(k){
  var ks=APP.contractState(k);
  var sch=(ks.sch||[]).map(clone);
  var unpaid=sch.filter(function(it){ return !isPaid(it); });
  var last=sch.length? sch[sch.length-1] : null;
  return {ks:ks, sch:sch, unpaid:unpaid, paidCount:sch.length-unpaid.length,
          balance:APP.round2(ks.balance), lastDue:last?last.due:'',
          unpaidSum:sum(unpaid, rem), total:APP.round2(ks.total)};
};

APP.openEarlySettle=function(kid){
  var k=APP.db.contracts.filter(function(x){ return x.id===kid; })[0]; if(!k) return;
  var lm=lockMsg(k); if(lm){ APP.toast(lm); return; }
  var info=APP.esInfo(k);
  if(!info.unpaid.length){ APP.toast('مفيش متبقي على العقد ده'); return; }
  APP._es={kid:kid, mode:'full', months:'', discType:'amount', disc:''};
  var c=APP.customerOf(k.customerId);
  var d=document.createElement('div'); d.id='overlay';
  d.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>تسديد مبكر</h1></div>'+
    '<div class="scroll">'+
    '<div class="card" style="padding:11px 13px"><div class="nm">'+APP.esc((c||{}).name||'')+' · '+APP.esc(k.item||'عقد')+'</div>'+
      '<div class="tt"><span>المتبقي على العقد</span><b>'+APP.money(info.balance)+'</b></div>'+
      '<div class="tt"><span>أقساط باقية</span><b>'+info.unpaid.length+' قسط</b></div>'+
      '<div class="tt"><span>آخر قسط حالي</span><b>'+APP.fmtDate(info.lastDue)+'</b></div></div>'+
    '<div class="lbl2">نوع التسديد</div><div class="methods" id="es-modes">'+
      '<button class="m on" onclick="APP.esMode(\'full\',this)">سداد كامل الآن</button>'+
      '<button class="m" onclick="APP.esMode(\'short\',this)">تقصير الجدول</button></div>'+
    '<div id="es-form"></div>'+
    '<div class="lbl2">اللي هيتغيّر</div><div id="es-preview"></div>'+
    '<button class="btn" onclick="APP.esApply()">تنفيذ التسديد</button>'+
    '<button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button>'+
    '<div style="height:12px"></div></div></div>';
  document.body.appendChild(d);
  APP.esForm(); APP.esPreview();
};

APP.esMode=function(m,btn){
  APP._es.mode=m;
  if(btn){ Array.prototype.forEach.call(btn.parentNode.children,function(b){ b.className='m'; }); btn.className='m on'; }
  APP.esForm(); APP.esPreview();
};
APP.esSet=function(k,v){
  APP._es[k]=v;
  if(k==='discType') APP.esForm();
  APP.esPreview();
};

APP.esForm=function(){
  var e=APP._es, el=document.getElementById('es-form'); if(!e||!el) return;
  var k=APP.db.contracts.filter(function(x){ return x.id===e.kid; })[0]; if(!k) return;
  var info=APP.esInfo(k);
  var h='';
  if(e.mode==='short'){
    h+='<div class="inp"><label>عدد شهور الجدول الجديد (أقل من '+info.unpaid.length+')</label>'+
       '<input type="number" inputmode="numeric" value="'+e.months+'" placeholder="مثلاً ٦" oninput="APP.esSet(\'months\',this.value)"></div>'+
       '<div style="font-size:10.5px;color:#8A6A1F;line-height:1.8;margin:6px 2px">المتبقي بيتوزع على الشهور الجديدة بالتساوي مع تقريب لـ١٠ زي العقد الجديد، والفرق على القسط الأخير. تواريخ الأقساط بتتقرّب لفوق من تاريخ العقد. الأقساط المدفوعة مش بتتلمس.</div>';
  } else {
    h+='<div style="font-size:10.5px;color:#8A6A1F;line-height:1.8;margin:6px 2px">دفعة واحدة بقيمة المتبقي، والعقد بيتقفل «مسدد» وكل الأقساط الباقية بتتقفل. الأقساط المدفوعة مش بتتلمس.</div>';
  }
  h+='<div class="lbl2">خصم (اختياري — مايتطبقش لوحده)</div>'+
     '<div class="methods" id="es-disc">'+
       '<button class="m '+(e.discType==='amount'?'on':'')+'" onclick="APP.esSet(\'discType\',\'amount\')">مبلغ</button>'+
       '<button class="m '+(e.discType==='pct'?'on':'')+'" onclick="APP.esSet(\'discType\',\'pct\')">نسبة ٪</button></div>'+
     '<div class="amount"><input type="number" inputmode="decimal" value="'+e.disc+'" placeholder="0" oninput="APP.esSet(\'disc\',this.value)"></div>';
  el.innerHTML=h;
};

APP.esCalc=function(){
  var e=APP._es; if(!e) return null;
  var k=APP.db.contracts.filter(function(x){ return x.id===e.kid; })[0]; if(!k) return null;
  var info=APP.esInfo(k);
  var before=info.sch.map(clone);
  var after=before.map(clone);
  var err='', disc=0, pay=0;
  var dv=+e.disc||0;
  if(dv<0) err='الخصم مش بالسالب';
  if(!err){
    if(e.discType==='pct'){
      if(dv>100) err='النسبة أكبر من ١٠٠٪';
      disc=APP.round2(info.balance*dv/100);
    } else {
      disc=APP.round2(dv);
    }
  }
  if(!err && disc>info.balance+0.005) err='الخصم أكبر من المتبقي';
  pay=APP.round2(info.balance-disc);
  var totalBefore=sum(before,function(it){ return it.amount; });
  var totalAfter=totalBefore, rows=[], dropped=[];
  if(e.mode==='full'){
    if(!err && pay<=0) err='المبلغ بعد الخصم صفر — قلّل الخصم';
    if(!err && disc>0){
      var un=after.filter(function(it){ return !isPaid(it); });
      var unTot=sum(un, rem);
      var acc=0;
      un.forEach(function(it,i){
        var share=(i===un.length-1) ? APP.round2(disc-acc) : APP.round2(disc*rem(it)/unTot);
        acc=APP.round2(acc+share);
        it.amount=APP.round2(it.amount-share);
        if(it.amount < it.paid-0.005) err='الخصم أكبر من قسط '+it.n+' ('+APP.money(it.amount)+')';
      });
    }
    if(!err){
      totalAfter=sum(after,function(it){ return it.amount; });
      rows=after.filter(function(it,i){ return Math.abs(it.amount-before[i].amount)>0.005; })
        .map(function(it){ var b=before.filter(function(x){ return x.n===it.n; })[0];
          return {n:it.n, beforeAmt:b.amount, afterAmt:it.amount, beforeDue:b.due, afterDue:it.due, paid:it.paid}; });
    }
  } else {
    var m=+e.months||0;
    if(!m) err='اكتب عدد شهور الجدول الجديد';
    else if(m>=info.unpaid.length) err='عدد الشهور لازم يكون أقل من '+info.unpaid.length+' عشان يبقى تقصير';
    if(!err){
      var T=pay;
      if(T<=0) err='المبلغ بعد الخصم صفر — قلّل الخصم';
      var base=Math.floor((T/m)/10)*10;
      if(base<10) base=Math.floor(T/m);
      if(base<=0) err='المبلغ صغير أوي على '+m+' قسط';
      if(!err){
        var keep=after.filter(function(it){ return isPaid(it); });
        var startN=keep.length;
        var list=[];
        for(var j=1;j<=m;j++){
          var amt=(j===m)?APP.round2(T-base*(m-1)):base;
          var due=APP.addMonths(k.date, startN+j);
          if(k.shiftDays) due=APP.addDays(due, +k.shiftDays||0);
          list.push({n:startN+j, due:due, amount:amt, paid:0, status:'next'});
        }
        if(list[list.length-1].amount<=0) err='الفرق على القسط الأخير طلع صفر — زوّد المبلغ شوية';
        if(!err){
          after=keep.concat(list);
          totalAfter=sum(after,function(it){ return it.amount; });
          rows=list.map(function(it){
            var b=before.filter(function(x){ return x.n===it.n; })[0];
            return {n:it.n, beforeAmt:b?b.amount:0, afterAmt:it.amount, beforeDue:b?b.due:'', afterDue:it.due, paid:0};
          });
          dropped=before.filter(function(it){ return it.n>after.length; }).map(function(it){ return it.n; });
        }
      }
    }
  }
  var rowsBefore=0, rowsAfter=0;
  if(!err){
    rowsBefore=sum(after.map(function(it){ return {amount:it.amount-(it.paid||0)}; }),function(it){ return it.amount; });
    rowsAfter=rowsBefore;
  }
  return {err:err, rows:rows, dropped:dropped, disc:disc, pay:pay, balance:info.balance,
          totalBefore:totalBefore, totalAfter:totalAfter, delta:APP.round2(totalAfter-totalBefore),
          before:before, after:after, unpaidCount:info.unpaid.length, months:(+e.months||0),
          rowsSum:rowsBefore};
};

APP.esPreview=function(){
  var el=document.getElementById('es-preview'); if(!el) return;
  var r=APP.esCalc(); if(!r){ el.innerHTML=''; return; }
  if(r.err){ el.innerHTML='<div class="card" style="padding:11px 13px;background:#FDECEA;border-color:#F7D7D2"><div style="font-size:12px;color:#B3261E;font-weight:600">'+APP.esc(r.err)+'</div></div>'; return; }
  var h='';
  if(r.disc>0.005){
    h+='<div class="card" style="padding:11px 13px"><div class="tt"><span>المتبقي</span><b>'+APP.money(r.balance)+'</b></div>'+
       '<div class="tt"><span>الخصم</span><b style="color:#B3261E">− '+APP.money(r.disc)+'</b></div>'+
       '<div class="tt"><span>المطلوب دفعه</span><b>'+APP.money(r.pay)+'</b></div></div>';
  }
  if(r.rows.length){
    h+='<div class="card" style="padding:6px 0"><table><thead><tr><th>#</th><th>المبلغ</th><th>التاريخ</th></tr></thead><tbody>';
    r.rows.forEach(function(x){
      var a=(Math.abs(x.afterAmt-x.beforeAmt)>0.005) ? (APP.money(x.beforeAmt)+' → <b>'+APP.money(x.afterAmt)+'</b>') : APP.money(x.afterAmt);
      var d=(x.beforeDue && x.beforeDue!==x.afterDue) ? (APP.fmtDate(x.beforeDue)+' → <b>'+APP.fmtDate(x.afterDue)+'</b>') : APP.fmtDate(x.afterDue);
      h+='<tr><td>'+x.n+'</td><td class="num" style="font-size:11px">'+a+'</td><td style="font-size:11px">'+d+'</td></tr>';
    });
    h+='</tbody></table></div>';
  } else {
    h+='<div class="card"><div class="empty">مفيش أقساط هتتغير — التسديد هيقفل العقد بس</div></div>';
  }
  if(r.dropped.length){
    h+='<div class="card" style="padding:11px 13px"><div class="meta">أقساط هتتشال من الجدول: '+r.dropped[0]+' ← '+r.dropped[r.dropped.length-1]+' ('+r.dropped.length+' قسط)</div></div>';
  }
  h+='<div class="card" style="padding:11px 13px">'+
     '<div class="tt"><span>إجمالي العقد قبل</span><b>'+APP.money(r.totalBefore)+'</b></div>'+
     '<div class="tt"><span>إجمالي العقد بعد</span><b>'+APP.money(r.totalAfter)+'</b></div>'+
     (Math.abs(r.delta)>0.005
       ? '<div style="color:#8A5A00;font-weight:700;background:#FFF7E6;border-radius:8px;padding:7px 9px;margin-top:6px">الإجمالي '+(r.delta>0?'زاد ':'قل ')+APP.money(Math.abs(r.delta))+' جنيه بسبب التسديد المبكر</div>'
       : '<div style="color:#1B6B3A;font-weight:700;margin-top:6px">إجمالي العقد زي ما هو</div>')+
     '</div>';
  el.innerHTML=h;
};

APP.esApply=function(ack){
  var e=APP._es, r=APP.esCalc(); if(!e||!r) return;
  if(r.err){ APP.toast(r.err); return; }
  var k=APP.db.contracts.filter(function(x){ return x.id===e.kid; })[0]; if(!k) return;
  var lm=lockMsg(k); if(lm){ APP.toast(lm); return; }
  var c=APP.customerOf(k.customerId), nm=(c||{}).name||'';
  var msg=(e.mode==='full'
      ? ('تسديد كامل الآن؟\nهتدفع '+APP.money(r.pay)+' ج.م'+(r.disc>0.005?(' بعد خصم '+APP.money(r.disc)):'')+'\nوالعقد بيتقفل «مسدد».')
      : ('تقصير الجدول لـ'+r.months+' شهر؟\nالمتبقي '+APP.money(r.pay)+' ج.م'+(r.disc>0.005?(' بعد خصم '+APP.money(r.disc)):'')+'\nإجمالي العقد: '+APP.money(r.totalBefore)+' ← '+APP.money(r.totalAfter)));
  if(!ack){ APP.askBox(e.mode==='full'?'تسديد كامل':'تقصير الجدول', msg, function(){ APP.esApply(true); }, 'أكمل'); return; }

  if(k.schedFix && k.schedFix.length){
    k.schedFix=r.after.map(function(it){ return {due:it.due, amount:it.amount}; });
  } else {
    APP.freezeSchedule(k);
    if(!k.instAmts) k.instAmts={};
    Object.keys(k.instAmts).forEach(function(nn){ if(+nn>r.after.length) delete k.instAmts[nn]; });
    r.after.forEach(function(it){ k.instAmts[it.n]=it.amount; });
  }
  k.months=r.after.length;
  k.total=APP.schTotal(APP.schedule(k));

  if(e.mode==='full'){
    var pid=APP.uid('p');
    APP.db.payments.push({id:pid, contractId:k.id, amount:r.pay, date:APP.today(), createdAt:new Date().toISOString(), method:'كاش',
      note:'تسديد مبكر'+(r.disc>0.005?(' — بعد خصم '+APP.money(r.disc)):'')});
    APP.audit('تسديد مبكر', nm+' — '+(k.item||'عقد')+' · دفعة '+APP.money(r.pay)+
      (r.disc>0.005?(' بعد خصم '+APP.money(r.disc)+' من '+APP.money(r.balance)):'')+
      ' · العقد اتقفل مسدد', null, {p:pid, k:k.id, c:k.customerId});
  } else {
    APP.audit('تقصير جدول', nm+' — '+(k.item||'عقد')+' · من '+r.unpaidCount+' قسط لـ'+r.months+
      ' · المتبقي '+APP.money(r.pay)+(r.disc>0.005?(' بعد خصم '+APP.money(r.disc)):'')+
      ' · إجمالي العقد من '+APP.money(r.totalBefore)+' إلى '+APP.money(r.totalAfter),
      null, {k:k.id, c:k.customerId});
  }
  APP.save(); APP.closeOverlay();
  var st=APP.contractState(k);
  APP.toast(e.mode==='full'
    ? ('تم التسديد — المتبقي '+APP.money(st.balance))
    : ('الجدول بقى '+k.months+' شهر — المتبقي '+APP.money(st.balance)));
  APP.route();
};
})();
