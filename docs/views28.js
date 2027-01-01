/* Al-Taysir — التقارير في مجموعات + الفترة والفلتر فوق + البحث الشامل في الهيدر */
(function(){
'use strict';
var APP=window.APP;

/* ================= مجموعات التقارير ================= */
APP.REP_GROUPS=[
 {key:'customers', name:'العملاء', sub:'كشوف الحسابات · الأرصدة · المتأخرات',
  icon:'M2.5 20c0-3.4 2.9-5.6 6.5-5.6s6.5 2.2 6.5 5.6M9 8a3.2 3.2 0 1 0 0 .1',
  filters:[['all','الكل'],['late','عليهم متأخر'],['done','خلّصوا السداد']],
  items:[
   {t:'كشوف حسابات العملاء', s:'كل العقود في ملف واحد — طباعة أو صورة', go:'#/rep-statements'},
   {t:'أعمار المتأخرات', s:'١–٣٠ · ٣١–٦٠ · أكتر من ٦٠ يوم', go:'#/rep-aging'},
   {t:'العملاء اللي خلصوا السداد', s:'كل عميل رصيده صفر', go:'#/rep-paidoff'},
   {t:'أكبر ١٠ مديونية', s:'أعلى الأرصدة', go:'#/rep-top10'},
   {t:'تقرير مخصص', s:'اختار الأعمدة والفلتر وصدّر Excel', go:'#/rep-custom'},
   {t:'العملاء من غير تليفون', s:'أرقام ناقصة', go:'#/phones'}
  ]},
 {key:'collect', name:'التحصيل والدفعات', sub:'التحصيل · الأقساط · التأجيلات · التذكير',
  icon:'M2.5 6h19v12h-19zM12 12a2.6 2.6 0 1 0 0 .1',
  filters:[['all','الكل'],['late','متأخر'],['paid','مدفوع']],
  items:[
   {t:'مستحق بكره', s:'كل اللي عليهم قسط بكره — واتساب بضغطة', go:'#/due-tomorrow'},
   {t:'التحصيل الشهر ده', s:'مستحق مقابل محصّل، يوم بيوم', go:'#/rep-collect'},
   {t:'تحصيل آخر ١٢ شهر', s:'شهر بشهر', go:'#/rep-collect12'},
   {t:'أقساط الأسبوع الجاي', s:'كل قسط بتاريخه', go:'#/rep-week'},
   {t:'أقساط اتأجلت أو اتعدلت', s:'كل تأجيل وكل تعديل بتاريخه', go:'#/rep-changes'},
   {t:'سجل الدفعات', s:'كل دفعة بتاريخها وطريقتها', go:'#/payments'},
   {t:'تذكير المتأخرين', s:'رسالة جاهزة لكل عميل متأخر', go:'#/rep-remind'},
   {t:'وعود السداد', s:'مواعيد وعدوا بيها', go:'#/promises'}
  ]},
 {key:'partners', name:'المساهمين والإدارة', sub:'الأنصبة · المسحوبات · الأرباح · التقفيل',
  icon:'M12 3v18M8 7h8M8 17h8',
  filters:[['all','الكل'],['share','الأنصبة'],['wd','المسحوبات']],
  items:[
   {t:'المساهمين', s:'سلف كل مساهم ونصيبه من الربح', go:'#/partners'},
   {t:'تصدير واستيراد المساهمين', s:'نفس الملف يطلع ويرجع بين الأجهزة', go:'#/partners-file'},
   {t:'مسحوبات المساهمين', s:'سحب كل مساهم من المحصّل', go:'#/withdrawals'},
   {t:'الأرباح', s:'محقّق من المقبوض ومتوقع من الباقي', go:'#/rep-profit'},
   {t:'التقفيل السنوي', s:'ربح السنة وتوزيعه وقفلها', go:'#/rep-closing'}
  ]},
 {key:'expenses', name:'المصروفات', sub:'المصروفات · الخزنة',
  icon:'M3 6h18M6 6v14h12V6M9 10h6',
  filters:[['all','الكل'],['exp','المصروفات'],['wd','مسحوبات المساهمين']],
  items:[
   {t:'المصروفات', s:'إيجار · كهربا · رواتب · بضاعة · تانية', go:'#/expenses'},
   {t:'الخزنة', s:'النقد المسجّل · الداخل والخارج · مطابقة الرصيد', go:'#/cashbox'},
   {t:'مسحوبات المساهمين', s:'بند المصروفات الوحيد في التطبيق', go:'#/withdrawals'}
  ]}
];
APP.repGroup=function(key){
  var g=null;
  APP.REP_GROUPS.forEach(function(x){ if(x.key===key) g=x; });
  return g;
};

/* ================= الفترة والفلتر ================= */
/* الفترة محفوظة في الإعدادات، وبتتطبّق على أرقام شاشة المجموعة.
   شاشات التقارير بتعرض فترتها هي (زي ما هي) في نفس الشريط فوق. */
APP.repScope=function(){
  var s=((APP.db.settings||{}).repScope)||{};
  var today=APP.today();
  var period=s.period||'month';
  var y=+s.year||+today.slice(0,4);
  var m=+s.month||+today.slice(5,7);
  var from='', to='', label='';
  if(period==='all'){ label='كل الفترات'; }
  else if(period==='year'){ from=y+'-01-01'; to=y+'-12-31'; label='سنة '+y; }
  else {
    if(m<1){ m=12; y--; } if(m>12){ m=1; y++; }
    var mk=y+'-'+(m<10?'0':'')+m;
    from=mk+'-01'; to=APP.monthEnd(mk); label=APP.monthName(mk);
  }
  return {period:period, year:y, month:m, from:from, to:to, label:label, filter:(s.filter||'all')};
};
APP.setRepScope=function(patch){
  var s=APP.repScope();
  var n={period:s.period, year:s.year, month:s.month, filter:s.filter};
  for(var k in patch){ if(patch.hasOwnProperty(k)) n[k]=patch[k]; }
  if(!APP.db.settings) APP.db.settings={};
  APP.db.settings.repScope=n;
  APP.save();
  APP.route();
};
APP.inScope=function(d){
  var s=APP.repScope();
  if(s.period==='all') return true;
  d=String(d||'');
  if(!d) return false;
  return d>=s.from && d<=s.to;
};
APP.scopeShift=function(dir){
  var s=APP.repScope();
  if(s.period==='year') APP.setRepScope({year:s.year+dir});
  else if(s.period==='month'){
    var m=s.month+dir, y=s.year;
    if(m<1){ m=12; y--; } if(m>12){ m=1; y++; }
    APP.setRepScope({year:y, month:m});
  }
};
APP.scopeBar=function(g){
  var s=APP.repScope();
  var h='<div class="scope">';
  h+='<div class="scope-row"><span class="pl">الفترة</span>'+
     '<button class="sp '+((s.period==='month')?'on':'')+'" onclick="APP.setRepScope({period:\'month\'})">الشهر</button>'+
     '<button class="sp '+((s.period==='year')?'on':'')+'" onclick="APP.setRepScope({period:\'year\'})">السنة</button>'+
     '<button class="sp '+((s.period==='all')?'on':'')+'" onclick="APP.setRepScope({period:\'all\'})">كل الفترات</button>'+
     (s.period==='all'?'':'<span class="sp-nav"><button class="sn" onclick="APP.scopeShift(-1)">›</button><b>'+APP.esc(s.label)+'</b><button class="sn" onclick="APP.scopeShift(1)">‹</button></span>')+
     '</div>';
  if(g && g.filters){
    h+='<div class="scope-row"><span class="pl">الفلتر</span>'+
       g.filters.map(function(f){
         return '<button class="sp '+(s.filter===f[0]?'on':'')+'" onclick="APP.setRepScope({filter:\''+f[0]+'\'})">'+f[1]+'</button>';
       }).join('')+'</div>';
  }
  h+='</div>';
  return h;
};

/* شريط ثابت فوق كل شاشة تقرير: فترتها هي، والفلتر اللي فيها */
APP.reportStrip=function(periodLabel, filterLabel){
  return '<div class="scope sticky">'+
    '<div class="scope-row"><span class="pl">الفترة</span><span class="sp on">'+APP.esc(periodLabel||('حتى '+APP.fmtDate(APP.today())))+'</span>'+
    (filterLabel?'<span class="pl" style="margin-right:10px">الفلتر</span><span class="sp">'+APP.esc(filterLabel)+'</span>':'')+
    '</div></div>';
};

/* ================= أرقام كل مجموعة ================= */
APP.groupKpis=function(key){
  var s=APP.repScope(), out=[];
  function paysInScope(){ return (APP.db.payments||[]).filter(function(p){ return APP.inScope(p.date); }); }
  function sum(a,f){ var t=0; a.forEach(function(x){ t=APP.round2(t+(+f(x)||0)); }); return t; }
  if(key==='customers'){
    var late=[], done=[], bal=0, cons=0;
    APP.db.customers.forEach(function(c){
      var st=APP.customerState(c);
      if(st.overdueAmt>0.005) late.push(c);
      if(st.balance<=0.5) done.push(c);
      bal=APP.round2(bal+st.balance);
    });
    APP.db.contracts.forEach(function(k){ if(APP.inScope(APP.regDateOf(k))) cons++; });
    if(s.filter==='late') out=[['عملاء عليهم متأخر', late.length, 'عميل', 'red','late'],['إجمالي المتأخر', APP.money(sum(late,function(c){ return APP.customerState(c).overdueAmt; })), '', 'red','late']];
    else if(s.filter==='done') out=[['خلّصوا السداد', done.length, 'عميل', 'green','cust'],['عملاء', APP.db.customers.length, '', '', 'cust']];
    else out=[['إجمالي المتبقي', APP.money(bal), APP.db.contracts.length+' عقد', 'green','bal'],['عملاء', APP.db.customers.length, late.length+' عليهم متأخر', '','cust']];
    out.push(['عقود '+s.label, cons, 'مسجّلة في الفترة', 'gold','cons']);
    out.push(['متأخر', APP.money(sum(late,function(c){ return APP.customerState(c).overdueAmt; })), late.length+' عميل', 'red','late']);
  } else if(key==='collect'){
    var ps=paysInScope(), due=0;
    APP.openInstallments().forEach(function(x){ if(APP.inScope(x.due)) due=APP.round2(due+x.amount); });
    var col=sum(ps,function(p){ return p.amount; });
    if(s.filter==='late'){
      var od=APP.openInstallments().filter(function(x){ return x.late>0; });
      out=[['متأخر حتى اليوم', APP.money(sum(od,function(x){ return x.amount; })), od.length+' قسط', 'red'],
           ['أقدم تأخير', (od.length?Math.max.apply(null,od.map(function(x){ return x.late; })):0)+' يوم', '', 'gold']];
    } else if(s.filter==='paid'){
      out=[['محصّل '+s.label, APP.money(col), ps.length+' دفعة', 'green'],
           ['متوسط الدفعة', APP.money(ps.length?APP.round2(col/ps.length):0), '', '']];
    } else {
      out=[['محصّل '+s.label, APP.money(col), ps.length+' دفعة', 'green'],
           ['المستحق في الفترة', APP.money(due), '', 'gold'],
           ['الفرق', APP.money(APP.round2(col-due)), (col>=due?'زيادة':'نقص'), (col>=due?'':'red')],
           ['نسبة التحصيل', (due>0?Math.round(col/due*100):0)+'%', 'من مستحق الفترة', '']];
    }
  } else if(key==='partners'){
    var pt=APP.profitTotals();
    var wd=sum((APP.db.withdrawals||[]).filter(function(w){ return APP.inScope(w.date); }),function(w){ return w.amount; });
    if(s.filter==='wd') out=[['مسحوبات '+s.label, APP.money(wd), ((APP.db.withdrawals||[]).filter(function(w){ return APP.inScope(w.date); })).length+' سحب', 'gold']];
    else out=[['الربح المحقّق', APP.money(pt.realized), 'اللي بيتوزّع', 'green'],
              ['نصيب الإدارة', APP.money(APP.adminShare(pt.realized)), APP.pctFmt(APP.adminPct())+'%', ''],
              ['أنصبة المساهمين', APP.money(APP.partnerPool(pt.realized)), '', '']];
    out.push(['مسحوبات '+s.label, APP.money(wd), '', '']);
  } else if(key==='expenses'){
    var ex=(APP.expensesOfYear?APP.expensesOfYear(s.period==='all'?null:s.year):[]).filter(function(e){ return APP.inScope(e.date); });
    var wdl=(APP.db.withdrawals||[]).filter(function(w){ return APP.inScope(w.date); });
    if(s.filter==='wd') out=[['مسحوبات '+s.label, APP.money(sum(wdl,function(w){ return w.amount; })), wdl.length+' سحب', 'gold']];
    else out=[['مصروفات '+s.label, APP.money(sum(ex,function(e){ return e.amount; })), ex.length+' حركة', 'red'],
              ['مسحوبات '+s.label, APP.money(sum(wdl,function(w){ return w.amount; })), wdl.length+' سحب', 'gold']];
    out.push(['الاتنين مع بعض', APP.money(APP.round2(sum(ex,function(e){ return e.amount; })+sum(wdl,function(w){ return w.amount; }))), 'بند المصروفات', '']);
  }
  return out;
};

/* ================= شاشة المجموعة ================= */
APP.VIEWS.repGroup=function(key){
  var g=APP.repGroup(key)||APP.REP_GROUPS[0];
  var h=APP.header({back:'APP.go(\'#/reports\')', title:g.name, sub:g.items.length+' تقارير · الفترة والفلتر فوق'});
  h+='<div class="scroll">';
  h+=APP.scopeBar(g);
  var ks=APP.groupKpis(g.key);
  h+='<div class="grid">'+ks.map(function(k){
    var inner='<div class="lbl">'+APP.esc(k[0])+'</div><div class="val">'+k[1]+'</div>'+(k[2]?'<div class="note">'+APP.esc(k[2])+'</div>':'');
    return k[4]
      ? '<button class="kpi '+(k[3]||'')+'" style="text-align:right;border:1px solid #E7ECE8;cursor:pointer" onclick="APP.go(\'#/kpi/'+k[4]+'\')">'+inner+'<div class="note" style="color:#1B6B3A;font-weight:700;margin-top:4px">التفاصيل ›</div></button>'
      : '<div class="kpi '+(k[3]||'')+'">'+inner+'</div>';
  }).join('')+'</div>';
  h+='<div class="sectionhead"><h2>تقارير '+APP.esc(g.name)+'</h2><span style="font-size:11.5px;color:#1B6B3A;font-weight:600">'+g.items.length+'</span></div>';
  h+='<div class="card">'+g.items.map(function(it){
    return '<button class="row" onclick="APP.go(\''+it.go+'\')"><div class="av"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1B6B3A" stroke-width="1.8"><path d="'+g.icon+'"/></svg></div>'+
      '<div style="flex:1;min-width:0"><div class="nm">'+APP.esc(it.t)+'</div><div class="meta">'+APP.esc(it.s)+'</div></div>'+
      '<div class="end"><span class="chip n">فتح</span></div></button>';
  }).join('')+'</div>';
  h+='<div style="height:14px"></div></div>';
  APP.render(h,'reports');
};

/* ================= تفاصيل كارت من كروت مجموعة العملاء ================= */
/* نفس فلاتر الفترة والفلتر اللي فوق — الأرقام والكشوف من نفس المحرك */
APP.kpiRows=function(kind){
  var s=APP.repScope(), rows=[];
  if(kind==='bal'){
    (APP.db.contracts||[]).forEach(function(k){
      if(k.cancelled) return;
      if(!APP.inScope(APP.regDateOf(k))) return;
      var ks=APP.contractState(k); if(ks.balance<=0.005) return;
      var c=APP.customerOf(k.customerId)||{};
      rows.push({t:c.name||'', s:(k.item||'عقد')+' · '+APP.fmtDate(k.date), v:ks.balance, cid:c.id, k:k,
                 note:(ks.overdueAmt>0.5?('متأخر '+APP.money(ks.overdueAmt)):('إجمالي '+APP.money(ks.total)))});
    });
    rows.sort(function(a,b){ return b.v-a.v; });
  } else if(kind==='cust'){
    (APP.db.customers||[]).forEach(function(c){
      if(c.archived) return;
      if(s.period!=='all' && !APP.inScope(c.createdAt||'')) return;
      var st=APP.customerState(c);
      rows.push({t:c.name||'', s:(st.contracts.length+' عقد')+(c.phone?(' · '+APP.ltrNum(c.phone)):''), v:st.balance, cid:c.id,
                 note:(st.overdueAmt>0.5?('متأخر '+APP.money(st.overdueAmt)):'منتظم')});
    });
    rows.sort(function(a,b){ return b.v-a.v; });
  } else if(kind==='cons'){
    (APP.db.contracts||[]).forEach(function(k){
      if(!APP.inScope(APP.regDateOf(k))) return;
      var ks=APP.contractState(k), c=APP.customerOf(k.customerId)||{};
      rows.push({t:c.name||'', s:(k.item||'عقد')+' · '+APP.fmtDate(APP.regDateOf(k)), v:ks.total, cid:c.id, k:k,
                 note:(k.cancelled?'ملغي':('متبقي '+APP.money(ks.balance)))});
    });
    rows.sort(function(a,b){ return a.s<b.s?-1:(a.s>b.s?1:0); });
  } else if(kind==='late'){
    (APP.db.customers||[]).forEach(function(c){
      var st=APP.customerState(c);
      if(st.overdueAmt<=0.005) return;
      rows.push({t:c.name||'', s:(st.overdueCount+' قسط · أقدم تأخير '+(st.lateDays||0)+' يوم'), v:st.overdueAmt, cid:c.id,
                 note:st.next?('القسط الجاي '+APP.fmtDate(st.next)):'—'});
    });
    rows.sort(function(a,b){ return b.v-a.v; });
  }
  return rows;
};
APP.VIEWS.kpiDetail=function(kind){
  var s=APP.repScope(), rows=APP.kpiRows(kind);
  var titles={bal:'العقود اللي عليها متبقي',cust:'العملاء في الفترة',cons:'عقود '+s.label,late:'العملاء المتأخرين'};
  var tot=0; rows.forEach(function(r){ tot=APP.round2(tot+r.v); });
  var h=APP.header({back:'APP.go(\'#/repgroup/customers\')', title:titles[kind]||'التفاصيل', sub:rows.length+' سجل · '+APP.money(tot)});
  h+='<div class="scroll">';
  h+=APP.reportStrip(s.label, s.filterLabel||'');
  if(!rows.length) h+='<div class="card"><div class="empty">مفيش سجلات في الفترة دي</div></div>';
  else h+='<div class="card">'+rows.map(function(r){
    return '<button class="row" onclick="APP.go(\'#/customer/'+(r.cid||'')+'\')"><div class="av">'+APP.PERSON+'</div>'+
      '<div style="flex:1;min-width:0"><div class="nm">'+APP.esc(r.t)+'</div><div class="meta">'+APP.esc(r.s)+'</div></div>'+
      '<div class="end"><div class="amt">'+APP.money(r.v)+'</div><div class="meta">'+APP.esc(r.note||'')+'</div></div></button>';
  }).join('')+'</div>';
  h+='<div style="font-size:10.5px;color:#8A968D;margin:8px 3px;line-height:1.8">نفس فلاتر الفترة والفلتر اللي في شاشة العملاء. الأرقام بتتحسب من نفس محرك كارت العقد.</div>';
  h+='<div style="height:14px"></div></div>';
  APP.render(h,'reports');
};

/* ================= البحث الشامل ================= */
APP.VIEWS.search=function(){
  var q=APP._sq||'';
  var h=APP.header({back:'APP.go(\'#/home\')', title:'البحث', sub:'عميل · تليفون · عقد · مساهم · دفعة', nosearch:true});
  h+='<div class="scroll">';
  h+='<div class="search" style="margin-top:2px"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#9AA69D" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>'+
     '<input id="sq" placeholder="اكتب اسم، تليفون، رقم عقد، مساهم، أو مبلغ" value="'+APP.esc(q)+'" oninput="APP.searchType(this.value)"></div>';
  h+='<div id="sq-res">'+APP.searchResultsHtml()+'</div>';
  h+='<div style="height:14px"></div></div>';
  APP.render(h,null);
  try{ var el=document.getElementById('sq'); if(el && !q) el.focus(); }catch(e){}
};
APP.searchType=function(v){
  APP._sq=v;
  var el=document.getElementById('sq-res');
  if(el) el.innerHTML=APP.searchResultsHtml();
};
APP.searchResultsHtml=function(){
  var q=(APP._sq||'').trim();
  if(!q) return '<div class="card"><div class="empty">اكتب حاجة: اسم عميل، رقم تليفون، رقم عقد، اسم مساهم، أو مبلغ دفعة.<br>النتايج بتتجمّع بالنوع، والضغط على أي نتيجة بيفتح السجل.</div></div>';
  var qd=q.replace(/[^0-9]/g,'');
  var h='', tot=0;

  var cust=(APP.db.customers||[]).filter(function(c){ return APP.nameMatch(c.name,c.phone,q); }).slice(0,8);
  tot+=cust.length;
  if(cust.length){
    h+='<div class="lbl2">العملاء ('+cust.length+')</div><div class="card">'+cust.map(function(c){
      var st=APP.customerState(c);
      return '<button class="row" onclick="APP.go(\'#/customer/'+c.id+'\')"><div class="av">'+APP.PERSON+'</div>'+
        '<div style="flex:1;min-width:0"><div class="nm">'+APP.esc(c.name)+'</div><div class="meta">'+APP.esc(c.phone?APP.ltrNum(c.phone):'من غير تليفون')+' · '+st.contracts.length+' عقد</div></div>'+
        '<div class="end"><div class="amt">'+APP.money(st.balance)+'</div>'+(st.overdueAmt>0.5?'<span class="chip r">متأخر</span>':'<span class="chip n">منتظم</span>')+'</div></button>';
    }).join('')+'</div>';
  }

  var cons=[];
  (APP.db.contracts||[]).forEach(function(k){
    if(cons.length>=8) return;
    var c=APP.customerOf(k.customerId)||{};
    var tail=String(k.id||'').slice(-6);
    var hit=false;
    if(qd && tail.indexOf(qd)>=0) hit=true;
    if(!hit && APP.arNorm(k.item||'').indexOf(APP.arNorm(q))>=0) hit=true;
    if(!hit && APP.arNorm(c.name||'').indexOf(APP.arNorm(q))>=0) hit=true;
    if(hit) cons.push({k:k, c:c, tail:tail});
  });
  tot+=cons.length;
  if(cons.length){
    h+='<div class="lbl2">العقود ('+cons.length+')</div><div class="card">'+cons.map(function(x){
      var ks=APP.contractState(x.k);
      return '<button class="row" onclick="APP.go(\'#/customer/'+x.k.customerId+'\')"><div class="av"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1B6B3A" stroke-width="1.8"><path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/></svg></div>'+
        '<div style="flex:1;min-width:0"><div class="nm">عقد #'+APP.esc(x.tail)+' · '+APP.esc(x.c.name||'')+'</div><div class="meta">'+APP.esc(x.k.item||'')+' · بداية '+APP.fmtDate(x.k.date)+' · متبقي '+APP.money(ks.balance)+'</div></div>'+
        '<div class="end"><span class="chip n">فتح السجل</span></div></button>';
    }).join('')+'</div>';
  }

  var prt=APP.realPartners().filter(function(p){ return APP.arNorm(p.name).indexOf(APP.arNorm(q))>=0; }).slice(0,8);
  tot+=prt.length;
  if(prt.length){
    h+='<div class="lbl2">المساهمين ('+prt.length+')</div><div class="card">'+prt.map(function(p){
      return '<button class="row" onclick="APP.go(\'#/partners\')"><div class="av"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1B6B3A" stroke-width="1.8"><path d="M12 3v18M8 7h8M8 17h8"/></svg></div>'+
        '<div style="flex:1;min-width:0"><div class="nm">'+APP.esc(p.name)+'</div><div class="meta">مبلغ '+APP.money(+p.amount||0)+(p.amountDate?' · من '+APP.fmtDate(p.amountDate):'')+'</div></div>'+
        '<div class="end"><span class="chip n">فتح السجل</span></div></button>';
    }).join('')+'</div>';
  }

  var pays=[];
  (APP.db.payments||[]).slice().sort(function(a,b){ return String(b.date||'')<String(a.date||'')?1:-1; }).forEach(function(p){
    if(pays.length>=8) return;
    var k=(APP.db.contracts||[]).filter(function(x){ return x.id===p.contractId; })[0];
    var c=k?APP.customerOf(k.customerId):null;
    var nm=c?c.name:'';
    var hit=APP.arNorm(nm).indexOf(APP.arNorm(q))>=0 || APP.arNorm(p.note||'').indexOf(APP.arNorm(q))>=0 || (qd && String(APP.round2(+p.amount||0)).indexOf(qd)>=0);
    if(hit) pays.push({p:p, c:c, k:k});
  });
  tot+=pays.length;
  if(pays.length){
    h+='<div class="lbl2">الدفعات ('+pays.length+')</div><div class="card">'+pays.map(function(x){
      return '<button class="row" onclick="APP.openSearchPayment(\''+((x.c&&x.c.id)||'')+'\',\''+APP.esc(x.c?x.c.name:'').replace(/'/g,'')+'\')"><div class="av"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1B6B3A" stroke-width="1.8"><path d="M2.5 6h19v12h-19zM12 12a2.6 2.6 0 1 0 0 .1"/></svg></div>'+
        '<div style="flex:1;min-width:0"><div class="nm">'+APP.fmtDate(x.p.date)+' · '+APP.money(+x.p.amount||0)+'</div><div class="meta">'+APP.esc(x.c?x.c.name:'')+' · '+APP.esc(x.p.method||'كاش')+(x.p.note?' · '+APP.esc(x.p.note):'')+'</div></div>'+
        '<div class="end"><span class="chip n">فتح السجل</span></div></button>';
    }).join('')+'</div>';
  }

  if(!tot) return '<div class="card"><div class="empty">مفيش نتيجة لـ «'+APP.esc(q)+'» — جرّب اسم أقصر أو جزء من رقم التليفون.</div></div>';
  return h;
};
/* فتح الدفعة: سجل الدفعات مفلتر على صاحبها */
APP.openSearchPayment=function(cid, name){
  if(cid){ APP.go('#/statement/'+cid); return; }
  APP._payQ=name||'';
  APP.go('#/payments');
};

})();
