/* Al-Taysir — إيداعات المساهمين: مبلغ وتاريخ وملاحظة، والنسبة بتتغيّر من تاريخ الإيداع */
(function(){
'use strict';
var APP=window.APP;

/* نسبة المساهم من الربح في تاريخ معيّن — بنفس طريقة الشاشة (بعد نصيب الإدارة) */
APP.pctAt=function(pid, date, extra){
  var total=0, mine=0;
  APP.realPartners().forEach(function(p){
    var c=APP.partnerCapitalAt(p, date);
    if(p.id===pid) c=APP.round2(c+(+extra||0));
    total=APP.round2(total+c);
    if(p.id===pid) mine=c;
  });
  return {pct:(total>0? APP.round2(mine/total*(100-APP.adminPct())) : 0), total:total, mine:mine};
};

/* ---------- قايمة الإيداعات ---------- */
APP.depositsList=function(){
  return (APP.db.deposits||[]).slice().sort(function(a,b){
    return (a.date||'')<(b.date||'') ? 1 : ((a.date||'')>(b.date||'') ? -1 : 0);
  });
};
APP.depositSectionHtml=function(){
  var list=APP.depositsList();
  var h='<div class="sectionhead"><h2>إيداعات المساهمين</h2><span style="font-size:11px;color:#6B7A70">'+
        (list.length? (list.length+' إيداع · '+APP.money(APP.round2(list.reduce(function(a,d){ return a+(+d.amount||0); },0)))) : 'مفيش')+
        '</span></div>';
  if(!list.length){
    h+='<div class="card"><div class="empty">مفيش إيداعات مسجلة — لو مساهم زوّد فلوس سجّلها هنا بتاريخها، ونسبته بتتغيّر من التاريخ ده</div></div>';
  } else {
    h+='<div class="card">'+list.map(function(d){
      var p=APP.partnerOfId(d.partnerId);
      var after=APP.pctAt(d.partnerId, d.date, 0);
      return '<div class="row" onclick="APP.editDeposit(\''+d.id+'\')"><div class="av">'+APP.PERSON+'</div>'+
        '<div><div class="nm">'+APP.esc(p?p.name:'(مساهم محذوف)')+'</div>'+
        '<div class="meta">'+APP.fmtDate(d.date)+(d.note?(' · '+APP.esc(d.note)):'')+'</div>'+
        '<div class="meta" style="margin-top:3px;color:#1B6B3A">بقى مبلغه '+APP.money(APP.partnerCapitalAt(p||{}, d.date))+
          ' · نسبته من التاريخ ده '+APP.pctHtml(after.pct)+'</div></div>'+
        '<div class="end"><div class="amt">'+APP.money(d.amount)+'</div></div></div>';
    }).join('')+'</div>';
  }
  h+='<button class="btn ghost" onclick="APP.editDeposit(null)">تسجيل إيداع لمساهم</button>';
  h+='<div style="font-size:10.5px;color:#8A968D;margin:8px 3px;line-height:1.8">الإيداع بيرفع مبلغ المساهم من تاريخه، ونسبته بتتغيّر من نفس اليوم. الربح اللي اتحقق قبل التاريخ بيتقسم بالنسبة القديمة، واللي بعده بالجديدة — يوم بيوم، من غير أثر رجعي.</div>';
  return h;
};

/* ---------- نموذج الإيداع ---------- */
APP.editDeposit=function(id, presetPartnerId, backHash){
  APP.ensureDeposits(); APP.ensurePartners();
  var d=id? (APP.db.deposits||[]).filter(function(x){ return x.id===id; })[0] : null;
  var partners=APP.realPartners();
  if(!partners.length){ APP.toast('سجّل مساهم الأول'); return; }
  APP._dpBack=backHash||null;
  var preId=d? d.partnerId : (presetPartnerId||partners[0].id);
  var ov=document.createElement('div'); ov.id='overlay';
  ov.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>'+(d?'تعديل إيداع':'إيداع لمساهم')+'</h1></div><div class="scroll">'+
    '<div class="inp"><label>المساهم</label><select id="dp-partner" onchange="APP.dpHint()">'+
      partners.map(function(p){
        return '<option value="'+APP.esc(p.id)+'"'+(preId===p.id?' selected':'')+'>'+APP.esc(p.name)+'</option>';
      }).join('')+'</select></div>'+
    '<div class="inp"><label>المبلغ</label><input type="number" id="dp-amount" value="'+(d?(+d.amount||0):'')+'" placeholder="0" oninput="APP.dpHint()"></div>'+
    '<div class="inp"><label>تاريخ الإيداع</label><input type="date" id="dp-date" value="'+APP.esc(d?d.date:APP.today())+'" onchange="APP.dpHint()"></div>'+
    '<div class="inp"><label>ملاحظة</label><input id="dp-note" value="'+APP.esc(d?(d.note||''):'')+'" placeholder="اختياري — مثلاً: زيادة رأس مال"></div>'+
    '<div id="dp-hint" style="font-size:11px;color:#6B7A70;margin:-2px 2px 12px;line-height:1.9"></div>'+
    '<button class="btn" onclick="APP.saveDeposit(\''+(d?d.id:'')+'\')">حفظ</button>'+
    (d?'<button class="btn ghost" onclick="APP.delDeposit(\''+d.id+'\')">حذف</button>':'')+
    '<button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button></div></div>';
  document.body.appendChild(ov);
  APP.dpHint();
};

APP.dpHint=function(){
  var el=document.getElementById('dp-hint');
  if(!el) return;
  var pid=(document.getElementById('dp-partner')||{}).value;
  var amt=+(document.getElementById('dp-amount')||{}).value||0;
  var date=(document.getElementById('dp-date')||{}).value;
  var p=APP.partnerOfId(pid);
  if(!p){ el.textContent=''; return; }
  var before=APP.pctAt(pid, date, 0);
  var after=APP.pctAt(pid, date, amt);
  var cur=APP.partnerAmount(p);
  var txt='مبلغه الحالي '+APP.money(cur)+' · نسبته الحالية '+APP.pctHtml(APP.pctAt(pid, APP.today(), 0).pct)+
    '<br>من '+APP.fmtDate(date)+': مبلغه '+APP.money(APP.round2(before.mine+amt))+' ونسبته '+APP.pctHtml(after.pct)+
    ' (كانت '+APP.pctHtml(before.pct)+')';
  if(amt<=0) txt='مبلغه الحالي '+APP.money(cur)+' · نسبته الحالية '+APP.pctHtml(APP.pctAt(pid, APP.today(), 0).pct)+'<br>اكتب المبلغ والتاريخ عشان تشوف النسبة الجديدة.';
  el.innerHTML=txt;
};

APP.saveDeposit=function(id){
  APP.ensureDeposits();
  var pid=(document.getElementById('dp-partner')||{}).value||'';
  var amt=APP.round2(+(document.getElementById('dp-amount')||{}).value||0);
  var date=(document.getElementById('dp-date')||{}).value||'';
  var note=((document.getElementById('dp-note')||{}).value||'').trim();
  if(!pid){ APP.toast('اختار المساهم'); return; }
  if(!(amt>0)){ APP.toast('اكتب مبلغ الإيداع'); return; }
  if(!date){ APP.toast('اختار تاريخ الإيداع'); return; }
  var cur=id? (APP.db.deposits||[]).filter(function(x){ return x.id===id; })[0] : null;
  if(cur){
    cur.partnerId=pid; cur.amount=amt; cur.date=date; cur.note=note; cur.updatedAt=new Date().toISOString();
  } else {
    APP.db.deposits.push({id:APP.uid('d'), partnerId:pid, amount:amt, date:date, note:note, createdAt:new Date().toISOString()});
  }
  APP.save();
  if(APP.audit) APP.audit(cur?'تعديل إيداع مساهم':'إيداع مساهم',
    (APP.partnerOfId(pid)||{}).name+' · '+APP.money(amt)+' · '+APP.fmtDate(date)+(note?(' · '+note):''));
  var back=APP._dpBack; APP._dpBack=null;
  APP.closeOverlay();
  APP.toast('اتحفظ الإيداع — نسبته بتتغيّر من '+APP.fmtDate(date));
  if(back) APP.go(back); else APP.VIEWS.partners();
};

APP.delDeposit=function(id){
  var d=(APP.db.deposits||[]).filter(function(x){ return x.id===id; })[0];
  if(!d) return;
  var p=APP.partnerOfId(d.partnerId);
  if(!window.confirm('حذف إيداع '+(p?p.name:'')+' بمبلغ '+APP.money(d.amount)+' بتاريخ '+APP.fmtDate(d.date)+'؟ النسبة هترجع زي ما كانت قبله.')) return;
  APP.db.deposits=(APP.db.deposits||[]).filter(function(x){ return x.id!==id; });
  APP.save();
  if(APP.audit) APP.audit('حذف إيداع مساهم', (p?p.name:'')+' · '+APP.money(d.amount)+' · '+APP.fmtDate(d.date));
  var back=APP._dpBack; APP._dpBack=null;
  APP.closeOverlay();
  APP.toast('اتحذف الإيداع');
  if(back) APP.go(back); else APP.VIEWS.partners();
};


/* ================= ديالوج تأكيد جوه التطبيق ================= */
/* بديل confirm() بتاع المتصفح: عنوان عربي واضح بدل «تعرض الصفحة في file:///» */
APP.askBox=function(title, msg, onYes, yesText, noText){
  var old=document.getElementById('askbox'); if(old) old.remove();
  var d=document.createElement('div'); d.id='askbox';
  d.innerHTML='<div class="overlay" style="z-index:9999">'+
    '<div class="topbar"><button class="iconbtn" onclick="APP.askClose()">'+APP.BACK+'</button><h1>'+APP.esc(title)+'</h1></div>'+
    '<div class="scroll">'+
      '<div class="card" style="padding:13px 14px"><div style="font-size:12.5px;line-height:1.95;color:#3E4C43;white-space:pre-wrap">'+APP.esc(msg)+'</div></div>'+
      '<button class="btn" id="ask-yes">'+APP.esc(yesText||'أكمل')+'</button>'+
      '<button class="btn ghost" id="ask-no">'+APP.esc(noText||'إلغاء')+'</button>'+
      '<div style="height:14px"></div></div></div>';
  document.body.appendChild(d);
  APP._askCb=onYes||null;
  var y=document.getElementById('ask-yes'), n=document.getElementById('ask-no');
  if(y) y.onclick=function(){ var cb=APP._askCb; APP.askClose(); if(cb) cb(); };
  if(n) n.onclick=function(){ APP.askClose(); };
  return d;
};
APP.askClose=function(){
  var d=document.getElementById('askbox'); if(d && d.parentNode) d.parentNode.removeChild(d);
  APP._askCb=null;
};

/* ================= كارت المساهم — تفصيل سريع لسنة ================= */
/* كل الأرقام من نفس محرك التوزيع: نصيبه = مجموع شرائح الربح المحصل بنسبته في تاريخ كل دفعة */
APP.partnerYearData=function(id, Y){
  Y=+Y||APP.yearOf(APP.today());
  var r=APP.periodRange(Y,0);
  var p=APP.partnerOfId(id);
  var st=APP.periodStats(r.from, r.to);
  var sp=APP.partnerSplitRows(r.from, r.to);
  var row=sp.rows.filter(function(x){ return !x.isMgmt && x.id===id; })[0];
  var deps=APP.depositsOf(id).filter(function(d){ return d.date>=r.from && d.date<=r.to; });
  var wds=(APP.db.withdrawals||[]).filter(function(w){ return w.partnerId===id && w.date && w.date>=r.from && w.date<=r.to; })
    .sort(function(a,b){ return (a.date||'')<(b.date||'')?1:-1; });
  var depsAll=APP.depositsOf(id);
  /* نصيبه في كل فترة: نفس طريقة الحساب (نسبة رأس ماله في الفترة من إجمالي الموجودين) */
  var segs=(sp.segments||[]).map(function(sg){
    var caps={}, tot=0;
    APP.realPartners().forEach(function(pp){
      var from0=(pp.amountDate && pp.amountDate>sg.from)? pp.amountDate : sg.from;
      var to0=(pp.endDate && pp.endDate<sg.to)? pp.endDate : sg.to;
      if(!(from0<=sg.from && sg.from<=to0)) return;
      var c=APP.partnerCapitalAt(pp, sg.from);
      if(c<=0) return;
      caps[pp.id]=c; tot=APP.round2(tot+c);
    });
    var mine=caps[id]||0;
    return {from:sg.from, to:sg.to, realized:sg.realized, pool:sg.pool,
            cap:mine, capAll:tot, pct:(tot>0? APP.round2(mine/tot*(100-APP.adminPct())) : 0),
            share:(tot>0? APP.round2(sg.pool*(mine/tot)) : 0)};
  });
  /* الفترات اللي كان فيها المساهم بس، وبندمج المتجاور اللي بنفس المبلغ والنسبة */
  segs=segs.filter(function(x){ return x.cap>0.005; });
  var merged=[];
  segs.forEach(function(x){
    var last=merged[merged.length-1];
    if(last && Math.abs(last.cap-x.cap)<0.005 && Math.abs(last.pct-x.pct)<0.005){
      last.to=x.to; last.share=APP.round2(last.share+x.share); last.realized=APP.round2(last.realized+x.realized);
      last.pool=APP.round2(last.pool+x.pool); last.capAll=x.capAll;
    } else merged.push({from:x.from,to:x.to,realized:x.realized,pool:x.pool,cap:x.cap,capAll:x.capAll,pct:x.pct,share:x.share});
  });
  segs=merged;
  var effPct=((sp.pool||0)>0.005)? APP.round2((row? row.share : 0)/(sp.pool)*100) : 0;
  var wdS=(APP.wdSplitTotals? APP.wdSplitTotals(id, r.from, r.to) : {profit:0,capital:0});
  return {Y:Y, from:r.from, to:r.to, label:r.label, p:p, st:st, sp:sp, row:row||null, effPct:effPct,
          joined:(p&&p.amountDate)? p.amountDate : '',
          share:row? APP.round2(row.share) : 0, pct:row? row.pct : 0,
          withdrawn:APP.round2(wds.reduce(function(a,w){ return a+(+w.amount||0); },0)),
          wdProfit:APP.round2(wdS.profit||0), wdCapital:APP.round2(wdS.capital||0),
          withdrawnAll:row? APP.round2(row.withdrawnAll||0) : 0,
          deps:deps, depsAll:depsAll,
          depsSum:APP.round2(deps.reduce(function(a,d){ return a+(+d.amount||0); },0)),
          amount:(p? APP.partnerAmount(p) : 0), amountStart:(p? APP.partnerCapitalAt(p, r.from) : 0),
          wds:wds, segs:segs};
};
APP.partnerCardDoc=function(id, Y){
  var d=APP.partnerYearData(id, Y);
  var rows=[
    ['مبلغه (رأس المال)', APP.money(d.amount)],
    [(d.amountStart>0.005)? ('مبلغه في '+APP.fmtDate(d.from)) : (d.joined? ('دخل الشركة في '+APP.fmtDate(d.joined)) : 'مبلغه من بداية السنة'), APP.money(d.amountStart)],
    ['نسبته من الربح', APP.pctFmt(d.pct)+'%'],
    ['الربح المحصل في '+d.Y, APP.money(d.st.realized)],
    ['المصروفات', APP.money(d.st.expenses)],
    ['صافي الربح', APP.money(APP.round2(d.st.realized-d.st.expenses))],
    ['نصيب إدارة الشركة ('+APP.pctFmt(APP.adminPct())+'%)', APP.money(d.sp.mgmt||0)],
    ['الباقي للمساهمين', APP.money(d.sp.pool||0)],
    ['نصيبه من الربح المحصل ('+APP.pctFmt(d.effPct)+'% من الباقي)', APP.money(d.share)],
    ['إيداعاته في '+d.Y, APP.money(d.depsSum)],
    ['مسحوباته في '+d.Y, APP.money(d.withdrawn)],
    ['منها من نصيب الربح', APP.money(d.wdProfit||0)],
    ['ومنها من رأس المال', APP.money(d.wdCapital||0)],
    ['الصافي اللي ليه', APP.money(APP.round2(d.share-d.withdrawn))]
  ];
  if((d.segs||[]).length>1){
    rows.push(['· الفترات ·','']);
    d.segs.forEach(function(s){
      rows.push([APP.fmtDate(s.from)+' — '+APP.fmtDate(s.to)+' · مبلغه '+APP.money(s.cap)+' · نسبته '+APP.pctFmt(s.pct)+'%', APP.money(s.share)]);
    });
  }
  if(d.deps.length){
    rows.push(['· إيداعاته في '+d.Y+' ·','']);
    d.deps.forEach(function(x){ rows.push([APP.fmtDate(x.date)+(x.note?(' · '+x.note):''), APP.money(x.amount)]); });
  }
  if(d.wds.length){
    rows.push(['· مسحوباته في '+d.Y+' ·','']);
    d.wds.forEach(function(w){ rows.push([APP.fmtDate(w.date)+(w.note?(' · '+w.note):''), APP.money(w.amount)]); });
  }
  return {width:1100, title:'المساهم '+((d.p&&d.p.name)||'')+' — '+d.label,
    meta:[['السنة', String(d.Y)], ['نصيبه من الربح المحصل', APP.money(d.share)], ['نسبته', APP.pctFmt(d.pct)+'%']],
    table:{cols:[{h:'البند',w:1.9,num:false},{h:'المبلغ',w:1.1,num:true}], rows:rows},
    totals:[['نصيبه من الربح المحصل', d.share], ['الصافي اللي ليه', APP.round2(d.share-d.withdrawn)]],
    note:'نصيبه = مجموع شرائح الربح المحصل، كل دفعة بنسبة رأس ماله في تاريخها. الإيداع بيغيّر النسبة من تاريخه، والمسحوبات بتتخصم من النصيب.'};
};
APP.VIEWS.partnerCard=function(id, Y){
  APP.ensurePartners();
  var d=APP.partnerYearData(id, Y);
  var p=d.p;
  var curY=APP.yearOf(APP.today());
  var h=APP.header({back:'APP.go(\'#/partners\')', title:p?p.name:'مساهم', sub:d.label});
  h+='<div class="scroll">';
  /* تنقّل بالسنين */
  h+='<div class="methods" style="margin:2px 0 10px">'+
     '<button class="m" onclick="APP.go(\'#/partner/'+id+'/'+(d.Y-1)+'\')">‹ '+(d.Y-1)+'</button>'+
     '<button class="m '+(d.Y===curY?'on':'')+'" onclick="APP.go(\'#/partner/'+id+'/'+curY+'\')">'+curY+'</button>'+
     '<button class="m" onclick="APP.go(\'#/partner/'+id+'/'+(d.Y+1)+'\')">'+(d.Y+1)+' ›</button>'+
     '</div>';
  /* الرقم اللي يهم: نصيبه هو من الربح المحصل */
  h+='<div class="hero" style="margin-bottom:10px"><div class="l">نصيبه من الربح المحصل في '+d.Y+'</div>'+
     '<div class="v">'+APP.money(d.share)+'</div>'+
     '<div class="s">من الربح المحصل '+APP.money(d.st.realized)+' بعد المصروفات · '+
       (d.joined? ('دخل الشركة '+APP.fmtDate(d.joined)) : 'من بداية السنة')+'</div></div>';
  h+='<div class="grid">'+
     '<div class="kpi"><div class="lbl">مبلغه (رأس المال)</div><div class="val">'+APP.money(d.amount)+'</div><div class="note">'+
       ((d.amountStart>0.005)? ('في '+APP.fmtDate(d.from)+': '+APP.money(d.amountStart)) : (d.joined? ('دخل الشركة '+APP.fmtDate(d.joined)) : 'من بداية السنة'))+'</div></div>'+
     '<div class="kpi gold"><div class="lbl">نسبته من الربح</div><div class="val">'+APP.pctHtml(d.pct)+'</div><div class="note">النسبة الحالية</div></div>'+
     '<div class="kpi green"><div class="lbl">إيداعاته في '+d.Y+'</div><div class="val">'+APP.money(d.depsSum)+'</div><div class="note">'+d.deps.length+' إيداع</div></div>'+
     '<div class="kpi"><div class="lbl">مسحوباته في '+d.Y+'</div><div class="val">'+APP.money(d.withdrawn)+'</div><div class="note">'+d.wds.length+' سحب · من الربح '+APP.money(d.wdProfit||0)+' · من رأس المال '+APP.money(d.wdCapital||0)+'</div></div>'+
     '</div>';
  h+='<div class="card" style="padding:12px 13px"><div class="nm">الصافي اللي ليه في '+d.Y+'</div>'+
     '<div style="display:flex;align-items:baseline;gap:8px;margin-top:6px"><div style="font-size:24px;font-weight:800;color:#1B6B3A">'+APP.money(APP.round2(d.share-d.withdrawn))+'</div>'+
     '<div class="meta">= نصيبه '+APP.money(d.share)+' − مسحوباته '+APP.money(d.withdrawn)+'</div></div></div>';
  /* من فين الرقم */
  h+='<div class="sectionhead"><h2>من فين الرقم ده</h2></div>';
  h+='<div class="card" style="padding:0"><table><tbody>'+
     [[ 'الربح المحصل في '+d.Y, APP.money(d.st.realized) ],
      [ 'المصروفات', APP.money(d.st.expenses) ],
      [ 'صافي الربح', APP.money(APP.round2(d.st.realized-d.st.expenses)) ],
      [ 'نصيب إدارة الشركة ('+APP.pctFmt(APP.adminPct())+'%)', APP.money(d.sp.mgmt||0) ],
      [ 'الباقي للمساهمين', APP.money(d.sp.pool||0) ],
      [ 'نصيبه هو ('+APP.pctFmt(d.effPct)+'% من الباقي للمساهمين)', APP.money(d.share) ]].map(function(r,i,arr){
        var last=(i===arr.length-1);
        return '<tr'+(last?' style="background:#F2F8F3"':'')+'><td'+(last?' style="font-weight:800"':'')+'>'+r[0]+'</td>'+
          '<td class="num"'+(last?' style="font-weight:800;color:#1B6B3A"':'')+'>'+r[1]+'</td></tr>';
      }).join('')+'</tbody></table></div>';
  /* الفترات */
  if((d.segs||[]).length>1){
    h+='<div class="sectionhead"><h2>إزاي نسبته اتغيّرت</h2></div>';
    h+='<div class="card">'+d.segs.map(function(s){
      return '<div class="row" style="pointer-events:none"><div class="av">'+APP.PERSON+'</div>'+
        '<div><div class="nm">'+APP.fmtDate(s.from)+' — '+APP.fmtDate(s.to)+'</div>'+
        '<div class="meta">مبلغه '+APP.money(s.cap)+' من '+APP.money(s.capAll)+' · نسبته '+APP.pctHtml(s.pct)+'</div></div>'+
        '<div class="end"><div class="amt">'+APP.money(s.share)+'</div></div></div>';
    }).join('')+'</div>';
  }
  /* إيداعاته */
  h+='<div class="sectionhead"><h2>إيداعاته</h2><span style="font-size:11px;color:#6B7A70">'+d.depsAll.length+' إيداع · '+APP.money(APP.round2(d.depsAll.reduce(function(a,x){ return a+(+x.amount||0); },0)))+'</span></div>';
  if(!d.depsAll.length) h+='<div class="card"><div class="empty">مفيش إيداعات — مبلغه الأساسي '+APP.money(d.amount)+'</div></div>';
  else h+='<div class="card">'+d.depsAll.map(function(x){
    return '<div class="row" onclick="APP.editDeposit(\''+x.id+'\',null,\'#/partner/'+id+'/'+d.Y+'\')"><div class="av">'+APP.PERSON+'</div>'+
      '<div><div class="nm">'+APP.fmtDate(x.date)+'</div><div class="meta">'+(x.note?APP.esc(x.note):'إيداع')+'</div></div>'+
      '<div class="end"><div class="amt">'+APP.money(x.amount)+'</div></div></div>';
  }).join('')+'</div>';
  h+='<button class="btn ghost" onclick="APP.editDeposit(null,\''+id+'\',\'#/partner/'+id+'/'+d.Y+'\')">تسجيل إيداع</button>';
  /* مسحوباته */
  h+='<div class="sectionhead"><h2>مسحوباته في '+d.Y+'</h2></div>';
  if(!d.wds.length) h+='<div class="card"><div class="empty">مفيش مسحوبات في '+d.Y+'</div></div>';
  else h+='<div class="card">'+d.wds.map(function(w){
    return '<div class="row" onclick="APP.editWithdrawal(\''+w.id+'\',null,\'#/partner/'+id+'/'+d.Y+'\')"><div class="av">'+APP.PERSON+'</div>'+
      '<div><div class="nm">'+APP.fmtDate(w.date)+'</div><div class="meta">'+(w.note?APP.esc(w.note):'سحب')+'</div></div>'+
      '<div class="end"><div class="amt">'+APP.money(w.amount)+'</div></div></div>';
  }).join('')+'</div>';
  h+='<div class="doc-pair" style="display:flex;gap:8px;margin:12px 0 4px">'+
     '<button class="btn ghost" style="flex:1" onclick="APP.printDocImage(APP.partnerCardDoc(\''+id+'\','+d.Y+'))">طباعة كصورة</button>'+
     '<button class="btn" style="flex:1" onclick="APP.shareDocImage(APP.partnerCardDoc(\''+id+'\','+d.Y+'))">إرسال كصورة</button></div>';
  h+='<div style="height:14px"></div></div>';
  APP.render(h,null);
};
})();
