/* Al-Taysir — دمج عميلين في سجل واحد
   بيستخدم في الحالات اللي فيها نفس العميل مسجل أكتر من مرة (سجل بالرقم وسجل من غير رقم).
   الترتيب: اختيار السجل التاني → شاشة قبل/بعد بالأرقام → تأكيد → الدمج. */
(function(){
'use strict';
var APP=window.APP;

function money(n){ return APP.money(APP.round2(+n||0)); }
function fmt(d){ return d?APP.fmtDate(d):'—'; }

/* إحصائيات سجل عميل واحد */
APP.mergeStats=function(id){
  var c=(APP.db.customers||[]).filter(function(x){ return String(x.id)===String(id); })[0];
  if(!c) return null;
  var ks=(APP.db.contracts||[]).filter(function(k){ return String(k.customerId)===String(id); });
  var kIds=ks.map(function(k){ return String(k.id); });
  var ps=(APP.db.payments||[]).filter(function(p){ return p.contractId!=null && kIds.indexOf(String(p.contractId))>=0; });
  var dates=ps.map(function(p){ return p.date; }).filter(Boolean).sort();
  var st=APP.customerState(c);
  return {
    id:String(c.id), name:c.name||'', phone:c.phone||'', archived:!!c.archived,
    contracts:ks.length, cancelled:ks.filter(function(k){ return !!k.cancelled || k.status==='cancelled'; }).length,
    payments:ps.length, paySum:APP.round2(ps.reduce(function(a,p){ return a+(+p.amount||0); },0)),
    balance:APP.round2(+st.balance||0), total:APP.round2(+st.total||0), paid:APP.round2(+st.paid||0),
    first:dates[0]||'', last:dates[dates.length-1]||'',
    contractIds:kIds
  };
};

/* قبل/بعد: بترجّع أرقام السجلين والنتيجة المتوقعة بعد الدمج (بتحسب التكرار قبل أي تعديل) */
APP.mergePreview=function(srcId, dstId){
  var a=APP.mergeStats(srcId), b=APP.mergeStats(dstId);
  if(!a||!b) return null;
  var dupPay=[], dupCon=[];
  var srcPays=(APP.db.payments||[]).filter(function(p){ return a.contractIds.indexOf(String(p.contractId))>=0; });
  var dstPays=(APP.db.payments||[]).filter(function(p){ return b.contractIds.indexOf(String(p.contractId))>=0; });
  srcPays.forEach(function(p){
    dstPays.forEach(function(q){
      if((+p.amount||0)===(+q.amount||0) && (p.date||'')===(q.date||'') && String(p.contractId)===String(q.contractId)) dupPay.push(p);
    });
  });
  var srcCons=(APP.db.contracts||[]).filter(function(k){ return a.contractIds.indexOf(String(k.id))>=0; });
  var dstCons=(APP.db.contracts||[]).filter(function(k){ return b.contractIds.indexOf(String(k.id))>=0; });
  srcCons.forEach(function(k){
    dstCons.forEach(function(j){
      if((k.item||'')===(j.item||'') && (k.date||'')===(j.date||'') && (+k.total||0)===(+j.total||0)) dupCon.push(k.id);
    });
  });
  return {
    src:a, dst:b,
    after:{
      contracts:a.contracts+b.contracts,
      payments:a.payments+b.payments,
      balance:APP.round2(a.balance+b.balance),
      total:APP.round2(a.total+b.total),
      duplicatePayments:dupPay.length,
      duplicateContracts:dupCon.length
    }
  };
};

/* تنفيذ الدمج: نقل العقود + ضم بيانات السجل المكرر + شيل السجل الفاضي */
APP.mergeDo=function(srcId, dstId){
  var a=APP.mergeStats(srcId), b=APP.mergeStats(dstId);
  if(!a||!b) { APP.toast('سجل مش موجود'); return false; }
  if(String(srcId)===String(dstId)) { APP.toast('نفس السجل'); return false; }
  var pv=APP.mergePreview(srcId,dstId);
  /* نسخة أمان قبل أي تعديل */
  try{ if(APP.safetyPush) APP.safetyPush('دمج عميل: '+b.name); }catch(e){}
  var moved=0;
  (APP.db.contracts||[]).forEach(function(k){
    if(String(k.customerId)===String(srcId)){ k.customerId=b.id; moved++; }
  });
  /* بيانات العميل: نكمّل الناقص في السجل اللي هنخليه */
  var src=(APP.db.customers||[]).filter(function(x){ return String(x.id)===String(srcId); })[0];
  var dst=(APP.db.customers||[]).filter(function(x){ return String(x.id)===String(dstId); })[0];
  if(src&&dst){
    ['phone','area','address','birthday','idNo'].forEach(function(f){
      if(!dst[f] && src[f]) dst[f]=src[f];
    });
    if(src.note){ dst.note=(dst.note? (dst.note+' · ') : '')+src.note; }
    if(src.vip && !dst.vip) dst.vip=src.vip;
    if(src.creditLimit && !dst.creditLimit) dst.creditLimit=src.creditLimit;
    if(src.sheetBalance && !dst.sheetBalance) dst.sheetBalance=src.sheetBalance;
    if(!dst.createdAt && src.createdAt) dst.createdAt=src.createdAt;
    if(src.archived && !dst.archived){ /* سجل مؤرشف بيتشال — مش بنأرشف الأساسي */ }
  }
  /* شيل سجل المصدر */
  var before=(APP.db.customers||[]).length;
  APP.db.customers=(APP.db.customers||[]).filter(function(x){ return String(x.id)!==String(srcId); });
  /* سطر في سجل التعديلات */
  if(APP.logChange){ APP.logChange('دمج عميل', b.name+' — اتنقل '+moved+' عقد من سجل مكرر ('+a.id+') · الرصيد قبل '+money(a.balance)+' + '+money(b.balance)+' = '+money(pv.after.balance)+' · الدفعات '+pv.after.payments+' (متكررة '+pv.after.duplicatePayments+')'); }
  else if(APP.db.audit){ APP.db.audit.push({ts:new Date().toISOString(), action:'دمج عميل', detail:b.name+' — اتنقل '+moved+' عقد', ref:null, target:{c:b.id}, device:''}); }
  APP.save();
  return {moved:moved, removed:before-(APP.db.customers||[]).length, after:pv.after};
};

/* ---------- الشاشات ---------- */
APP.VIEWS.mergeCust=function(srcId){
  var a=APP.mergeStats(srcId);
  if(!a){ APP.go('#/customers'); return; }
  var h=APP.header({back:'APP.go(\'#/customer/'+srcId+'\')', title:'دمج عميل', sub:a.name});
  h+='<div class="scroll">'+
    '<div class="card" style="padding:13px"><div class="nm">هتدمج سجل «'+APP.esc(a.name)+'» في سجل تاني</div>'+
    '<div style="font-size:11.5px;color:#6B7A70;margin-top:5px;line-height:1.9">'+
      'السجل ده فيه '+a.contracts+' عقد · '+a.payments+' دفعة · الرصيد '+money(a.balance)+(a.phone?(' · الرقم '+APP.esc(a.phone)):' · من غير رقم')+(a.archived?' · مؤرشف':'')+
      '. اختار السجل اللي هتفضل عليه — عقود ودفعات السجل ده هتتنقل عليه وبياناته الناقصة هتتكمّل، وبعدها السجل ده بيتشال.'+
    '</div></div>'+
    '<div class="search" style="margin:0 0 10px"><input id="mrg-q" placeholder="دوّر على العميل اللي هتدمج فيه" oninput="APP.mergeFilter(this.value)"></div>'+
    '<div id="mrg-list">'+APP.mergeListHtml(srcId,'')+'</div>'+
    '</div>';
  APP.render(h,null);
};

APP.mergeListHtml=function(srcId,q){
  var qq=String(q||'').trim();
  var rows=(APP.db.customers||[]).filter(function(c){ return String(c.id)!==String(srcId); })
    .filter(function(c){ return !qq || String(c.name||'').indexOf(qq)>=0 || String(c.phone||'').indexOf(qq)>=0; })
    .slice(0,40);
  if(!rows.length) return '<div class="card"><div class="empty">مفيش عميل بالاسم ده</div></div>';
  return rows.map(function(c){
    var st=APP.customerState(c);
    return '<button class="row" onclick="APP.go(\'#/mergeprev/'+srcId+'/'+c.id+'\')"><div class="av">'+APP.esc((c.name||'?').slice(0,1))+'</div>'+
      '<div><div class="nm">'+APP.esc(c.name||'')+(c.archived?' <span class="chip n">مؤرشف</span>':'')+'</div>'+
      '<div class="meta">'+(c.phone?APP.ltrNum(c.phone):'بدون رقم')+' · '+APP.money(st.balance)+' · '+st.contracts.length+' عقد</div></div></button>';
  }).join('');
};
APP.mergeFilter=function(q){
  var el=document.getElementById('mrg-list'); if(!el) return;
  var m=location.hash.match(/^#\/mergecust\/(.+)$/);
  if(!m) return;
  el.innerHTML=APP.mergeListHtml(m[1],q);
};

APP.VIEWS.mergePrev=function(srcId,dstId){
  var pv=APP.mergePreview(srcId,dstId);
  if(!pv){ APP.go('#/customers'); return; }
  var s=pv.src, d=pv.dst, af=pv.after;
  function block(x, title, tag){
    return '<div class="card" style="padding:12px 13px">'+
      '<div class="nm" style="display:flex;justify-content:space-between;align-items:center"><span>'+APP.esc(title)+'</span><span class="chip '+(tag==='src'?'n':'g')+'">'+APP.esc(x.phone||'بدون رقم')+'</span></div>'+
      '<div style="font-size:12px;color:#41504A;margin-top:6px;line-height:1.95">'+
        'عقود: <b>'+x.contracts+'</b>'+(x.cancelled?(' (منهم '+x.cancelled+' ملغي)'):'')+' · دفعات: <b>'+x.payments+'</b> بإجمالي '+money(x.paySum)+'<br>'+
        'الرصيد: <b>'+money(x.balance)+'</b> · إجمالي التعاقد: '+money(x.total)+'<br>'+
        'أول حركة: '+fmt(x.first)+' · آخر حركة: '+fmt(x.last)+
        (x.archived?'<br><span class="chip n">مؤرشف</span>':'')+
      '</div></div>';
  }
  var h=APP.header({back:'APP.go(\'#/mergecust/'+srcId+'\')', title:'قبل الدمج', sub:d.name});
  h+='<div class="scroll">'+
    '<div class="card" style="padding:13px;background:#FFF7E6"><div class="nm">راجع الأرقام قبل أي حاجة</div>'+
    '<div style="font-size:11.5px;color:#8A5A11;margin-top:5px;line-height:1.9">مفيش أي تعديل اتعمل لحد دلوقتي. لو الأرقام مش منطقية، ارجع واختار سجل تاني.</div></div>'+
    block(s,'السجل اللي هيتشال', 'src')+
    block(d,'السجل اللي هيفضل', 'dst')+
    '<div class="card" style="padding:13px;border-right:4px solid #1B6B3A"><div class="nm">بعد الدمج</div>'+
      '<div style="font-size:12.5px;color:#14211A;margin-top:6px;line-height:2">'+
        'عدد العقود: <b>'+af.contracts+'</b> · الدفعات: <b>'+af.payments+'</b> (زي مجموع السجلين)<br>'+
        'الرصيد: <b>'+money(af.balance)+'</b> · إجمالي التعاقد: '+money(af.total)+'<br>'+
        'دفعات هتتكرر: <b>'+af.duplicatePayments+'</b> · عقود متطابقة: <b>'+af.duplicateContracts+'</b>'+
      '</div>'+
      '<div style="font-size:11px;color:#6B7A70;margin-top:7px;line-height:1.8">'+
        (af.duplicatePayments? 'في دفعات متطابقة — هتفضل زي ما هي ومش هتتشال.':'مفيش أي دفعة متطابقة، فمفيش دفعة هتتكرر أو تتلغي.')+
        ' العقود المنقولة بتحتفظ بأرقامها وتواريخها وأقساطها، وسجل التعديلات بيسجل عملية الدمج.'+
      '</div>'+
    '</div>'+
    '<div style="display:flex;gap:8px;margin:0 2px 14px">'+
      '<button class="m" style="flex:1;background:#1B6B3A;color:#fff;border-color:#1B6B3A" onclick="APP.mergeAsk(\''+srcId+'\',\''+dstId+'\')">ادمج السجلين</button>'+
      '<button class="m" style="flex:1" onclick="APP.go(\'#/mergecust/'+srcId+'\')">رجوع</button>'+
    '</div>'+
    '</div>';
  APP.render(h,null);
};

APP.mergeAsk=function(srcId,dstId){
  var pv=APP.mergePreview(srcId,dstId);
  if(!pv) return;
  APP.askBox('تأكيد الدمج',
    'هتتنقل '+pv.src.contracts+' عقد من سجل «'+pv.src.name+'» لسجل «'+pv.dst.name+'»، والسجل التاني هيتشال. الرصيد بعد الدمج '+money(pv.after.balance)+'. خد نسخة احتياطية الأول لو مش متأكد.',
    function(){
      var r=APP.mergeDo(srcId,dstId);
      if(!r){ return; }
      APP.toast('اتدمج ✔ · '+r.moved+' عقد اتنقل');
      APP.go('#/customer/'+dstId);
    },
    'ادمج', 'إلغاء');
};

})();
