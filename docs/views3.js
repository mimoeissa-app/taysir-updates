/* Al-Taysir — reports: aging, next week, collection, profit, by category */
(function(){
'use strict';
var APP=window.APP;

/* ---------- helpers ---------- */
APP.diffDays = function(a,b){
  var p=a.split('-'), q=b.split('-');
  var A=Date.UTC(+p[0],+p[1]-1,+p[2]), B=Date.UTC(+q[0],+q[1]-1,+q[2]);
  return Math.round((B-A)/86400000);
};
APP.addDays = function(s,n){
  var p=s.split('-');
  var d=new Date(Date.UTC(+p[0],+p[1]-1,+p[2]));
  d.setUTCDate(d.getUTCDate()+n);
  return d.toISOString().slice(0,10);
};
APP.DAYS=['الأحد','الاتنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
APP.dayName=function(s){ return APP.DAYS[new Date(s+'T00:00:00Z').getUTCDay()]; };

/* unpaid installments across all contracts */
APP.openInstallments = function(){
  var out=[], today=APP.today();
  APP.db.contracts.forEach(function(k){
    if(k.freezeFrom) return;
    var c=APP.customerOf(k.customerId), ks=APP.contractState(k);
    ks.sch.forEach(function(it){
      var unpaid=APP.round2(it.amount-(it.paid||0)-(+it.disc||0));
      if(unpaid<=0.005) return;
      out.push({kid:k.id, cid:k.customerId, name:c?c.name:'', item:k.item||'', due:it.due,
                amount:unpaid, n:it.n, late:APP.diffDays(it.due,today)});
    });
  });
  return out;
};

/* category of an item line from his sheet */
var CATS=[
  ['موبايلات وأجهزة صغيرة', ['تليفون','موبايل','موبيل','ايفون','اوبو','ريدمي','سامسونج','ساعة','سماعة','باور بنك','صيانة']],
  ['شاشات', ['شاشة']],
  ['أجهزة منزلية', ['غسالة','ثلاجة','تلاجة','فريزر','سخان','مروحة','مروحتين','شفاط','خلاط','كولدير','كولمان','مبرد','مبر','ماتور','فلتر','قلاية','عجان','بوتاجاز','تكييف']],
  ['أثاث ومفروشات', ['غرفة','مراتب','دولاب','كراسي','كراسى','جزامة','مفروشات','قاعدة','خزان','سرير','انتريه','كنب']],
  ['كمبيوتر وألعاب', ['لاب توب','لابتوب','كمبيوتر','بلاي','بلاى']],
  ['أخرى', ['كاوتش','موتوسيكل','عجلة','دراجة']]
];
function normAr(s){
  return String(s||'').replace(/[\u064B-\u0652\u0640]/g,'')
    .replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه')
    .replace(/[\u0660-\u0669]/g,function(d){ return String(d.charCodeAt(0)-0x0660); })
    .replace(/\s+/g,' ');
}
APP.itemCategory = function(item){
  var s=normAr(item);
  if(!s.trim()) return 'غير محدد';
  for(var i=0;i<CATS.length;i++){
    var kws=CATS[i][1];
    for(var j=0;j<kws.length;j++){ if(s.indexOf(normAr(kws[j]))>=0) return CATS[i][0]; }
  }
  return 'غير محدد';
};

/* ---------- report shell ---------- */
function shell(title, sub, body){
  var h=APP.header({back:'APP.go(\'#/reports\')', title:title, sub:sub});
  /* الفترة والفلتر فوق كل شاشة تقرير — ثابتين مع السكرول */
  var per=(sub && String(sub).trim()) ? sub : ('حتى '+APP.fmtDate(APP.today()));
  return h+'<div class="scroll">'+APP.reportStrip(per,'الكل')+body+'</div>';
}
function kpi(lbl,val,note,cls){
  return '<div class="kpi '+(cls||'')+'"><div class="lbl">'+lbl+'</div><div class="val">'+val+'</div>'+(note?'<div class="note">'+note+'</div>':'')+'</div>';
}

/* ---------- 1. aging ---------- */
APP.VIEWS.repAging = function(){
  var rows={}, tot={b1:0,b2:0,b3:0,all:0}, count=0;
  APP.openInstallments().forEach(function(x){
    if(x.late<=0) return;
    var b = x.late<=30?1:(x.late<=60?2:3);
    var r = rows[x.cid] || (rows[x.cid]={cid:x.cid,name:x.name,b1:0,b2:0,b3:0,all:0,cnt:0});
    r['b'+b]=APP.round2(r['b'+b]+x.amount);
    r.all=APP.round2(r.all+x.amount); r.cnt++;
    tot['b'+b]=APP.round2(tot['b'+b]+x.amount); tot.all=APP.round2(tot.all+x.amount); count++;
  });
  var list=Object.keys(rows).map(function(k){ return rows[k]; }).sort(function(a,b){ return b.all-a.all; });
  var body='<div class="grid">'+
    kpi('١–٣٠ يوم', APP.money(tot.b1), '', '')+
    kpi('٣١–٦٠ يوم', APP.money(tot.b2), '', 'gold')+
    kpi('أكتر من ٦٠', APP.money(tot.b3), '', 'red')+
    kpi('إجمالي المتأخر', APP.money(tot.all), list.length+' عميل · '+count+' قسط', 'green')+
    '</div>';
  body+='<div class="sectionhead"><h2>لكل عميل</h2></div><div class="card"><table><thead><tr><th>العميل</th><th>١–٣٠</th><th>٣١–٦٠</th><th>+٦٠</th><th>الإجمالي</th><th></th></tr></thead><tbody>'+
    list.map(function(r){
      return '<tr onclick="APP.go(\'#/customer/'+r.cid+'\')">'+
        '<td>'+APP.esc(r.name)+'</td><td class="num">'+APP.money(r.b1)+'</td><td class="num">'+APP.money(r.b2)+'</td>'+
        '<td class="num" style="color:#B3261E">'+APP.money(r.b3)+'</td><td class="num" style="font-weight:700">'+APP.money(r.all)+'</td>'+
        '<td><button class="m" onclick="event.stopPropagation();APP.whatsapp(\''+r.cid+'\')">واتساب</button></td></tr>';
    }).join('')+'</tbody></table></div>';
  body+='<div style="font-size:10.5px;color:#8A968D;margin:6px 2px 14px">العمر محسوب من تاريخ استحقاق كل قسط لحد النهارده ('+APP.fmtDate(APP.today())+').</div>';
  body+='<button class="btn" onclick="APP.exportOne(\'aging\')">تصدير Excel</button><div style="height:14px"></div>';
  APP.render(shell('أعمار المتأخرات','حتى '+APP.fmtDate(APP.today()),body),null);
};

/* ---------- 2. next week ---------- */
APP.VIEWS.repWeek = function(){
  var today=APP.today(), end=APP.addDays(today,7);
  var items=APP.openInstallments().filter(function(x){ return x.due>=today && x.due<=end; });
  items.sort(function(a,b){ return a.due<b.due?-1:1; });
  var total=items.reduce(function(a,x){ return a+x.amount; },0);
  var byDay={}; items.forEach(function(x){ byDay[x.due]=APP.round2((byDay[x.due]||0)+x.amount); });
  var body='<div class="hero"><div class="l">المستحق من النهارده لـ '+APP.fmtDate(end)+'</div><div class="v">'+APP.money(total)+'</div>'+
    '<div class="s">'+items.length+' قسط · '+Object.keys(byDay).length+' يوم</div></div>';
  body+='<div class="card" style="padding:8px 13px">'+Object.keys(byDay).sort().map(function(d){
      return '<div class="tt"><span>'+APP.fmtDate(d)+' <span style="color:#9AA69D;font-size:10.5px">('+APP.dayName(d)+')</span></span><b>'+APP.money(byDay[d])+'</b></div>';
    }).join('')+'</div>';
  body+='<div class="sectionhead"><h2>التفاصيل</h2></div><div class="card">'+
    (items.length? items.map(function(x){
      return '<div class="row" onclick="APP.go(\'#/customer/'+x.cid+'\')"><div class="av">'+APP.PERSON+'</div>'+
        '<div><div class="nm">'+APP.esc(x.name)+'</div><div class="meta">'+APP.esc(x.item)+' · قسط '+x.n+' · '+APP.fmtDate(x.due)+'</div></div>'+
        '<div class="end"><div class="amt">'+APP.money(x.amount)+'</div><span class="chip y">'+APP.dayName(x.due)+'</span></div></div>';
    }).join('') : '<div class="empty">مفيش أقساط مستحقة الأسبوع الجاي</div>')+'</div>';
  body+='<button class="btn" onclick="APP.exportOne(\'week\')">تصدير Excel</button><div style="height:14px"></div>';
  APP.render(shell('أقساط الأسبوع الجاي','٧ أيام من النهارده',body),null);
};

/* ---------- 3. collection: month vs due, day by day ---------- */
APP.VIEWS.repCollect = function(){
  var today=APP.today(), mk=today.slice(0,7);
  var daysInMonth=new Date(+mk.slice(0,4), +mk.slice(5,7), 0).getDate();
  var dueByDay={}, colByDay={}, dueMonth=0, colMonth=0;
  /* المستحق = كل أقساط الشهر بمبلغها الكامل (مدفوع أو لسه)، مش الأقساط اللي عليها فلوس بس */
  APP.db.contracts.forEach(function(k){
    if(k.cancelled) return;
    var ks=APP.contractState(k);
    (ks.sch||[]).forEach(function(it){
      if(String(it.due||'').slice(0,7)!==mk) return;
      dueByDay[it.due]=APP.round2((dueByDay[it.due]||0)+(+it.amount||0));
      dueMonth=APP.round2(dueMonth+(+it.amount||0));
    });
  });
  APP.db.payments.forEach(function(p){
    if(!p.date || p.date.slice(0,7)!==mk) return;
    colByDay[p.date]=APP.round2((colByDay[p.date]||0)+p.amount); colMonth=APP.round2(colMonth+p.amount);
  });
  var rows='';
  for(var d=1; d<=daysInMonth; d++){
    var key=mk+'-'+(d<10?'0':'')+d;
    var du=dueByDay[key]||0, co=colByDay[key]||0;
    if(!du && !co) continue;
    rows+='<tr'+(key===today?' style="background:#FBF3E2"':'')+'><td>'+APP.fmtDate(key)+'</td><td class="num">'+APP.money(du)+'</td>'+
      '<td class="num" style="color:#1B6B3A">'+APP.money(co)+'</td><td class="num">'+APP.money(APP.round2(co-du))+'</td></tr>';
  }
  var diff=APP.round2(colMonth-dueMonth);
  var body='<div class="grid">'+
    kpi('المستحق الشهر ده', APP.money(dueMonth), '', 'gold')+
    kpi('المحصّل الشهر ده', APP.money(colMonth), '', 'green')+
    kpi('الفرق', APP.money(diff), diff>=0?'زيادة':'نقص', diff>=0?'':'red')+
    kpi('نسبة التحصيل', (dueMonth>0? Math.round(colMonth/dueMonth*100):0)+'%', 'من مستحق الشهر', '')+
    '</div>';
  body+='<div class="sectionhead"><h2>يوم بيوم</h2></div><div class="card"><table><thead><tr><th>اليوم</th><th>مستحق</th><th>محصّل</th><th>الفرق</th></tr></thead><tbody>'+
    (rows||'<tr><td colspan="4" class="empty">لا حركة الشهر ده</td></tr>')+'</tbody></table></div>';
  body+='<div style="font-size:10.5px;color:#8A968D;margin:6px 2px 14px">المستحق = كل أقساط شهر '+APP.monthName(mk)+' بمبلغها الكامل (المدفوع واللي لسه). المحصّل = الدفعات اللي اتسجلت الشهر ده.</div>';
  body+='<button class="btn" onclick="APP.exportOne(\'collect\')">تصدير Excel</button><div style="height:14px"></div>';
  APP.render(shell('التحصيل الشهر ده',APP.monthName(mk),body),null);
};

/* ---------- 4. profit ---------- */
APP.VIEWS.repProfit = function(){
  var realized=0, expected=0, paidTotal=0, balTotal=0, perMonth={};
  APP.db.contracts.forEach(function(k){
    var ks=APP.contractState(k);
    var profit=APP.round2(ks.total+(+k.deposit||0)-(+k.cash||0));
    var rate = (ks.total>0)? profit/ks.total : 0;
    realized=APP.round2(realized+ks.paid*rate);
    expected=APP.round2(expected+ks.balance*rate);
    paidTotal=APP.round2(paidTotal+ks.paid);
    balTotal=APP.round2(balTotal+ks.balance);
  });
  APP.db.payments.forEach(function(p){
    var k=APP.db.contracts.filter(function(x){ return x.id===p.contractId; })[0];
    if(!k) return;
    var ks2=APP.contractState(k);
    var profit=APP.round2(ks2.total+(+k.deposit||0)-(+k.cash||0));
    var rate=(ks2.total>0)? profit/ks2.total:0;
    var m=(p.date||'').slice(0,7); if(!m) return;
    perMonth[m]=APP.round2((perMonth[m]||0)+ (+p.amount||0)*rate);
  });
  var months=Object.keys(perMonth).sort().slice(-6).reverse();
  var body='<div class="grid">'+
    kpi('ربح محقّق', APP.money(realized), 'من '+APP.money(paidTotal)+' محصّل', 'green')+
    kpi('ربح متوقع', APP.money(expected), 'من '+APP.money(balTotal)+' متبقي', 'gold')+
    kpi('إجمالي الربح', APP.money(APP.round2(realized+expected)), 'على كل العقود', '')+
    kpi('نسبة المحقّق', (realized+expected>0? Math.round(realized/(realized+expected)*100):0)+'%', 'من إجمالي الربح', '')+
    '</div>';
  body+='<div class="sectionhead"><h2>الربح المحقّق بالشهر</h2></div><div class="card"><table><thead><tr><th>الشهر</th><th>ربح محقّق</th></tr></thead><tbody>'+
    months.map(function(m){ return '<tr><td>'+APP.monthName(m)+'</td><td class="num">'+APP.money(perMonth[m])+'</td></tr>'; }).join('')+
    '</tbody></table></div>';
  body+='<div style="font-size:10.5px;color:#8A968D;margin:6px 2px 14px">الربح المحقّق = نسبة ربح كل عقد × المبلغ اللي اتقبض منه فعلاً. المتوقع = نفس النسبة × المتبقي.</div>';
  var wAll=(APP.withdrawTotal?APP.withdrawTotal():0), wYear=(APP.withdrawTotal?APP.withdrawTotal(APP.yearOf(APP.today())):0);
  body+='<div class="sectionhead"><h2>مسحوبات المساهمين</h2></div><div class="card"><table><thead><tr><th>البند</th><th>المبلغ</th></tr></thead><tbody>'+
    '<tr><td>مسحوبات '+APP.yearOf(APP.today())+'</td><td class="num">'+APP.money(wYear)+'</td></tr>'+
    '<tr><td>إجمالي المسحوبات (كل السنوات)</td><td class="num">'+APP.money(wAll)+'</td></tr>'+
    '<tr><td>المحصّل ناقص المسحوبات (الصافي)</td><td class="num">'+APP.money(APP.round2(paidTotal-wAll))+'</td></tr>'+
    '</tbody></table></div>';
  body+='<button class="btn" onclick="APP.exportOne(\'profit\')">تصدير Excel</button><div style="height:14px"></div>';
  APP.render(shell('الأرباح','محقّق ومتوقع',body),null);
};

/* ---------- 5. by category ---------- */
APP.VIEWS.repItems = function(){
  var map={};
  APP.db.contracts.forEach(function(k){
    var cat=APP.itemCategory(k.item);
    var st=APP.contractState(k);
    var r=map[cat]||(map[cat]={count:0,total:0,bal:0,over:0});
    r.count++; r.total=APP.round2(r.total+st.total);
    r.bal=APP.round2(r.bal+st.balance); r.over=APP.round2(r.over+st.overdueAmt);
  });
  var list=Object.keys(map).map(function(k){ return {name:k, v:map[k]}; }).sort(function(a,b){ return b.v.bal-a.v.bal; });
  var T=list.reduce(function(a,x){ return {count:a.count+x.v.count,total:APP.round2(a.total+x.v.total),bal:APP.round2(a.bal+x.v.bal),over:APP.round2(a.over+x.v.over)}; },{count:0,total:0,bal:0,over:0});
  var body='<div class="grid">'+
    kpi('عدد العقود', String(T.count), list.length+' صنف', '')+
    kpi('قيمة العقود', APP.money(T.total), '', 'gold')+
    kpi('المتبقي', APP.money(T.bal), '', 'green')+
    kpi('المتأخر', APP.money(T.over), '', 'red')+
    '</div>';
  body+='<div class="card"><table><thead><tr><th>الصنف</th><th>عقود</th><th>القيمة</th><th>متبقي</th><th>متأخر</th></tr></thead><tbody>'+
    list.map(function(x){
      return '<tr><td>'+APP.esc(x.name)+'</td><td class="num">'+x.v.count+'</td><td class="num">'+APP.money(x.v.total)+'</td>'+
        '<td class="num" style="font-weight:700">'+APP.money(x.v.bal)+'</td><td class="num" style="color:#B3261E">'+APP.money(x.v.over)+'</td></tr>';
    }).join('')+'</tbody></table></div>';
  body+='<div style="font-size:10.5px;color:#8A968D;margin:6px 2px 14px">الصنف متحدد من كلمة الوصف في الشيت (تليفون/غسالة/شاشة...)؛ السطور اللي مكتوب فيها اسم شخص بس بتبان تحت "غير محدد".</div>';
  body+='<button class="btn" onclick="APP.exportOne(\'items\')">تصدير Excel</button><div style="height:14px"></div>';
  APP.render(shell('حسب الصنف','العقود والمبالغ',body),null);
};
})();
