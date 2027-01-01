/* Al-Taysir — مسحوبات المساهمين (بند المصروفات الوحيد) */
(function(){
'use strict';
var APP=window.APP;

APP.ensureWithdrawals=function(){ if(!APP.db.withdrawals) APP.db.withdrawals=[]; };
/* مالك السحب: مساهم عادي، أو اسم من أسماء بند «الإدارة» (id = partnerId#memberId)، أو إدارة الشركة */
APP.wdOwner=function(id){
  id=String(id||'');
  if(id==='__mgmt__') return {pid:'__mgmt__', mid:null, partner:{id:'__mgmt__', name:'إدارة الشركة', amount:0, isMgmt:true}, member:null};
  var i=id.indexOf('#');
  if(i>0){
    var pid=id.slice(0,i), mid=id.slice(i+1);
    var pp=(APP.db.partners||[]).filter(function(x){ return x.id===pid; })[0]||null;
    var mm=(pp && APP.pMembers)? (APP.pMembers(pp).filter(function(x){ return x.id===mid; })[0]||null) : null;
    return {pid:pid, mid:mid, partner:pp, member:mm};
  }
  return {pid:id, mid:null, partner:(APP.db.partners||[]).filter(function(x){ return x.id===id; })[0]||null, member:null};
};
APP.partnerOfId=function(id){
  /* إدارة الشركة بقت ليها مسحوبات زي أي مساهم */
  var o=APP.wdOwner(id);
  if(o.partner && o.member) return {id:id, name:o.member.name, amount:APP.round2(+o.partner.amount||0),
                                    isMgmt:false, partnerId:o.partner.id, isMember:true, base:o.partner};
  return o.partner;
};

APP.withdrawalsList=function(){
  APP.ensureWithdrawals();
  return (APP.db.withdrawals||[]).slice().sort(function(a,b){
    var x=String(a.date||''), y=String(b.date||'');
    if(x===y) return 0;
    return x<y?1:-1;
  });
};
APP.withdrawTotal=function(year){
  var t=0;
  (APP.db.withdrawals||[]).forEach(function(w){
    if(year!==undefined && year!==null && String(w.date||'').slice(0,4)!==String(year)) return;
    t=APP.round2(t+(+w.amount||0));
  });
  return t;
};
APP.withdrawByPartner=function(year){
  var m={};
  (APP.db.withdrawals||[]).forEach(function(w){
    if(year!==undefined && year!==null && String(w.date||'').slice(0,4)!==String(year)) return;
    m[w.partnerId]=APP.round2((m[w.partnerId]||0)+(+w.amount||0));
  });
  return m;
};

/* ---------- سقف السحب الشهري ----------
   سقف كل مساهم في الشهر = ٥٠٪ من نصيبه في الأرباح المحصّلة فعلًا في الشهر (مش المتوقعة)،
   شهر بشهر من غير ترحيل، والشهر اللي من غير تحصيل أو الخاسر سقفه صفر.
   اللي يعدّي السقف بيظهر تحذير قبل الحفظ، والزيادة بتتخصم من رأس ماله بعد التأكيد. */
APP.CAP_PCT=50;
APP.monthOf=function(d){ return String(d||'').slice(0,7); };
APP.monthEnd=function(ym){
  var y=+String(ym).slice(0,4), m=+String(ym).slice(5,7);
  return APP.iso(new Date(Date.UTC(y, m, 0)));
};
APP.monthLabel=function(d){
  var M=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  var ym=APP.monthOf(d); if(!ym) return '';
  return M[+ym.slice(5,7)-1]+' '+ym.slice(0,4);
};
APP.monthProfitShare=function(partnerId, date){
  var ym=APP.monthOf(date); if(!ym) return 0;
  var sp=APP.profitSplit(ym+'-01', APP.monthEnd(ym));
  if(partnerId==='__mgmt__') return APP.round2(sp.mgmt||0);
  var p=(sp.partners||[]).filter(function(x){ return x.id===partnerId; })[0];
  return p? APP.round2(p.share||0) : 0;
};
/* ربح الشهر المتوقع (للمقارنة بس — السقف بقى على المحصّل): مجموع (مبلغ كل قسط مستحق في الشهر × نسبة ربح عقده) — مش مربوط بالتحصيل */
APP.monthExpectedProfit=function(ym){
  if(!ym) return 0;
  var t=0;
  (APP.db.contracts||[]).forEach(function(k){
    var ks=APP.contractState(k);
    var profit=APP.round2((+ks.total||0)+(+k.deposit||0)-(+k.cash||0));
    var rate=(ks.total>0)? profit/ks.total : 0;
    if(!rate) return;
    (ks.sch||[]).forEach(function(it){
      if(APP.monthOf(it.due)!==ym) return;
      t=APP.round2(t+(+it.amount||0)*rate);
    });
  });
  return t;
};
/* ربح الشهر المتوقع بعد مصروفات نفس الشهر */
APP.monthExpectedBase=function(ym){
  if(!ym) return 0;
  var from=ym+'-01', to=APP.monthEnd(ym);
  var ex=(APP.db.expenses||[]).reduce(function(a,e){
    return (e.date && e.date>=from && e.date<=to) ? APP.round2(a+(+e.amount||0)) : a;
  },0);
  return APP.round2(APP.monthExpectedProfit(ym)-ex);
};
/* نصيب المساهم من ربح الشهر المتوقع بعد المصروفات: الإدارة الأول، والباقي على مبالغ المساهمين بنسبة أيامهم في الشهر */
APP.monthExpectedShare=function(partnerId, ym){
  var exp=APP.monthExpectedBase(ym);
  if(!(exp>0)) return 0;
  var own=APP.wdOwner(partnerId);
  if(own.mid && own.pid==='__mgmt__'){
    var cntM=(APP.adminMembers?APP.adminMembers().length:0)||1;
    return APP.round2(APP.monthExpectedShare('__mgmt__', ym)/cntM);
  }
  if(own.mid && own.partner){
    /* بند «الإدارة» بأسماء: النسبة بتتقسم بالتساوي على الأسماء */
    var cnt=(APP.pMembers?APP.pMembers(own.partner).length:0)||1;
    return APP.round2(APP.monthExpectedShare(own.pid, ym)/cnt);
  }
  if(partnerId==='__mgmt__') return APP.round2(exp*APP.adminPct()/100);
  var P=(APP.realPartners? APP.realPartners():[]);
  if(!P.length) return 0;
  var from=ym+'-01', to=APP.monthEnd(ym);
  var days=Math.round((APP.parse(to)-APP.parse(from))/86400000)+1;
  if(!(days>0)) return 0;
  /* نصيب الشهر بنسبة أيام وجود المساهم في الشهر (من تاريخ الدخول لتاريخ الخروج أو لآخر الشهر) */
  var tot=0, mine=0;
  P.forEach(function(p){
    var amt=APP.partnerAmount(p); if(amt<=0) return;
    var st=(p.amountDate && p.amountDate>from)? p.amountDate : from;
    var en=(p.endDate && p.endDate<to)? p.endDate : to;
    var d=(en>=st)? (Math.round((APP.parse(en)-APP.parse(st))/86400000)+1) : 0;
    if(!(d>0)) return;
    /* رأس المال يوم بيوم: الإيداع اللي في نص الشهر بياخد نسبته من تاريخه بس */
    var wt=APP.partnerCapWeight(p, from, to);
    tot=APP.round2(tot+wt);
    if(p.id===partnerId) mine=wt;
  });
  if(!(tot>0) || !(mine>0)) return 0;
  var pool=APP.round2(exp*(100-APP.adminPct())/100);
  return APP.round2(pool*(mine/tot));
};
/* إجمالي مسحوبات مالك (مساهم / اسم داخل بند / إدارة) مقسوم: من نصيب الربح ومن رأس المال —
   من الحركات زي ما هي مسجلة، من غير أي إعادة حساب */
APP.wdSplitTotals=function(partnerId, from, to){
  var o=APP.wdOwner(partnerId), t={profit:0, capital:0, total:0};
  (APP.db.withdrawals||[]).forEach(function(w){
    if(w.partnerId!==o.pid) return;
    if(o.mid && w.memberId!==o.mid) return;
    if(from && (!w.date || w.date<from)) return;
    if(to && (!w.date || w.date>to)) return;
    var sp=APP.wdSplit(w);
    t.profit=APP.round2(t.profit+sp.profit);
    t.capital=APP.round2(t.capital+sp.capital);
    t.total=APP.round2(t.total+sp.amount);
  });
  return t;
};
/* نصيب المساهم في ربح الشهر المحصّل فعلًا — بنفس محرك profitSplit اللي التقفيل السنوي بيستخدمه
   (شرائح على تواريخ الإيداع والدخول والخروج، والدفعات المحصّلة × نسبة ربح عقدها ناقص مصروفات الشهر).
   أسماء بند «الإدارة» بتاخد نصيب البند مقسوم عليهم بالتساوي. */
APP.monthCollectedShare=function(partnerId, date){
  var own=APP.wdOwner(partnerId);
  if(own.mid && own.pid==='__mgmt__'){
    var cntM=(APP.adminMembers?APP.adminMembers().length:0)||1;
    return APP.round2(APP.monthCollectedShare('__mgmt__', date)/cntM);
  }
  if(own.mid && own.partner){
    var cnt=(APP.pMembers?APP.pMembers(own.partner).length:0)||1;
    return APP.round2(APP.monthCollectedShare(own.pid, date)/cnt);
  }
  return APP.monthProfitShare(own.pid, date);
};
/* ربح الشهر المحصّل بعد مصروفاته — سالب يعني شهر خاسر (للرسائل والشاشات) */
APP.monthCollectedBase=function(date){
  var ym=APP.monthOf(date); if(!ym) return 0;
  var sp=APP.profitSplit(ym+'-01', APP.monthEnd(ym));
  return APP.round2(sp.base||0);
};
/* إجمالي المحصّل في الشهر (كل الدفعات بتاريخ داخل الشهر) — عشان نعرف الشهر فيه تحصيل ولا لسه */
APP.monthCollectedSum=function(date){
  var ym=APP.monthOf(date); if(!ym) return 0;
  var from=ym+'-01', to=APP.monthEnd(ym), t=0;
  var byId={}; (APP.db.contracts||[]).forEach(function(k){ byId[k.id]=k; });
  (APP.db.payments||[]).forEach(function(p){
    var k=byId[p.contractId]; if(!k) return;
    var regD=APP.regDateOf(k);
    if(!regD || regD>to) return;
    var d=p.date||regD;
    if(!d || d<from || d>to) return;
    t=APP.round2(t+(+p.amount||0));
  });
  return t;
};
/* وصف ربح الشهر المحصّل بالكلام — الخسارة بتتكتب بالرقم الموجب عشان اتجاه النص */
APP.monthBaseTxt=function(date){
  var b=APP.monthCollectedBase(date);
  return (b<-0.005)? ('خسارة الشهر المحصّل '+APP.money(-b)) : ('ربح الشهر المحصّل '+APP.money(b));
};
/* سقف الشهر = ٥٠٪ من نصيبه في الربح المحصّل فعلًا في الشهر.
   مفيش ترحيل بين الشهور، والشهر اللي محصّلش أو اللي خاسر سقفه صفر. */
APP.monthCap=function(partnerId, date){
  var sh=APP.monthCollectedShare(partnerId, date);
  var cap=APP.round2(sh*APP.CAP_PCT/100);
  return cap>0? cap : 0;
};
APP.monthWithdrawn=function(partnerId, date, exceptId){
  var ym=APP.monthOf(date), t=0, o=APP.wdOwner(partnerId);
  (APP.db.withdrawals||[]).forEach(function(w){
    if(w.partnerId!==o.pid) return;
    if(o.mid && w.memberId!==o.mid) return;
    if(exceptId && w.id===exceptId) return;
    if(APP.monthOf(w.date)!==ym) return;
    t=APP.round2(t+(+w.amount||0));
  });
  return t;
};
/* حالة السقف لسحب مبلغ (extra) في شهر: cap السقف · used المسحوب · left المتبقي · over الزيادة */
APP.capState=function(partnerId, date, extra, exceptId){
  var cap=APP.monthCap(partnerId,date), used=APP.monthWithdrawn(partnerId,date,exceptId);
  var left=APP.round2(cap-used);
  var over=APP.round2(used+(+extra||0)-cap);
  return {cap:cap, used:used, left:left, over:(over>0?over:0), month:APP.monthLabel(date)};
};

/* ---------- فحص مشاكل المساهمين (كارت أحمر على الرئيسية) ---------- */
APP.partnerIssues=function(){
  var out=[];
  try{
    var rows=APP.partnerRows()||[];
    var p=APP.profitTotals();
    var sumPct=0, sumShare=0;
    rows.forEach(function(r){ sumPct=APP.round2(sumPct+r.pct); sumShare=APP.round2(sumShare+r.share); });
    rows.forEach(function(r){
      if(r.withdrawn>r.share+0.005){
        var over=APP.round2(r.withdrawn-r.share);
        out.push({text:'مسحوبات '+r.name+' أكبر من نصيبه بـ '+APP.money(over)+' ج.م', route:'#/partners', settle:true, kind:'over'});
      }
    });
    var cap=(APP.db.withdrawals||[]).filter(function(w){ return APP.round2(w.fromCapital||0)>0.005; });
    if(cap.length){
      var tot=cap.reduce(function(a,w){ return APP.round2(a+APP.round2(w.fromCapital)); },0);
      var who={}; cap.forEach(function(w){ var pr=APP.partnerOfId(w.partnerId); who[pr?pr.name:'مساهم']=1; });
      out.push({text:'فيه سحب من رأس المال: '+APP.money(tot)+' ج.م ('+Object.keys(who).join(' · ')+')', route:'#/withdrawals', kind:'capital'});
      /* سلامة الخصم: سحب واحد في الشهر، والشهر لازم يكون عدّى السقف */
      var byKey={};
      cap.forEach(function(w){
        var k=w.partnerId+'|'+APP.monthOf(w.date);
        (byKey[k]=byKey[k]||[]).push(w);
      });
      Object.keys(byKey).forEach(function(k){
        var arr=byKey[k], pr=APP.partnerOfId(arr[0].partnerId), nm=pr?pr.name:'مساهم';
        var mon=APP.monthLabel(arr[0].date);
        if(arr.length>1){
          var tt=0; arr.forEach(function(w){ tt=APP.round2(tt+APP.round2(w.fromCapital)); });
          out.push({text:'أكتر من سحب من رأس المال لـ'+nm+' في '+mon+' ('+arr.length+' سحوبات · '+APP.money(tt)+' ج.م) — المسموح مرة واحدة في الشهر', route:'#/withdrawals', kind:'capital'});
        }
        var stK=APP.capState(arr[0].partnerId, arr[0].date, 0);
        if(stK.over<=0.005){
          out.push({text:'خصم من رأس المال لـ'+nm+' في '+mon+' من غير زيادة عن سقف الشهر — راجع الخصم', route:'#/withdrawals', kind:'capital'});
        }
      });
    }
    var pctAll=APP.round2(sumPct+APP.adminPct());
    if(rows.length && Math.abs(pctAll-100)>0.05){
      out.push({text:'مجموع نسب المساهمين '+APP.pctFmt(pctAll)+'% مش 100%', route:'#/partners', settle:true, kind:'pct'});
    }
    var baseReal=p.realized;
    if(APP.hasPartnerEnds()){
      var spB=APP.partnerSplitRows('2000-01-01', APP.today());
      baseReal=APP.round2(spB.base||0);
    }
    var shareAll=APP.round2(sumShare+APP.adminShare(baseReal));
    if(rows.length && Math.abs(shareAll-baseReal)>0.05){
      out.push({text:'مجموع الأنصبة '+APP.money(shareAll)+' مش قد الربح المحقّق '+APP.money(baseReal), route:'#/partners', settle:true, kind:'sum'});
    }
    var noAmt=rows.filter(function(r){ return !(r.amount>0); });
    if(noAmt.length) out.push({text:'مبالغ ناقصة: '+noAmt.map(function(r){ return r.name; }).join(' · '), route:'#/partners', settle:true, kind:'incomplete'});
    var noDate=rows.filter(function(r){ return !r.amountDate; });
    if(noDate.length) out.push({text:'تاريخ دخول مش مسجل: '+noDate.map(function(r){ return r.name; }).join(' · '), route:'#/partners', settle:true, kind:'incomplete'});
  }catch(e){}
  return out;
};
/* كل التحذيرات المهمة في مكان واحد — كل واحد بيفتح الشاشة بتاعته */
/* إخفاء تحذير لليوم: بينتهي مع بداية اليوم الجديد (تاريخ اليوم مش ٢٤ ساعة)، ومبيخفيش المشكلة نفسها —
   لو المشكلة اتحلت التحذير مش بيتولد أصلًا فبيختفي حتى لو كان متخفي. */
APP.warnDismissMap=function(){
  var s=(APP.db&&APP.db.settings)||{};
  var m=s.warnDismiss||{}, t=APP.today(), out={}, changed=false;
  Object.keys(m).forEach(function(k){ if(m[k]===t) out[k]=t; else changed=true; });
  if(changed){ s.warnDismiss=out; try{ APP.save(); }catch(e){} }
  return out;
};
APP.warnDismissed=function(key){
  if(!key) return false;
  return APP.warnDismissMap()[key]===APP.today();
};
APP.dismissWarn=function(key, stayOnList){
  if(!key) return;
  if(!APP.db.settings) APP.db.settings={};
  var m=APP.warnDismissMap();
  m[key]=APP.today();
  APP.db.settings.warnDismiss=m;
  try{ APP.save(); }catch(e){}
  APP.toast('اتخفي لليوم — هيرجع بكره لو المشكلة لسه موجودة');
  if(stayOnList && APP.VIEWS && APP.VIEWS.warnings) APP.VIEWS.warnings();
  else if(APP.route) APP.route();
};
APP.warnList=function(){
  var out=[];
  (APP.partnerIssues()||[]).forEach(function(x){
    var title = x.kind==='capital' ? 'سحب من رأس المال'
              : (x.kind==='over' ? 'مسحوبات عدّت النصيب'
              : (x.kind==='incomplete' ? 'بيانات مساهمين ناقصة' : 'فرق في أرقام المساهمين'));
    out.push({title:title, text:x.text, route:(x.route==='#/withdrawals'?'#/withdrawals':'#/partners'), settle:!!x.settle, kind:x.kind||'',
              key:'pi:'+(x.kind||'')+':'+(x.text||'')});
  });
  try{
    if(APP.hasBackupFolder){
      var has=APP.hasBackupFolder(), age=APP.backupAge();
      if(!has || age===null || age>3){
        out.push({title:'النسخة الاحتياطية قديمة',
          text: !has? 'مفيش مكان للنسخة الاحتياطية متحدد — كل البيانات على التليفون بس.'
                    : ('آخر نسخة اتحفظت من '+(age||0)+' يوم.'),
          route:'#/settings', kind:'backup', key:'backup'});
      }
    }
  }catch(e){}
  try{
    var late=[];
    (APP.db.customers||[]).forEach(function(c){
      if(!APP.blockedForNew) return;
      var b=APP.blockedForNew(c);
      if(b && b.blocked) late.push({c:c, days:b.days, limit:b.limit, amount:(b.item?b.item.amount:0)});
    });
    late.sort(function(a,b){ return b.days-a.days; });
    late.slice(0,5).forEach(function(x){
      out.push({title:'قسط متأخر أكتر من الحد',
        text:(x.c.name||'عميل')+' متأخر '+x.days+' يوم (الحد '+x.limit+' يوم)'+(x.amount?(' · '+APP.money(x.amount)+' ج.م'):''),
        route:'#/customer/'+x.c.id, kind:'late', key:'late:'+x.c.id});
    });
    if(late.length>5) out.push({title:'أقساط متأخرة أكتر من الحد',
      text:'فيه '+(late.length-5)+' عميل كمان عدّوا الحد', route:'#/collect', kind:'late', key:'late:more'});
  }catch(e){}
  try{
    var _nd=APP.undatedPays?APP.undatedPays():null;
    if(_nd && _nd.count){
      var _r=0,_l=0,_n=0;
      _nd.groups.forEach(function(g){ if(g.kNoDate)_n+=g.rows.length; else if(g.locked)_l+=g.rows.length; else _r+=g.rows.length; });
      out.push({title:'دفعات بدون تاريخ',
        text:_nd.count+' دفعة بإجمالي '+APP.money(_nd.amount)+' ج.م مش داخلة الخزنة ولا التقفيل · '+
             _r+' جاهزة للتأريخ'+
             (_l?(' · '+_l+' على عقود سنة مقفولة'):'')+
             (_n?(' · '+_n+' عقودها من غير تاريخ'):'')+' · اكتب تواريخها',
        route:'#/nodate-pays', kind:'nodate', key:'nodate'});
    }
  }catch(e){}
  try{
    var gaps=APP.totalGaps();
    if(gaps.length){
      var tot=0; gaps.forEach(function(x){ tot=APP.round2(tot+Math.abs(x.g.diff)); });
      out.push({title:'عقود إجماليها مش مطابق لمجموع أقساطها',
        text:gaps.length+' عقد — إجمالي الفروق '+APP.money(tot)+' ج.م · افتح الفحص وأصلح اللي انت عايزه',
        route:'#/totalcheck', kind:'total', key:'total:gaps'});
    }
  }catch(e){}
  return out.filter(function(w){ return !APP.warnDismissed(w.key); });
};
/* فحص إجمالي العقود: كل عقد إجماليه مش مطابق لمجموع أقساطه — والإصلاح بإيد المستخدم بس */
APP.VIEWS.totalcheck=function(){
  var gaps=APP.totalGaps();
  var h=APP.header({back:'APP.go(\'#/warnings\')', title:'فحص إجمالي العقود',
    sub: gaps.length? (gaps.length+' عقد فيه فرق') : 'كله مطابق'});
  h+='<div class="scroll">';
  h+='<div class="card" style="padding:12px 13px"><div class="nm">إجمالي العقد = مجموع أقساطه</div>'+
     '<div class="meta" style="line-height:1.9">أي عقد إجماليه المسجل مش مطابق لمجموع أقساطه بيظهر هنا بالفرق. «إصلاح» بيثبت الإجمالي على مجموع الأقساط (اللي بيظهر في الكارت والكشف والطباعة)، وبيصفّر التعديل المسجل بعد ما يندمج جوه الأقساط، وبيسجّل الحركة في سجل التعديلات. مفيش أي حاجة بتتعدل لوحدها، والأقساط والمدفوع مبيتغيّروش.</div></div>';
  if(!gaps.length){
    h+='<div class="card"><div class="empty">كل العقود إجماليها مطابق لمجموع أقساطها ✓</div></div>';
  } else {
    gaps.forEach(function(x){
      var k=x.k, g=x.g;
      var col = g.diff>0 ? '#B3261E' : '#1B6B3A';
      h+='<div class="card" style="padding:12px 13px">'+
        '<div class="nm">'+APP.esc(x.c?x.c.name:'')+' · '+APP.esc(k.item||'عقد')+'</div>'+
        '<div class="meta">'+k.months+' قسط · بداية '+APP.fmtDate(k.date)+(g.adj?(' · تعديل مسجل '+APP.ltrNum((g.adj>0?'+':'')+APP.money(g.adj))):'')+'</div>'+
        '<div class="tt"><span>الإجمالي المسجل</span><b>'+APP.money(g.raw)+'</b></div>'+
        '<div class="tt"><span>مجموع الأقساط</span><b>'+APP.money(g.schedule)+'</b></div>'+
        '<div class="tt"><span>الفرق</span><b style="color:'+col+'">'+APP.ltrNum((g.diff>0?'+':'')+APP.money(g.diff))+'</b></div>'+
        '<div class="meta" style="margin-top:5px;line-height:1.8">'+
          'الإصلاح بيثبت الإجمالي على مجموع الأقساط ('+APP.money(g.schedule)+')'+
          (g.target? (' · آخر قسط غير مدفوع: قسط '+g.target.n+' ('+APP.fmtDate(g.target.due)+' · '+APP.money(g.target.amount)+')') : '')+
        '</div>'+
        '<button class="btn" style="margin-top:9px" onclick="APP.fixTotalGap(\''+k.id+'\')">إصلاح</button></div>';
    });
    h+='<div style="font-size:10.5px;color:#8A968D;margin:10px 3px;line-height:1.8">الإصلاح بيثبت أرقام الجدول الحالية على العقد ويصفّر «التعديل» المسجل لأنه بقى مدموج جوه الأقساط — فمفيش فرق يتورّث لتعديل جاي. العقود اللي معمول لها إعادة جدولة أو مستوردة بجدول جاهز أو عليها خصم مسجل مش بتظهر هنا.</div>';
  }
  h+='<div style="height:14px"></div></div>';
  APP.render(h,null);
};
APP.fixTotalGap=function(kid, ack){
  var k=(APP.db.contracts||[]).filter(function(x){ return x.id===kid; })[0]; if(!k) return;
  if(APP.isYearLocked && APP.isYearLocked(APP.yearOfContract(k))){ APP.toast('سنة العقد '+APP.yearOfContract(k)+' مقفولة — افتحها الأول'); return; }
  var g=APP.totalGapOf(k);
  if(!g){ APP.toast('العقد مطابق خلاص'); if(APP.VIEWS.totalcheck) APP.VIEWS.totalcheck(); return; }
  var c=APP.customerOf(k.customerId)||{};
  if(!ack){
    APP.askBox('إصلاح إجمالي العقد',
      (c.name||'')+' — '+(k.item||'عقد')+'\nالإجمالي المسجل '+APP.money(g.raw)+' · مجموع الأقساط '+APP.money(g.schedule)+' · الفرق '+APP.ltrNum((g.diff>0?'+':'')+APP.money(g.diff))+
      '\nالإصلاح بيثبت الإجمالي على مجموع الأقساط ('+APP.money(g.schedule)+') من غير ما يغيّر أي قسط ولا المدفوع.'+
      (g.adj? (' التعديل المسجل '+APP.ltrNum((g.adj>0?'+':'')+APP.money(g.adj))+' مدموج بالفعل جوه الأقساط وبيتصفّر.'):'')+
      '\nوالحركة بتتسجل في سجل التعديلات.',
      function(){ APP.fixTotalGap(kid, true); }, 'نفّذ الإصلاح');
    return;
  }
  var before=APP.money(g.raw);
  var r=APP.foldContractTotals(k);
  if(!r){ APP.toast('مش قادر أصلح العقد ده'); return; }
  if(APP.audit) APP.audit('إصلاح إجمالي عقد', (c.name||'')+' — '+(k.item||'عقد')+': الإجمالي من '+before+' إلى '+APP.money(r.after)+
    ' · الفرق '+(g.diff>0?'+':'')+APP.money(g.diff)+' اتحمّل على قسط '+r.lastN+' · المدفوع '+APP.money(APP.paidOf(k.id))+' زي ما هو',
    null, {k:k.id, c:k.customerId});
  APP.save();
  APP.toast('اتصلح — الإجمالي بقى '+APP.money(r.after));
  if(APP.VIEWS.totalcheck) APP.VIEWS.totalcheck(); else APP.route();
};

APP.VIEWS.warnings=function(){
  var list=APP.warnList();
  var h=APP.header({back:'APP.go(\'#/home\')', title:'التحذيرات المهمة', sub:list.length? (list.length+' تحذير') : 'مفيش تحذيرات'});
  h+='<div class="scroll">';
  if(!list.length){
    h+='<div class="card"><div class="empty">مفيش أي تحذير دلوقتي — كل حاجة متسقة.</div></div>';
  } else {
    h+='<div class="card" style="padding:0">'+list.map(function(w){
      return '<div class="warning-row" data-warn="'+APP.esc(w.key)+'">'+
        '<button type="button" class="row warning-open" onclick="APP.openWarn(this.parentNode.getAttribute(' + "\'data-warn\'" + '))"><span class="av" style="background:#FDECEA;color:#B3261E">!</span>'+
        '<span style="flex:1;min-width:0"><span class="nm" style="display:block;color:#B3261E">'+APP.esc(w.title)+'</span>'+
        '<span class="meta" style="display:block;margin-top:3px;line-height:1.7">'+APP.esc(w.text)+'</span></span>'+
        '<span class="chip r">افتح</span></button>'+
        '<button type="button" class="btn ghost warning-dismiss" onclick="APP.dismissWarn(this.parentNode.getAttribute(' + "\'data-warn\'" + '),true)">إخفاء لليوم</button></div>';
    }).join('')+'</div>';
    h+='<div style="font-size:10.5px;color:#8A968D;margin:10px 3px;line-height:1.8">الكارت الأحمر في الرئيسية بيظهر بس لما يكون فيه تحذير، وبيفتح الشاشة دي. كل تحذير بيفتح الشاشة اللي بتصلحه.</div>';
  }
  h+='<div style="height:14px"></div></div>';
  APP.render(h,null);
};
APP.openWarn=function(key){
  var w=APP.warnList().filter(function(x){ return x.key===key; })[0];
  if(!w) return;
  if(w.settle && w.route==='#/partners') APP._ptTab='settings';
  APP.go(w.route);
};
APP.openPartnerIssues=function(){
  var list=APP.partnerIssues();
  if(!list.length) return;
  if(list[0].route==='#/withdrawals'){ APP.go('#/withdrawals'); return; }
  APP._ptTab='settings';
  APP.go('#/partners');
};
APP.partnerWarnHtml=function(){
  var list=(APP.warnList?APP.warnList():[]);
  if(!list.length) return '';
  if(APP.warnDismissed('card')) return '';
  var first=list[0];
  var more=list.length>1? (' · +'+(list.length-1)+' تحذير كمان') : '';
  return '<div class="card warning-summary">'+
    '<button type="button" class="warning-summary-open" onclick="APP.go(\'#/warnings\')">'+
      '<span class="warning-title">فيه مشكلة محتاجة مراجعة</span>'+
      '<span class="warning-text">'+APP.esc(first.title)+': '+APP.esc(first.text)+APP.esc(more)+'</span>'+
      '<span class="warning-link">افتح التحذيرات المهمة ›</span></button>'+
    '<button type="button" class="btn ghost warning-dismiss" onclick="APP.dismissWarn(\'card\')">إخفاء لليوم</button></div>';
};

/* إجمالي اللي اتخصم فعلًا من رأس المال في نفس الشهر (باستثناء سجل معيّن) */
APP.monthCapitalDeducted=function(partnerId, date, exceptId){
  var ym=APP.monthOf(date), t=0, o=APP.wdOwner(partnerId);
  (APP.db.withdrawals||[]).forEach(function(w){
    if(w.partnerId!==o.pid) return;
    if(o.mid && w.memberId!==o.mid) return;
    if(exceptId && w.id===exceptId) return;
    if(APP.monthOf(w.date)!==ym) return;
    t=APP.round2(t+APP.round2(w.fromCapital||0));
  });
  return t;
};

/* تحرير خصم سجل من رأس المال (قبل حذفه أو نقله لشهر/مساهم تاني) */
APP.releaseRecordCapital=function(w){
  if(!w) return 0;
  var fc=APP.round2(w.fromCapital||0);
  if(fc>0.005 && w.partnerId!=='__mgmt__') APP.restoreCapital(w.partnerId, fc);
  w.fromCapital=0;
  return fc;
};
/* رسالة رفض: سحب رأس المال مرة واحدة في الشهر لكل مساهم */
APP.capitalUsedMsg='استعملت سحب رأس المال الشهر ده — المسموح مرة واحدة في الشهر';
/* رسالة رفض: الخصم أكبر من رأس المال المتاح */
APP.capitalAvailMsg='السحب ده هيخصم من رأس المال أكتر من المتاح — قلّل المبلغ';
APP.capitalOverAvail=function(avail){
  APP.wdHint();
  var box=document.getElementById('wd-hint');
  if(box){
    var old=document.getElementById('wd-over-avail'); if(old) old.remove();
    var d=document.createElement('div'); d.id='wd-over-avail';
    d.setAttribute('style','margin-top:6px;color:#B3261E;font-weight:700');
    d.textContent=APP.capitalAvailMsg;
    box.appendChild(d);
  }
  APP.toast(APP.capitalAvailMsg);
  return false;
};
APP.capitalUsed=function(){
  APP.wdHint();
  APP.toast(APP.capitalUsedMsg);
  return false;
};
/* نص الملاحظة الأساسي (من غير جزء الزيادة) */
APP.wdBaseNote=function(w){
  if(w.baseNote!==undefined) return w.baseNote||'';
  var n=String(w.note||'');
  var marks=[' · زيادة ',' · من الربح ',' · من رأس المال '], idx=-1;
  marks.forEach(function(m){ var i=n.indexOf(m); if(i>=0 && (idx<0 || i<idx)) idx=i; });
  if(idx>=0){ w.baseNote=n.slice(0,idx); return w.baseNote; }
  if(/^(زيادة |من الربح |من نصيب الإدارة )/.test(n)){ w.baseNote=''; return ''; }
  w.baseNote=n; return n;
};
/* تقسيم السحب: الجزء اللي من نصيب الربح والجزء اللي من رأس المال (أو من نصيب الإدارة) */
APP.wdSplit=function(w){
  var amt=APP.round2(+((w&&w.amount)||0));
  var fc=Math.min(amt, APP.round2((w&&w.fromCapital)||0));
  return {amount:amt, capital:APP.round2(fc), profit:APP.round2(amt-fc)};
};
/* إعادة بناء ملاحظة السحب من المبلغ المتخصم من رأس المال */
APP.wdNoteText=function(w){
  var base=APP.wdBaseNote(w), sp=APP.wdSplit(w), seg='';
  if(sp.capital>0.005) seg = (w.partnerId==='__mgmt__')
    ? ('من نصيب الإدارة '+APP.money(sp.profit)+' · زيادة '+APP.money(sp.capital)+' عن سقف الشهر')
    : ('من الربح '+APP.money(sp.profit)+' · من رأس المال '+APP.money(sp.capital));
  return base + (seg? ((base?' · ':'')+seg) : '');
};
/* موازنة الشهر: مجموع اللي متخصم من رأس المال في الشهر لازم يساوي (مسحوبات الشهر − السقف).
   بتتنادى بعد حذف سحب أو نقل سحب لشهر تاني، عشان اللي فضل في الشهر ميبقاش متخصم زيادة. */
APP.rebalanceMonth=function(partnerId, date, targetOverride){
  var ym=APP.monthOf(date); if(!ym) return 0;
  var list=(APP.db.withdrawals||[]).filter(function(w){
    return w.partnerId===partnerId && APP.monthOf(w.date)===ym;
  }).sort(function(a,b){
    var d=String(a.date||'').localeCompare(String(b.date||''));
    if(d) return d;
    return String(a.createdAt||'').localeCompare(String(b.createdAt||''));
  });
  var target=(targetOverride!==undefined && targetOverride!==null)
    ? APP.round2(targetOverride)
    : Math.max(0, APP.round2(APP.monthWithdrawn(partnerId, date)-APP.monthCap(partnerId, date)));
  var sum=0; list.forEach(function(w){ sum=APP.round2(sum+APP.round2(w.fromCapital||0)); });
  var d=APP.round2(sum-target);
  if(Math.abs(d)<0.005) return 0;
  if(d>0){
    var cut=d;
    for(var i=list.length-1;i>=0 && cut>0.005;i--){
      var cur=APP.round2(list[i].fromCapital||0);
      if(cur<=0) continue;
      var c=Math.min(cur, cut);
      list[i].fromCapital=APP.round2(cur-c);
      cut=APP.round2(cut-c);
    }
    if(partnerId!=='__mgmt__') APP.restoreCapital(partnerId, d);
  } else {
    var add=APP.round2(-d);
    /* لو رأس المال مش كفاية الخصم بيتوقف عند صفر — المسجل هو اللي اتخصم فعلًا */
    var real=(partnerId==='__mgmt__') ? add : APP.deductCapital(partnerId, add);
    if(list.length && real>0.005){
      var last=list[list.length-1];
      last.fromCapital=APP.round2(APP.round2(last.fromCapital||0)+real);
    }
  }
  list.forEach(function(w){ w.note=APP.wdNoteText(w); });
  return d;
};

/* ---------- الشاشة ---------- */
APP.wdListHtml=function(){
  var list=APP.lsFilter('wd', APP.withdrawalsList(), function(w,q){
    var p=APP.partnerOfId(w.partnerId);
    return APP.nameMatch((p?p.name:'')+' '+(w.note||''), '', q);
  });
  var q=APP.lsGet('wd').trim();
  var head=APP.lsNote('wd', list.length, 'حركة');
  if(!list.length) return head+'<div class="card"><div class="empty">'+(q?'مفيش مسحوبات مطابقة للبحث':'مفيش مسحوبات مسجلة')+'</div></div>';
  var capCache={};
  function capLine(w){
    var k=w.partnerId+'|'+APP.monthOf(w.date);
    if(!(k in capCache)) capCache[k]=APP.capState(w.partnerId, w.date, 0);
    var st=capCache[k];
    var left=APP.round2(st.cap-APP.monthWithdrawn(w.partnerId, w.date));
    var leftTxt=(left<-0.005)? ('زيادة '+APP.money(-left)) : APP.money(Math.max(0,left));
    return 'مسحوبات '+st.month+' '+APP.money(APP.monthWithdrawn(w.partnerId,w.date))+' · السقف '+APP.money(st.cap)+' · المتبقي '+leftTxt;
  }
  return head+'<div class="card">'+list.map(function(w){
    var p=APP.partnerOfId(w.memberId? (w.partnerId+'#'+w.memberId) : w.partnerId);
    var nmTxt=p?p.name:'(مساهم محذوف)';
    if(p && p.isMember){ var bp=APP.partnerOfId(w.partnerId); nmTxt=p.name+(bp?(' · اسم داخل «'+bp.name+'»'):''); }
    return '<div class="row" onclick="APP.editWithdrawal(\''+w.id+'\')"><div class="av">'+APP.PERSON+'</div>'+
      '<div><div class="nm">'+APP.esc(nmTxt)+'</div>'+
      '<div class="meta">'+APP.fmtDate(w.date)+(w.note?(' · '+APP.esc(w.note)):'')+'</div>'+
      '<div class="meta" style="margin-top:3px;color:#8A6A1F">'+capLine(w)+'</div>'+
      (function(){ var sp=APP.wdSplit(w);
        /* الجزئين بيظهروا هنا لو مش مكتوبين في ملاحظة الحركة (الحركات القديمة) */
        return (sp.capital>0.005 && String(w.note||'').indexOf('من الربح ')<0)
          ? '<div class="meta" style="margin-top:2px;color:#7A2A24;font-weight:700">من الربح '+APP.money(sp.profit)+' · من رأس المال '+APP.money(sp.capital)+'</div>'
          : ''; })()+'</div>'+
      '<div class="end"><div class="amt">'+APP.money(w.amount)+'</div></div></div>';
  }).join('')+'</div>';
};
APP.lsHtml('wd', APP.wdListHtml);
APP.VIEWS.withdrawals=function(){
  APP.ensurePartners();
  var list=APP.withdrawalsList(), y=APP.yearOf(APP.today());
  var all=APP.withdrawTotal(), thisYear=APP.withdrawTotal(y);
  var h=APP.header({back:'APP.go(\'#/reports\')', title:'مسحوبات المساهمين', sub:list.length+' حركة'});
  h+='<div class="scroll">';
  h+='<div class="grid">'+
     '<div class="kpi gold"><div class="lbl">إجمالي المسحوبات</div><div class="val">'+APP.money(all)+'</div><div class="note">كل السنوات</div></div>'+
     '<div class="kpi"><div class="lbl">مسحوبات '+y+'</div><div class="val">'+APP.money(thisYear)+'</div><div class="note">السنة الحالية</div></div>'+
     '</div>';
  if(!(APP.db.partners||[]).length){
    h+='<div class="card"><div class="empty">مفيش مساهمين مسجلين — سجّل المساهمين الأول من تقرير «المساهمين»</div></div>';
  } else {
    h+=APP.lsBox('wd','ابحث باسم المساهم أو الملاحظة');
    h+='<div id="wd-list">'+APP.wdListHtml()+'</div>';
  }
  h+='<button class="btn" onclick="APP.editWithdrawal(null)">تسجيل سحب</button>';
  h+='<button class="btn ghost" onclick="APP.wdRecalcPreview()">إعادة حساب المسحوبات على القاعدة الجديدة</button>';
  h+='<button class="btn ghost" onclick="APP.exportOne(\'withdrawals\')">تصدير Excel</button>';
  h+='<div style="font-size:10.5px;color:#8A968D;margin:10px 3px">المسحوبات بتتخصم من المحصّل في سجل المعاملات وفي ملخص السنة (الصافي = المحصّل − المسحوبات).</div>';
  h+='<div style="height:14px"></div></div>';
  APP.render(h,null);
};

APP.editWithdrawal=function(id, presetPartnerId, backHash){
  APP.ensureWithdrawals(); APP.ensurePartners();
  var w=id?(APP.db.withdrawals||[]).filter(function(x){ return x.id===id; })[0]:null;
  var partners=(APP.db.partners||[]);
  if(!partners.length && !presetPartnerId && !(w&&w.partnerId==='__mgmt__')){ APP.toast('سجّل مساهم الأول'); return; }
  APP._wdBack=backHash||null;
  var preRaw=w? w.partnerId : (presetPartnerId||'');
  var preMem=w? (w.memberId||'') : ((preRaw.indexOf('#')>0)? preRaw.split('#')[1] : '');
  var preId=preRaw? ((preRaw.indexOf('#')>0)? preRaw.split('#')[0] : preRaw) : (partners[0]?partners[0].id:'__mgmt__');
  var ov=document.createElement('div'); ov.id='overlay';
  ov.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>'+(w?'تعديل سحب':'تسجيل سحب')+'</h1></div><div class="scroll">'+
    '<div class="inp"><label>التاريخ</label><input type="date" id="wd-date" value="'+APP.esc(w?w.date:APP.today())+'" onchange="APP.wdHint()"></div>'+
    '<div class="inp"><label>المساهم</label><select id="wd-partner" onchange="APP.wdFillMembers();APP.wdHint()">'+
      [{id:'__mgmt__', name:'إدارة الشركة'}].concat(partners).map(function(p){
        return '<option value="'+APP.esc(p.id)+'"'+(preId===p.id?' selected':'')+'>'+APP.esc(p.name)+'</option>';
      }).join('')+'</select></div>'+
    '<div class="inp" id="wd-member-wrap" style="display:none"><label>الاسم</label><select id="wd-member" onchange="APP.wdHint()"></select></div>'+
    '<div id="wd-hint" style="font-size:10.5px;color:#6B7A70;margin:-4px 2px 12px;line-height:1.8"></div>'+
    '<div class="inp"><label>المبلغ</label><input type="number" id="wd-amount" value="'+(w?(+w.amount||0):'')+'" placeholder="0" oninput="APP.wdHint()"></div>'+
    '<div class="card" style="padding:10px 12px;margin:-4px 0 12px"><div class="meta" style="line-height:1.8">كل سحب مساهم بيتسجل نقدي من الخزنة، وبيتخصم منها على طول.</div></div>'+
    '<div class="inp"><label>ملاحظات</label><input id="wd-note" value="'+APP.esc(w?w.note||'':'')+'" placeholder="اختياري"></div>'+
    '<button class="btn" onclick="APP.saveWithdrawal(\''+(w?w.id:'')+'\')">حفظ</button>'+
    (w?'<button class="btn ghost" onclick="APP.delWithdrawal(\''+w.id+'\')">حذف</button>':'')+
    '<button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button></div></div>';
  document.body.appendChild(ov);
  APP._wdEditId=w?w.id:null;
  APP.wdFillMembers(preMem||null);
  APP.wdHint();
};
/* أسماء بند «الإدارة» في شاشة السحب: كل اسم بيسحب باسمه */
APP.wdFillMembers=function(preMember){
  var sel=document.getElementById('wd-partner'), wrap=document.getElementById('wd-member-wrap'), ms=document.getElementById('wd-member');
  if(!sel||!wrap||!ms) return;
  /* أسماء نصيب الإدارة بس — المساهمين الحقيقيين بيسحبوا باسمهم مباشرة */
  var list=(sel.value==='__mgmt__')
    ? (APP.adminMembers?APP.adminMembers():[])
    : [];
  if(list.length<2){ wrap.style.display='none'; ms.innerHTML=''; return; }
  wrap.style.display='';
  ms.innerHTML=list.map(function(m){
    return '<option value="'+APP.esc(m.id)+'"'+(preMember===m.id?' selected':'')+'>'+APP.esc(m.name)+'</option>';
  }).join('');
};
/* سطر توضيحي جوه شاشة السحب: نصيبه ومسحوباته والمتبقي له (للمنتهي: بيتسجل عادي ويقلل المتبقي بس) */
APP.wdHint=function(){
  var sel=document.getElementById('wd-partner'), box=document.getElementById('wd-hint');
  if(!sel||!box) return;
  var mSel=document.getElementById('wd-member');
  var id=(mSel && mSel.value)? (sel.value+'#'+mSel.value) : sel.value;
  var txt='';
  if(id==='__mgmt__'){
    var mg=APP.mgmtRow(APP.profitTotals().realized);
    txt='إدارة الشركة — نصيبها '+APP.money(mg.share)+' · مسحوباتها '+APP.money(mg.withdrawn)+' · الصافي '+APP.money(mg.net);
    if(mg.withdrawn>mg.share+0.005) txt+=' · تحذير: مسحوباتها أكبر من نصيبها';
  } else {
    var r=(APP.partnerRows()||[]).filter(function(x){ return x.id===id; })[0];
    if(r){
      txt='نصيبه من الربح '+APP.money(r.share)+' · مسحوباته '+APP.money(r.withdrawn)+' · المتبقي له '+APP.money(r.net);
      if(r.ended){
        txt='مساهم منتهي من '+APP.fmtDate(r.endDate)+' — '+txt+'. السحب بيتسجل عادي بأي تاريخ ويقلل المتبقي بس.';
        if(r.net<=0.005) txt+=' تمت التصفية.';
      }
    }
  }
  /* سطر الشهر: نصيبه من الربح المحصّل · السقف · سحب الشهر · الباقي */
  var dEl=document.getElementById('wd-date'), aEl=document.getElementById('wd-amount');
  var date=(dEl&&dEl.value)||APP.today();
  var amt=aEl?(+aEl.value||0):0;
  var st=APP.capState(id, date, amt, APP._wdEditId);
  var baseM=APP.monthCollectedBase(date), collM=APP.monthCollectedSum(date);
  var myShare=APP.monthCollectedShare(id, date);
  var isMgmt=(APP.wdOwner(id).pid==='__mgmt__');
  var fromTxt=isMgmt? 'نصيب إدارة الشركة' : 'رأس المال';
  var leftTxt=(st.left<-0.005)? ('زيادة '+APP.money(-st.left)) : APP.money(Math.max(0,st.left));
  var line='ربحه المحصّل في '+st.month+': '+APP.money(myShare)+' · سقفه ('+APP.pctFmt(APP.CAP_PCT)+'%): '+APP.money(st.cap)+
           ' · سحب الشهر: '+APP.money(st.used)+' · الباقي من السقف: '+leftTxt;
  /* انقسام المبلغ اللي بيتكتب: كام من نصيب الربح وكام من رأس المال */
  var splitLine='';
  if(amt>0.005){
    var capLeft=Math.max(0, APP.round2(st.cap-st.used));
    var profitPart=Math.min(amt, capLeft);
    var capitalPart=APP.round2(amt-profitPart);
    splitLine='السحب '+APP.money(amt)+' ← من نصيب الربح: '+APP.money(profitPart)+' · من '+fromTxt+': '+APP.money(capitalPart);
    if(capitalPart>0.005){
      if(isMgmt){ splitLine+=' · نصيب الإدارة هينقص '+APP.money(capitalPart); }
      else{
        var curAmt=APP.round2(+((APP.partnerOfId(id)||{}).amount)||0);
        splitLine+=' · رأس ماله هينقص من '+APP.money(curAmt)+' لـ '+APP.money(Math.max(0, APP.round2(curAmt-capitalPart)));
      }
    }
  }
  var warn='', why='';
  var usedCap=APP.monthCapitalDeducted(id, date, APP._wdEditId);
  var isRej=(st.over>0.005 && usedCap>0.005);
  var nmH=(APP.partnerOfId(id)||{}).name||'المساهم';
  /* سبب إن السقف صفر — بيظهر جنب التحذير، مش بدله */
  if(st.cap<=0.005){
    if(collM<=0.005)
      why='مفيش تحصيل في '+st.month+' لسه، فالسقف صفر — أي سحب الشهر ده من '+fromTxt+' بعد التأكيد.';
    else if(baseM<-0.005)
      why='شهر '+st.month+' خاسر ('+APP.money(-baseM)+' تحت الصفر)، فالسقف صفر — أي سحب فيه من '+fromTxt+' بعد التأكيد.';
    else
      why='مفيش نصيب لـ'+nmH+' في ربح '+st.month+' المحصّل، فالسقف صفر — أي سحب الشهر ده من '+fromTxt+' بعد التأكيد.';
  }
  if(isRej) warn=APP.capitalUsedMsg;
  else if(st.over>0.005) warn='تحذير: السحب عدّى السقف بـ '+APP.money(st.over)+' — الزيادة هتتخصم من '+fromTxt+' بعد التأكيد.';
  box.innerHTML=APP.esc(txt)+'<div style="margin-top:4px">'+APP.esc(line)+'</div>'+
    (splitLine? '<div style="margin-top:4px;color:#1B6B3A;font-weight:700">'+APP.esc(splitLine)+'</div>':'')+
    (why? '<div style="margin-top:4px;color:#8A6A1F;font-weight:700">'+APP.esc(why)+'</div>':'')+
    (warn? '<div '+(isRej?'id="wd-reject" ':'')+'style="margin-top:4px;color:#B3261E;font-weight:700">'+APP.esc(warn)+'</div>':'');
};

APP.memberWithdrawnIn=function(pid, mid, from, to){
  var t=0;
  (APP.db.withdrawals||[]).forEach(function(w){
    if(w.partnerId!==pid || w.memberId!==mid) return;
    if(from && (!w.date || w.date<from)) return;
    if(to && (!w.date || w.date>to)) return;
    t=APP.round2(t+(+w.amount||0));
  });
  return t;
};
/* أسماء نصيب إدارة الشركة: بيظهر مجمع في سطر، وتحتيه سطر لكل اسم بنصه */
APP.adminMembers=function(){
  var a=((APP.db.settings||{}).adminNames||[]);
  return a.map(function(nm,i){ return {id:'a'+(i+1), name:String(nm||'').trim()}; })
          .filter(function(m){ return !!m.name; });
};
APP.adminMemberWithdrawn=function(mid){
  var t=0;
  (APP.db.withdrawals||[]).forEach(function(w){
    if(w.partnerId!=='__mgmt__' || w.memberId!==mid) return;
    t=APP.round2(t+(+w.amount||0));
  });
  return t;
};
APP.adminMemberWithdrawnIn=function(mid, from, to){
  var t=0;
  (APP.db.withdrawals||[]).forEach(function(w){
    if(w.partnerId!=='__mgmt__' || w.memberId!==mid) return;
    if(from && (!w.date || w.date<from)) return;
    if(to && (!w.date || w.date>to)) return;
    t=APP.round2(t+(+w.amount||0));
  });
  return t;
};
APP.memberWithdrawn=function(pid, mid){
  var t=0;
  (APP.db.withdrawals||[]).forEach(function(w){
    if(w.partnerId!==pid || w.memberId!==mid) return;
    t=APP.round2(t+(+w.amount||0));
  });
  return t;
};
APP.addWithdrawal=function(d){
  APP.ensureWithdrawals();
  var pr=APP.partnerOfId(d.memberId? (d.partnerId+'#'+d.memberId) : d.partnerId);
  var w={id:d.id||APP.uid('w'), date:d.date, partnerId:d.partnerId,
         amount:APP.round2(+d.amount||0), createdAt:new Date().toISOString(), method:'كاش', note:d.note||''};
  if(d.memberId) w.memberId=d.memberId;
  APP.db.withdrawals.push(w);
  if(APP.audit) APP.audit('تسجيل سحب مساهم', (pr?pr.name:'')+' — '+APP.money(w.amount)+' في '+APP.fmtDate(w.date));
  APP.save();
  return w;
};

APP.saveWithdrawal=function(id, confirmed){
  APP.ensureWithdrawals();
  var date=(document.getElementById('wd-date').value||'').trim();
  var partnerId=(document.getElementById('wd-partner').value||'').trim();
  var mSel=document.getElementById('wd-member');
  var memberId=(mSel&&mSel.value||'').trim()||'';
  var ownerId=memberId? (partnerId+'#'+memberId) : partnerId;
  var amount=APP.round2(+document.getElementById('wd-amount').value||0);
  var note=(document.getElementById('wd-note').value||'').trim();
  var method='كاش';   /* كل سحب مساهم نقدي من الخزنة */
  if(!date){ APP.toast('اختار التاريخ'); return; }
  if(!partnerId){ APP.toast('اختار المساهم'); return; }
  if(!(amount>0)){ APP.toast('أدخل مبلغ صحيح'); return; }
  var y=APP.yearOf(date);
  if(APP.isYearLocked && APP.isYearLocked(y)){ APP.toast('سنة '+y+' مقفولة — غيّر التاريخ'); return; }
  var p=APP.partnerOfId(ownerId), wrecNew=null;
  var st=APP.capState(ownerId, date, amount, id);
  if(st.over>0.005 && APP.monthCapitalDeducted(ownerId, date, id)>0.005){ APP.capitalUsed(); return; }
  if(st.over>0.005 && partnerId!=='__mgmt__'){
    var wrecE=id? (APP.db.withdrawals||[]).filter(function(x){ return x.id===id; })[0] : null;
    var oldFC=wrecE? APP.round2(wrecE.fromCapital||0) : 0;
    var othersE=APP.monthCapitalDeducted(ownerId, date, id);
    var addNeed=APP.round2(Math.max(0, APP.round2(st.over-othersE))-oldFC);
    var pE=APP.wdOwner(ownerId).partner;
    var avail=APP.round2((pE? (+pE.amount||0):0)+oldFC);
    if(addNeed>avail+0.005){ APP.capitalOverAvail(avail); return; }
  }
  if(st.over>0.005 && !confirmed){ APP.capitalWarn(ownerId, date, id, st); return; }
  var oldDate=null, oldOwner=null;
  if(id){
    var w=(APP.db.withdrawals||[]).filter(function(x){ return x.id===id; })[0];
    if(w&&APP.isYearLocked(APP.yearOf(w.date))){ APP.toast('السحب في سنة مقفولة'); return; }
    if(w){
      oldDate=w.date; oldOwner=(w.memberId? (w.partnerId+'#'+w.memberId) : w.partnerId);
      if(APP.monthOf(w.date)!==APP.monthOf(date) || oldOwner!==ownerId) APP.releaseRecordCapital(w);
      w.date=date; w.partnerId=partnerId; w.amount=amount; w.method=method; w.note=note;
      if(memberId) w.memberId=memberId; else delete w.memberId;
    }
    if(APP.audit) APP.audit('تعديل سحب مساهم', (p?p.name:'')+' — '+APP.money(amount)+' في '+APP.fmtDate(date));
  } else {
    wrecNew=APP.addWithdrawal({date:date, partnerId:partnerId, memberId:memberId, amount:amount, method:method, note:note});
  }
  var wrec=wrecNew || (APP.db.withdrawals||[]).filter(function(x){ return x.id===id; })[0];
  if(wrec){
    if(wrec.baseNote===undefined) wrec.baseNote=note||'';
    var monthTotal=APP.monthWithdrawn(ownerId, date, null);
    var target=Math.max(0, APP.round2(monthTotal-APP.monthCap(ownerId, date)));
    var others=APP.monthCapitalDeducted(ownerId, date, wrec.id);
    var want=Math.max(0, APP.round2(target-others));
    var oldCap=APP.round2(wrec.fromCapital||0);
    var diff=APP.round2(want-oldCap);
    if(diff>0.005){
      if(partnerId==='__mgmt__'){
        wrec.fromCapital=want;
        if(APP.audit) APP.audit('سحب إدارة الشركة فوق سقف الشهر', APP.money(diff)+' زيادة في '+APP.fmtDate(date));
      } else {
        var ded=APP.deductCapital(ownerId, diff);
        wrec.fromCapital=APP.round2(oldCap+ded);
      }
    } else if(diff<-0.005){
      if(partnerId!=='__mgmt__') APP.restoreCapital(ownerId, -diff);
      wrec.fromCapital=want;
    }
    wrec.note = APP.wdNoteText(wrec);
    note=wrec.note;
    if(oldDate && (APP.monthOf(oldDate)!==APP.monthOf(date) || oldOwner!==ownerId)){
      APP.rebalanceMonth(oldOwner||ownerId, oldDate);
    }
    APP.rebalanceMonth(ownerId, date, target);
  }
  APP.save(); APP.closeOverlay(); APP.toast('اتحفظ');
  var back=APP._wdBack; APP._wdBack=null;
  if(back && APP.go){ APP.go(back); } else APP.VIEWS.withdrawals();
};

/* خصم الزيادة من رأس مال المساهم (مبلغه) — النسبة بتتحدث لوحدها */
APP.deductCapital=function(partnerId, amount){
  var o=APP.wdOwner(partnerId); partnerId=o.pid;
  if(partnerId==='__mgmt__' || !(amount>0)) return 0;
  var p=(APP.db.partners||[]).filter(function(x){ return x.id===partnerId; })[0];
  if(!p) return 0;
  var old=APP.round2(+p.amount||0), next=Math.max(0, APP.round2(old-amount));
  var real=APP.round2(old-next);
  p.amount=next;
  if(APP.audit) APP.audit('سحب من رأس مال مساهم', (p.name||'')+' — خصم '+APP.money(real)+' من رأس المال ('+APP.money(old)+' → '+APP.money(next)+')');
  return real;
};
APP.restoreCapital=function(partnerId, amount){
  var o=APP.wdOwner(partnerId); partnerId=o.pid;
  if(partnerId==='__mgmt__' || !(amount>0)) return 0;
  var p=(APP.db.partners||[]).filter(function(x){ return x.id===partnerId; })[0];
  if(!p) return 0;
  var old=APP.round2(+p.amount||0);
  p.amount=APP.round2(old+amount);
  if(APP.audit) APP.audit('رد مبلغ لرأس مال مساهم', (p.name||'')+' — '+APP.money(amount)+' ('+APP.money(old)+' → '+APP.money(p.amount)+')');
  return amount;
};
/* تحذير السقف قبل الحفظ */
APP.capitalWarn=function(partnerId, date, id, st){
  APP.closeCapWarn();
  var p=APP.partnerOfId(partnerId), nm=p?p.name:'مساهم';
  var cap=p&&!p.isMgmt? APP.round2(+p.amount||0) : 0;
  var after=Math.max(0, APP.round2(cap-st.over));
  var baseM=APP.monthCollectedBase(date);
  /* الجزئين: اللي من نصيب ربح الشهر واللي من رأس المال */
  var amtEl=document.getElementById('wd-amount');
  var amt=APP.round2(+((amtEl&&amtEl.value)||0));
  var fromCap=Math.min(amt, APP.round2(st.over));
  var fromProfit=APP.round2(amt-fromCap);
  var ov=document.createElement('div'); ov.id='cap-warn';
  ov.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeCapWarn()">'+APP.BACK+'</button><h1>السحب أكبر من سقف الشهر</h1></div><div class="scroll">'+
    '<div class="card" style="padding:12px 13px;background:#FDECEA;border-color:#F3C4BD">'+
      '<div class="nm" style="color:#B3261E;font-size:13px">السحب أكبر من السقف بـ '+APP.money(st.over)+'</div>'+
      '<div class="meta" style="color:#7A2A24;line-height:1.9;margin-top:4px">'+
        'مسحوبات '+APP.esc(st.month)+' لـ'+APP.esc(nm)+' = '+APP.money(st.used)+' · السقف '+APP.money(st.cap)+' ('+APP.pctFmt(APP.CAP_PCT)+'% من نصيبه في ربح الشهر المحصّل'+(baseM>0.005? (' '+APP.money(baseM)) : '')+').<br>'+
        (baseM<-0.005? ('شهر '+APP.esc(st.month)+' خاسر ('+APP.money(-baseM)+' تحت الصفر) فسقفه صفر.<br>') : '')+
        (amt>0.005
          ? ('من إجمالي السحب '+APP.money(amt)+': '+APP.money(fromProfit)+' من نصيب ربح الشهر و'+APP.money(fromCap)+' من '+(p&&!p.isMgmt?'رأس ماله':'نصيب الإدارة')+'.<br>')
          : '')+
        (p&&!p.isMgmt
          ? 'الزيادة '+APP.money(st.over)+' هتتخصم من رأس ماله: مبلغه '+APP.money(cap)+' → '+APP.money(after)+'، ونسبته هتتغير معاه.'
          : 'الزيادة '+APP.money(st.over)+' هتتخصم من نصيب إدارة الشركة.')+
      '</div></div>'+
    '<button class="btn" style="background:#B3261E" onclick="APP.confirmCapital()">تأكيد — الزيادة من رأس المال</button>'+
    '<button class="btn ghost" onclick="APP.closeCapWarn()">إلغاء — مش هيحفظ</button>'+
    '<div style="height:14px"></div></div></div>';
  document.body.appendChild(ov);
  APP._wdPending={id:id};
};
APP.closeCapWarn=function(){ var e=document.getElementById('cap-warn'); if(e) e.remove(); };
APP.confirmCapital=function(){
  var pend=APP._wdPending||{}; APP._wdPending=null;
  APP.closeCapWarn();
  APP.saveWithdrawal(pend.id||'', true);
};

APP.delWithdrawal=function(id){
  APP.ensureWithdrawals();
  var w=(APP.db.withdrawals||[]).filter(function(x){ return x.id===id; })[0];
  if(!w) return;
  if(APP.isYearLocked(APP.yearOf(w.date))){ APP.toast('السحب في سنة مقفولة'); return; }
  APP.releaseRecordCapital(w);
  APP.db.withdrawals=(APP.db.withdrawals||[]).filter(function(x){ return x.id!==id; });
  if(APP.audit) APP.audit('حذف سحب مساهم', APP.money(w.amount)+' في '+APP.fmtDate(w.date));
  APP.rebalanceMonth(w.partnerId, w.date);
  APP.save(); APP.closeOverlay(); APP.toast('اتحذف');
  var back=APP._wdBack; APP._wdBack=null;
  if(back && APP.go){ APP.go(back); } else APP.VIEWS.withdrawals();
};

/* ---------- إعادة حساب المسحوبات على قاعدة السقف الجديدة ----------
   بتعيد تقسيم كل سحب: كام من نصيب ربح الشهر وكام من رأس المال، على السقف الجديد
   (٥٠٪ من نصيب المساهم في الربح المحصّل بعد مصروفات الشهر)، وتعدّل رأس مال كل مساهم
   بالفرق، وتسجّل قبل/بعد في سجل التعديلات. مفيش حاجة بتتغيّر غير بعد تأكيد. */
APP.wdRecalcPlan=function(){
  var plan={openYears:[], lockedYears:[], groups:[], partners:[], recs:0, changed:0, can:false};
  var all=(APP.db.withdrawals||[]).filter(function(w){ return !!w.date; });
  if(!all.length) return plan;
  var ys={}; all.forEach(function(w){ ys[String(APP.yearOf(w.date))]=1; });
  Object.keys(ys).sort().forEach(function(y){
    if(APP.isYearLocked && APP.isYearLocked(+y)) plan.lockedYears.push(y); else plan.openYears.push(y);
  });
  var list=all.filter(function(w){ return plan.openYears.indexOf(String(APP.yearOf(w.date)))>=0; });
  if(!list.length) return plan;
  plan.can=true;
  /* تجميع بالمالك والشهر */
  var byKey={}, order=[];
  list.forEach(function(w){
    var owner=w.memberId? (w.partnerId+'#'+w.memberId) : w.partnerId;
    var k=owner+'|'+APP.monthOf(w.date);
    if(!byKey[k]){ byKey[k]={owner:owner, month:APP.monthOf(w.date), date:w.date, total:0, recs:[]}; order.push(k); }
    byKey[k].recs.push(w);
    byKey[k].total=APP.round2(byKey[k].total+(+w.amount||0));
  });
  order.forEach(function(k){
    byKey[k].recs.sort(function(a,b){
      var d=String(a.date||'').localeCompare(String(b.date||''));
      return d? d : String(a.createdAt||'').localeCompare(String(b.createdAt||''));
    });
  });
  var amt0={}; (APP.db.partners||[]).forEach(function(p){ amt0[p.id]=APP.round2(+p.amount||0); });
  var setAmts=function(a){ (APP.db.partners||[]).forEach(function(p){ if(a[p.id]!==undefined) p.amount=a[p.id]; }); };
  var amounts=JSON.parse(JSON.stringify(amt0)), targets={}, pass;
  try{
    for(pass=0; pass<12; pass++){
      setAmts(amounts);
      var next={}, d1=0;
      order.forEach(function(k){
        var g=byKey[k], cap=APP.monthCap(g.owner, g.date);
        var t=APP.round2(Math.max(0, APP.round2(g.total-cap)));
        next[k]=t;
        d1=Math.max(d1, Math.abs(t-(targets[k]===undefined?0:targets[k])));
      });
      targets=next;
      var a2=JSON.parse(JSON.stringify(amt0));
      order.forEach(function(k){
        var g=byKey[k], pid=APP.wdOwner(g.owner).pid;
        var oldSum=0; g.recs.forEach(function(w){ oldSum=APP.round2(oldSum+APP.round2(w.fromCapital||0)); });
        var diff=APP.round2((targets[k]||0)-oldSum);
        if(Math.abs(diff)>0.005) a2[pid]=APP.round2(Math.max(0, APP.round2((a2[pid]||0)-diff)));
      });
      var d2=0; Object.keys(a2).forEach(function(id){ d2=Math.max(d2, Math.abs(a2[id]-(amounts[id]||0))); });
      amounts=a2;
      if(d1<0.005 && d2<0.005) break;
    }
  } finally { setAmts(amt0); }
  /* الخطة النهائية: توزيع الخصم على السحوبات بالترتيب (القديم الأول) */
  order.forEach(function(k){
    var g=byKey[k];
    setAmts(amounts);
    g.cap=APP.monthCap(g.owner, g.date);
    g.target=APP.round2(Math.max(0, APP.round2(g.total-g.cap)));
    g.share=APP.monthCollectedShare(g.owner, g.date);
    setAmts(amt0);
    var rem=g.target, oldSum=0, changed=false;
    g.items=g.recs.map(function(w){
      var amt=APP.round2(+w.amount||0), old=APP.round2(w.fromCapital||0);
      var c=APP.round2(Math.min(amt, Math.max(0, rem))); rem=APP.round2(rem-c);
      oldSum=APP.round2(oldSum+old);
      if(Math.abs(c-old)>0.005) changed=true;
      return {id:w.id, date:w.date, amount:amt, oldCap:old, newCap:c,
              oldProfit:APP.round2(amt-old), newProfit:APP.round2(amt-c)};
    });
    g.oldSum=oldSum; g.changed=changed;
    plan.recs+=g.items.length;
    g.items.forEach(function(it){ if(Math.abs(it.newCap-it.oldCap)>0.005) plan.changed++; });
    plan.groups.push(g);
  });
  var seen={};
  Object.keys(amt0).forEach(function(id){
    var p=(APP.db.partners||[]).filter(function(x){ return x.id===id; })[0];
    var a0=amt0[id], a1=(amounts[id]===undefined? a0 : amounts[id]);
    if(!p) return;
    var diff=APP.round2(a1-a0);
    plan.partners.push({id:id, name:p.name, oldAmt:a0, newAmt:a1, diff:diff});
    seen[id]=1;
  });
  plan.partners=plan.partners.filter(function(r){ return Math.abs(r.diff)>0.005 || r.oldAmt>0; });
  plan.totalOld=plan.partners.reduce(function(a,r){ return APP.round2(a+r.oldAmt); },0);
  plan.totalNew=plan.partners.reduce(function(a,r){ return APP.round2(a+r.newAmt); },0);
  plan.totalDiff=APP.round2(plan.totalNew-plan.totalOld);
  return plan;
};
APP.wdRecalcPreview=function(){
  var plan=APP.wdRecalcPlan();
  APP._wdRecalc=plan;
  var ov=document.createElement('div'); ov.id='wd-recalc';
  var h='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.wdRecalcClose()">'+APP.BACK+'</button><h1>إعادة حساب المسحوبات</h1></div><div class="scroll">';
  if(!plan.can){
    h+='<div class="card"><div class="empty">مفيش مسحوبات بتاريخ تقدر تتعدل'+(plan.lockedYears.length?(' — سنة '+plan.lockedYears.join(' · ')+' مقفولة'):'')+'</div></div>';
    h+='<button class="btn ghost" onclick="APP.wdRecalcClose()">تمام</button><div style="height:12px"></div></div></div>';
    ov.innerHTML=h; document.body.appendChild(ov); return;
  }
  h+='<div class="card" style="padding:11px 13px"><div class="nm">القاعدة الجديدة</div>'+
     '<div class="meta" style="line-height:1.9">سقف كل شهر = ٥٠٪ من نصيب المساهم في ربح الشهر المحصّل بعد مصروفاته. كل سحب بيتقسم: اللي في حدود السقف من نصيب الربح، والباقي من رأس المال — ورأس المال بينقص بالباقي بس. الشهور: '+plan.openYears.join(' · ')+
     (plan.lockedYears.length? (' — وسنة '+plan.lockedYears.join(' · ')+' مقفولة ومش هتتلمس'):'')+'</div></div>';
  if(!plan.changed){
    h+='<div class="card" style="padding:11px 13px;background:#F3F5F3"><div class="nm" style="color:#1B6B3A">كل المسحوبات متطابقة مع القاعدة</div>'+
       '<div class="meta">'+plan.recs+' سحب اتفحصوا، ومفيش أي خصم محتاج تعديل.</div></div>';
  }
  h+='<div class="sectionhead"><h2>قبل / بعد — رأس مال المساهمين</h2></div>';
  h+='<div class="card" style="padding:0"><table><thead><tr><th>المساهم</th><th>قبل</th><th>بعد</th><th>الفرق</th></tr></thead><tbody>'+
     plan.partners.filter(function(r){ return Math.abs(r.diff)>0.005; }).map(function(r){
       return '<tr><td>'+APP.esc(r.name)+'</td><td class="num">'+APP.money(r.oldAmt)+'</td><td class="num">'+APP.money(r.newAmt)+'</td>'+
              '<td class="num" style="color:#B3261E;font-weight:700">'+(r.diff<0? ('خصم '+APP.money(-r.diff)) : ('رد '+APP.money(r.diff)))+'</td></tr>';
     }).join('')+
     '<tr><td><b>الإجمالي</b></td><td class="num"><b>'+APP.money(plan.totalOld)+'</b></td><td class="num"><b>'+APP.money(plan.totalNew)+'</b></td>'+
     '<td class="num" style="font-weight:700">'+(plan.totalDiff<0? ('خصم '+APP.money(-plan.totalDiff)) : ('رد '+APP.money(plan.totalDiff)))+'</td></tr></tbody></table></div>';
  h+='<div class="sectionhead"><h2>قبل / بعد — كل سحب</h2></div>';
  h+='<div class="card" style="padding:0">'+plan.groups.map(function(g){
    var p=APP.partnerOfId(g.owner), nm=p?p.name:'مساهم';
    return '<div style="padding:10px 13px;border-bottom:1px solid #F1F4F1">'+
      '<div class="nm" style="font-size:12.5px">'+APP.esc(nm)+' · '+APP.monthLabel(g.date)+'</div>'+
      '<div class="meta" style="margin-top:3px">مسحوبات الشهر '+APP.money(g.total)+' · السقف '+APP.money(g.cap)+' · من رأس المال: كان '+APP.money(g.oldSum)+' · بقى <b style="color:#B3261E">'+APP.money(g.target)+'</b></div>'+
      g.items.map(function(it){
        var ch=Math.abs(it.newCap-it.oldCap)>0.005;
        return '<div class="meta" style="margin-top:4px'+(ch?';color:#7A2A24;font-weight:700':'')+'">'+APP.fmtDate(it.date)+' · '+APP.money(it.amount)+
          ' — من الربح: كان '+APP.money(it.oldProfit)+' · بقى '+APP.money(it.newProfit)+
          ' · من رأس المال: كان '+APP.money(it.oldCap)+' · بقى '+APP.money(it.newCap)+'</div>';
      }).join('')+'</div>';
  }).join('')+'</div>';
  h+=(plan.changed
      ? '<button class="btn" onclick="APP.wdRecalcApply()">تأكيد — طبّق التعديل ('+plan.changed+' سحب)</button>'
      : '<button class="btn" onclick="APP.wdRecalcClose()">تمام — مفيش تغيير</button>');
  h+='<button class="btn ghost" onclick="APP.wdRecalcClose()">إلغاء</button><div style="height:14px"></div></div></div>';
  ov.innerHTML=h; document.body.appendChild(ov);
};
APP.wdRecalcClose=function(){ var e=document.getElementById('wd-recalc'); if(e) e.remove(); APP._wdRecalc=null; };
APP.wdRecalcApply=function(){
  var plan=APP._wdRecalc; if(!plan || !plan.can) return;
  var n=0, capLines=[];
  plan.groups.forEach(function(g){
    g.items.forEach(function(it){
      var w=(APP.db.withdrawals||[]).filter(function(x){ return x.id===it.id; })[0];
      if(!w) return;
      if(Math.abs(it.newCap-it.oldCap)<0.005) return;
      w.fromCapital=it.newCap;
      w.note=APP.wdNoteText(w);
      n++;
      if(APP.audit) APP.audit('إعادة حساب سحب على القاعدة الجديدة',
        (APP.partnerOfId(g.owner)||{}).name+' — '+APP.money(it.amount)+' في '+APP.fmtDate(it.date)+
        ' · من رأس المال '+APP.money(it.oldCap)+' ← '+APP.money(it.newCap)+
        ' · من الربح '+APP.money(it.oldProfit)+' ← '+APP.money(it.newProfit));
    });
    if(Math.abs(g.oldSum-g.target)>0.005) capLines.push(APP.partnerOfId(g.owner).name+' · '+APP.monthLabel(g.date)+' · '+APP.money(g.oldSum)+' ← '+APP.money(g.target));
  });
  plan.partners.forEach(function(r){
    if(Math.abs(r.diff)<0.005) return;
    var p=(APP.db.partners||[]).filter(function(x){ return x.id===r.id; })[0];
    if(!p) return;
    p.amount=r.newAmt;
    if(APP.audit) APP.audit((r.diff<0?'سحب من رأس مال مساهم':'رد مبلغ لرأس مال مساهم'),
      p.name+' — '+(r.diff<0?'خصم ':'رد ')+APP.money(Math.abs(r.diff))+' من رأس المال ('+APP.money(r.oldAmt)+' → '+APP.money(r.newAmt)+') · إعادة حساب سقف المسحوبات');
  });
  if(APP.audit) APP.audit('إعادة حساب المسحوبات على القاعدة الجديدة',
    n+' سحب اتعدّل · إجمالي رأس المال '+APP.money(plan.totalOld)+' ← '+APP.money(plan.totalNew)+
    (plan.lockedYears.length? (' · سنة '+plan.lockedYears.join(' · ')+' مقفولة ومتلمستش'):''));
  APP.save();
  APP.wdRecalcClose();
  APP.toast(n? ('اتعدّل '+n+' سحب') : 'مفيش تغيير');
  APP.VIEWS.withdrawals();
};

/* ---------- تقرير/ورقة التصدير ---------- */
if(APP.REPORT_DEFS){
  APP.REPORT_DEFS.push({id:'withdrawals', name:'مسحوبات المساهمين', file:'withdrawals',
    title:'مسحوبات المساهمين حتى '+APP.fmtDate(APP.today()),
    cols:[{h:'التاريخ',w:13},{h:'السنة',w:8},{h:'المساهم',w:24},{h:'المبلغ',w:14},{h:'من الربح',w:14},{h:'من رأس المال',w:14},{h:'ملاحظات',w:30}],
    rows:function(){
      return APP.withdrawalsList().map(function(w){
        var p=APP.partnerOfId(w.partnerId), sp=APP.wdSplit(w);
        return [APP.fmtDate(w.date), String(w.date||'').slice(0,4), p?p.name:'', sp.amount, sp.profit, sp.capital, w.note||''];
      });
    }});
}

})();
