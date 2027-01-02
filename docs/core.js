/* Al-Taysir — core: storage, dates, money, schedule, stats, shell */
(function(){
'use strict';
var KEY='taysir_v1';
var APP = window.APP = {};

function clone(o){ return JSON.parse(JSON.stringify(o)); }

APP.load = function(){
  var raw=null;
  try{ raw=localStorage.getItem(KEY); }catch(e){}
  if(!raw && window.AndroidStore){ try{ raw=AndroidStore.load(); }catch(e){} }
  if(raw){ try{ APP.db=JSON.parse(raw); }catch(e){ APP.db=null; } }
  if(!APP.db) APP.db = clone(window.SEED);
  if(!APP.db.settings) APP.db.settings = clone(window.SEED.settings);
  if(!APP.db.customers) APP.db.customers=[];
  if(!APP.db.contracts) APP.db.contracts=[];
  if(!APP.db.payments) APP.db.payments=[];
  APP.save();
};
APP.save = function(){
  var json=JSON.stringify(APP.db);
  try{ localStorage.setItem(KEY, json); }catch(e){}
  try{ if(window.AndroidStore) AndroidStore.store(json); }catch(e){}
  if(APP._bkTimer) clearTimeout(APP._bkTimer);
  APP._bkTimer=setTimeout(function(){ try{ if(APP.autoBackup) APP.autoBackup(); }catch(e){} }, 4000);
  try{ if(APP.pushDueList) APP.pushDueList(); }catch(e){}
};
/* ملفات النقل تستبعد حالة الترخيص المحلية. التخزين الداخلي يفضل يحفظها. */
function portableSettings(st){
  var clean={};
  Object.keys(st||{}).forEach(function(k){
    if(k!=='license' && k!=='licTrial' && k!=='restoredData' && k!=='__proto__' && k!=='constructor' && k!=='prototype') clean[k]=st[k];
  });
  return clean;
}
APP.portableDb=function(){
  var d=APP.db, out={};
  Object.keys(d||{}).forEach(function(k){
    if(k!=='settings' && k!=='license' && k!=='licTrial' && k!=='__proto__' && k!=='constructor' && k!=='prototype') out[k]=d[k];
  });
  out.settings=portableSettings(d&&d.settings);
  return out;
};
APP.applyImportedData=function(obj){
  var d=obj&&(obj.db||obj);
  if(!d || !Array.isArray(d.customers)||!Array.isArray(d.contracts)||!Array.isArray(d.payments)) throw new Error('bad file');
  if(d.settings!=null && (typeof d.settings!=='object'||Array.isArray(d.settings))) throw new Error('bad settings');
  var prev=(APP.db&&APP.db.settings)||{};
  var imported=Object.assign({},clone(window.SEED.settings||{}),portableSettings(d.settings));
  if(prev.license) imported.license=prev.license;
  if(prev.licTrial) imported.licTrial=prev.licTrial;
  imported.restoredData=true;
  delete d.license; delete d.licTrial;
  d.settings=imported;
  APP.db=d;
  APP.ensurePartners(); APP.save();
};
APP.reset = function(){ APP.db = clone(window.SEED); APP.save(); };
APP.uid = function(p){ return p + Math.random().toString(36).slice(2,8) + Date.now().toString(36).slice(-3); };

/* ---------- money ---------- */
APP.round2 = function(n){ return Math.round((+n||0)*100)/100; };
/* تقريب القسط لفوق لأقرب ١٠ جنيه */
APP.roundUp10 = function(n){ return Math.ceil((+n||0)/10)*10; };
/* مبلغ القسط قبل الفرق: up10 = لفوق لأقرب ١٠ · exact = بالقرش · pound = جنيه صحيح */
APP.installmentBase = function(total, months, mode){
  total=+total||0; months=+months||0;
  if(months<=0) return 0;
  var raw=total/months, base, guard=0;
  if(mode==='ceil10'){
    /* كل الأقساط بنفس المبلغ المقرّب لفوق — من غير قسط أخير مختلف */
    base=APP.roundUp10(raw);
  } else if(mode==='up10'){
    base=APP.roundUp10(raw);
    /* لو القسط الأخير هيطلع أقل من نص قسط عادي، ننزل بالقسط ١٠ جنيه لحد ما يتوازن */
    while(base>10 && (total-base*(months-1)) < base*0.5 && guard++<500) base-=10;
    if(base*(months-1) >= total) base=Math.floor(raw/10)*10;
    if(base<=0) base=Math.floor(raw);
  } else if(mode==='exact'){
    base=Math.floor(raw*100)/100;
  } else {
    base=Math.floor(raw);
  }
  return base;
};
/* رقم تليفون أو أي رقم بيبدأ بـ+ : بنلفّه في اتجاه LTR معزول (LRE…PDF) عشان
   علامة + تفضل في أول الرقم في واجهة عربية — على الشاشة وفي الطباعة والصورة. */
APP.ltrNum = function(s){
  s=String(s==null?'':s);
  if(!/[0-9]/.test(s)) return s;
  if(s.indexOf('\u202A')>=0) return s;
  return '\u202A'+s+'\u202C';
};
APP.isNumish = function(s){
  return /^[\u202A]?\s*[+]?[0-9][0-9\s\-()]{4,}\s*[\u202C]?$/.test(String(s==null?'':s));
};

APP.money = function(n){
  n = APP.round2(n);
  var s = Math.abs(n%1)<0.005 ? n.toFixed(0) : n.toFixed(2);
  return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
};
APP.cur = function(n){ return APP.money(n)+' '+((APP.db.settings.currency)||'ج.م'); };

/* ---------- dates ---------- */
function pad(n){ return ('0'+n).slice(-2); }
APP.iso = function(d){ return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()); };
APP.today = function(){ return APP.iso(new Date()); };
APP.parse = function(s){ var p=(s||'').split('-').map(Number); return new Date(p[0],p[1]-1,p[2]); };
/* تاريخ صالح بصيغة yyyy-mm-dd (بيكشف ٢٠٢٦-٠٢-٣١ وأمثالها) */
APP.dateOK = function(d){
  if(typeof d!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  try{ return APP.iso(APP.parse(d))===d; }catch(e){ return false; }
};
APP.fmtDate = function(s){ if(!s) return '—'; var p=s.split('-'); return (+p[2])+'/'+(+p[1])+'/'+p[0]; };
function dim(y,m){ return new Date(y,m,0).getDate(); }
/* تاريخ التسجيل (regDate): بيتكتب مرة واحدة وقت حفظ العقد ومينفعش يتغيّر بعدها.
   العقد القديم اللي مالوش regDate بيمشي على تاريخ بدايته — فمفيش تقفيل قديم بيتغيّر.
   سنة العقد (التقارير والتقفيل والقفل السنوي) ماشية على تاريخ التسجيل، والجدول والضمان
   على تاريخ بداية العقد. */
/* مطابقة بحث واحدة لكل الشاشات: بتوحّد الهمزات والياء والتاء المربوطة والتشكيل،
   وبتقبل البحث بالاسم أو برقم التليفون (أرقام بس). مستخدمة في العملاء وسجل الدفعات
   وسجل التعديلات والتحصيل والوعود — عشان البحث يبقى بنفس السلوك في كل شاشة. */
APP.arNorm=function(s){
  return String(s==null?'':s)
    .replace(/[\u064B-\u0652\u0640]/g,'')
    .replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه')
    .replace(/\s+/g,' ').trim().toLowerCase();
};
APP.nameMatch=function(name, phone, q){
  var n=APP.arNorm(q);
  if(!n) return true;
  if(APP.arNorm(name).indexOf(n)>=0) return true;
  if(APP.arNorm(name).replace(/ /g,'').indexOf(n.replace(/ /g,''))>=0) return true;
  var qd=String(q||'').replace(/[^0-9]/g,'');
  var ph=String(phone||'').replace(/[^0-9]/g,'');
  return !!(qd && ph && ph.indexOf(qd)>=0);
};
/* ===== بحث موحّد في أي قايمة سجلات =====
   qBox(key, placeholder) -> خانة البحث
   qFilter(key, rows, fn) -> يفلتر بـ fn(row, q)
   qHtml(key, fn)         -> يسجّل دالة رسم القايمة عشان البحث يحدّثها بس */
APP.lsGet=function(k){ return (APP['_ls_'+k]||''); };
APP.lsSet=function(k,v){ APP['_ls_'+k]=v; };
APP.lsHtml=function(k,fn){ APP['_lsH_'+k]=fn; };
APP.lsBox=function(k,ph){
  return '<div class="search" style="margin-bottom:10px"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#9AA69D" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>'+
    '<input id="'+k+'-q" placeholder="'+ph+'" value="'+APP.esc(APP.lsGet(k))+'" oninput="APP.lsType(\''+k+'\',this.value)"></div>';
};
APP.lsType=function(k,v){
  APP.lsSet(k,v);
  var el=document.getElementById(k+'-list'), f=APP['_lsH_'+k];
  if(el && f) el.innerHTML=f();
};
APP.lsFilter=function(k,rows,fn){
  var q=APP.lsGet(k).trim();
  if(!q) return rows;
  return rows.filter(function(r){ return fn(r,q); });
};
APP.lsNote=function(k,n,one){
  var q=APP.lsGet(k).trim();
  if(!q) return '';
  return '<div class="card" style="padding:9px 12px;margin-bottom:8px;background:#F3F8F4;border-color:#DCEBE0"><div style="font-size:11px;color:#3E4C43">نتيجة البحث: '+n+' '+(one||'سجل')+'</div></div>';
};
APP.regDateOf = function(k){ return (k && (k.regDate || k.date)) || ''; };
APP.yearOfContract = function(k){ return APP.yearOf(APP.regDateOf(k)); };

APP.addMonths = function(s,k){
  var p=s.split('-').map(Number), y=p[0], m=p[1], d=p[2];
  var eom = d===dim(y,m);
  var t=new Date(y,m-1+k,1), ty=t.getFullYear(), tm=t.getMonth()+1;
  var nd = eom ? dim(ty,tm) : Math.min(d, dim(ty,tm));
  return ty+'-'+pad(tm)+'-'+pad(nd);
};
APP.monthKey = function(s){ return s ? s.slice(0,7) : ''; };
var AR_MONTHS=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
APP.monthName = function(mk){ var p=mk.split('-'); return AR_MONTHS[(+p[1])-1]+' '+p[0]; };

/* ---------- contract maths (single place for the rules) ---------- */
APP.rules = function(){ return APP.db.settings; };

/* ---------- المرونة: أقصى تمديد لتاريخ السداد + حد منع العمليات ---------- */
APP.EXTEND_MAX = 15;
APP.extendMaxOf = function(k){
  var g = (k && k.extendMax!==undefined && k.extendMax!==null && k.extendMax!=='') ? +k.extendMax : +((APP.db.settings||{}).extendMax);
  if(isNaN(g)) g = APP.EXTEND_MAX;
  return Math.max(0, Math.min(APP.EXTEND_MAX, g));
};
APP.graceDaysOf = function(k){ return 0; };
APP.BLOCK_MIN = 20;   /* أقل حد منع ممكن لعميل بعينه */
APP.BLOCK_MAX = 30;   /* أقصى حد منع ممكن لعميل بعينه */
/* حد منع العمليات: حد خاص بالعميل (٢٠–٣٠) لو متسجل في ملفه، وإلا الحد العام من الإعدادات */
APP.blockDaysIsCustom = function(c){
  if(!c) return false;
  var v=c.blockDays;
  if(v===undefined || v===null || v==='') return false;
  return !isNaN(+v);
};
APP.blockDaysOf = function(c){
  if(APP.blockDaysIsCustom(c)){
    var p = Math.round(+c.blockDays);
    return Math.max(APP.BLOCK_MIN, Math.min(APP.BLOCK_MAX, p));
  }
  var b = +((APP.db.settings||{}).blockDays);
  if(isNaN(b) || b<=0) b = 20;
  return Math.max(1, Math.min(120, b));
};
APP.lateDaysOf = function(due, today){
  if(!due || !today || due>=today) return 0;
  return Math.round((APP.parse(today)-APP.parse(due))/86400000);
};
APP.statusOfIt = function(it, today, grace){
  if((+it.paid||0)+(+it.disc||0) >= it.amount-0.005) return 'paid';
  var late = APP.lateDaysOf(it.due, today);
  it.lateDays = late;
  if(late>0) return 'overdue';
  if(it.due === today) return 'due';
  if(it.paid>0) return 'partial';
  return 'next';
};
/* اسم حالة القسط للعرض — القسط اللي اتغطى بالكامل من تسوية دفعة زيادة يظهر «تسوية» مش «مدفوع» */
APP.itLabel = function(it){ if(it && it.amount<=0.005 && (+it.settled||0)>0.005) return 'تسوية'; return null; };
/* أقصى تأخير عند العميل (بالأيام) — بيحدد هل يتقبل له عقد جديد */
APP.maxLateOf = function(c){
  var ks=APP.contractsOf(c.id), max=0, worst=null;
  ks.forEach(function(k){
    if(k.cancelled || k.freezeFrom) return;
    var st=APP.contractState(k);
    st.sch.forEach(function(it){
      if(it.status==='overdue' && (+it.lateDays||0)>max){ max=+it.lateDays; worst={k:k, n:it.n, due:it.due, amount:APP.round2(it.amount-it.paid)}; }
    });
  });
  return {days:max, item:worst};
};
APP.blockedForNew = function(c){
  var m=APP.maxLateOf(c), lim=APP.blockDaysOf(c), cus=APP.blockDaysIsCustom(c);
  return (m.days>lim) ? {blocked:true, days:m.days, limit:lim, custom:cus, item:m.item} : {blocked:false, days:m.days, limit:lim, custom:cus, item:m.item};
};

APP.contractTotal = function(cash, deposit, markupPct, depDeduct){
  var s=APP.rules();
  var on = (depDeduct===undefined) ? (s.depositDeductsFromTotal!==false) : !!depDeduct;
  var dep = on ? (+deposit||0) : 0;
  var base = (+cash||0) - dep;
  var total = base * (1 + (+markupPct||0)/100);
  return APP.round2(total);
};

/* ---------- نسبة المكسب: كتابة حرة + مدى مسموح ---------- */
APP.MARKUP_MIN = 0;
APP.MARKUP_MAX = 300;
APP.markupInfo = function(v){
  var raw = (v===''||v===null||v===undefined) ? 0 : +v;
  if(isNaN(raw)) raw = 0;
  var bad = raw < APP.MARKUP_MIN || raw > APP.MARKUP_MAX;
  var clamped = Math.max(APP.MARKUP_MIN, Math.min(APP.MARKUP_MAX, raw));
  return {raw:raw, v:APP.round2(clamped), bad:bad};
};
/* القايمة الجاهزة (أزرار سريعة) — لو اتفرّغت بترجع للافتراضي */
APP.markupPresets = function(){
  var p = APP.db && APP.db.settings && APP.db.settings.markupPresets;
  var out = (p||[]).map(function(x){ return +x; }).filter(function(x){ return !isNaN(x) && x>=APP.MARKUP_MIN && x<=APP.MARKUP_MAX; });
  out.sort(function(a,b){ return a-b; });
  return out.length ? out : [15,30,45,60];
};
APP.addMarkupPreset = function(v){
  var mi = APP.markupInfo(v);
  if(!mi.raw){ APP.toast('اكتب نسبة الأول'); return; }
  if(mi.bad){ APP.toast('النسبة لازم تكون من 0 لـ 300٪'); return; }
  var list = APP.markupPresets();
  if(list.filter(function(x){ return +x===+mi.v; }).length){ APP.toast('النسبة دي موجودة بالفعل'); return; }
  if(list.length>=6){ APP.toast('الحد ٦ أزرار — امسح واحدة الأول'); return; }
  list.push(mi.v); list.sort(function(a,b){ return a-b; });
  APP.db.settings.markupPresets = list; APP.save();
  APP.toast('اتضافت نسبة '+APP.money(mi.v)+'%'); APP.VIEWS.settings();
};
APP.delMarkupPreset = function(v){
  var list = APP.markupPresets().filter(function(x){ return +x!==+v; });
  if(!list.length){ APP.toast('سيب زرار واحد على الأقل'); return; }
  APP.db.settings.markupPresets = list; APP.save();
  APP.toast('اتمسحت نسبة '+APP.money(+v)+'%'); APP.VIEWS.settings();
};

APP.schedule = function(k){
  /* جدول مستورد من ملف (استيراد Excel): بيتمشي زي ما هو — بنفس التواريخ والمبالغ */
  if(k && k.schedFix && k.schedFix.length){
    return k.schedFix.map(function(it,i){ return {n:i+1, due:it.due, amount:APP.round2(it.amount), fixed:true}; });
  }
  var months=+k.months||0;
  if(!months || !k.date) return [];
  var total=APP.round2(k.total);
  var out=[], i, amount;
  var mode = (k && k.roundMode) || (APP.rules().installmentRounding||'pound');
  var base = APP.installmentBase(total, months, mode);
  for(i=1;i<=months;i++){
    amount = (mode==='ceil10') ? base : ((i===months) ? APP.round2(total - base*(months-1)) : base);
    var due=APP.addMonths(k.date,i);
    if(k.shiftDays) due=APP.addDays(due, +k.shiftDays||0);
    out.push({n:i, due:due, amount:amount});
  }
  /* أقساط مثبتة (المستخدم كتب مبلغها): بتغلب الحساب وبتفضل زي ما هي من غير تقريب */
  if(k && k.instAmts){
    out.forEach(function(it){
      var v=k.instAmts[it.n];
      if(v!==undefined && v!==null && v!==''){
        it.amount=APP.round2(+v||0);
        it.fixed=true;
      }
    });
  }
  return out;
};

/* تثبيت جدول العقد: بياخد الأقساط زي ما هي دلوقتي (بعد التقريب وأي تعديل إجمالي)
   ويحفظها بالأرقام بالظبط، فمابيتغيّرش مبلغ أي قسط تاني بعد كده.
   بيرجّع خريطة الأرقام: {رقم القسط: المبلغ} */
APP.freezeSchedule=function(k){
  if(!k) return null;
  if(k.schedFix && k.schedFix.length) return null;      /* جدول مستورد — مثبت أصلاً */
  /* بنجمّد الجدول النهائي اللي المستخدم شايفه بالظبط (بعد التعديل والتقريب)،
     والتعديل المسجّل بيتصفّر لأنه بقى مدموج جوه الأقساط — فمفيش فرق يتورّث لتعديل جاي. */
  var sch=APP.contractSchFinal(k);
  if(!sch.length) return null;
  var m={};
  sch.forEach(function(it){ m[it.n]=APP.round2(it.amount); });
  k.instAmts=m;
  k.adjTotal=0;
  k.total=APP.schTotal(sch);
  if(+k.months!==sch.length) k.months=sch.length;
  return m;
};

APP.paidOf = function(contractId){
  var t=0, i, p=APP.db.payments;
  for(i=0;i<p.length;i++) if(p[i].contractId===contractId) t+=+p[i].amount||0;
  return APP.round2(t);
};

/* تعديل عقد: الفرق بين الإجمالي القديم والجديد يتحط على آخر قسط غير مدفوع */
APP.applyAdj = function(sch, adj){
  var i, tgt=-1;
  if(!adj) return sch;
  for(i=sch.length-1;i>=0;i--){ if((sch[i].paid||0) < sch[i].amount-0.005){ tgt=i; break; } }
  if(tgt<0){
    var last=sch[sch.length-1];
    sch.push({n:sch.length+1, due:(last?APP.addMonths(last.due,1):APP.today()), amount:0, paid:0, adj:0});
    tgt=sch.length-1;
  }
  sch[tgt].amount=APP.round2(sch[tgt].amount+adj);
  sch[tgt].adj=APP.round2((sch[tgt].adj||0)+adj);
  if(sch[tgt].amount < (sch[tgt].paid||0)-0.005){
    var rest=APP.round2(sch[tgt].amount-(sch[tgt].paid||0));
    sch[tgt].amount=APP.round2(sch[tgt].paid||0);
    var l2=sch[sch.length-1];
    sch.push({n:sch.length+1, due:APP.addMonths(l2.due,1), amount:rest, paid:0, adj:rest});
  }
  return sch;
};

/* تقريب الأقساط لـ١٠ — القسط اللي عليه أي دفعة بيفضل بمبلغه المسجل، وأي قسط غير مدفوع بيتقرّب لفوق
   لأقرب ١٠ وبيفضل بالرقم ده. مفيش تسوية تقريب في آخر قسط: إجمالي العقد = مجموع الأقساط
   (الاستثناء الوحيد: زيادة دفعة اتخصمت من مبلغ آخر قسط — شوف APP.allocPaySlices). */
APP.roundUnpaid = function(sch){
  (sch||[]).forEach(function(it){
    if(it.fixed) return;                /* قسط مستورد من ملف — بيفضل بمبلغه زي ما هو */
    if((+it.paid||0) > 0.005) return;   /* عليه دفعة — بيفضل بمبلغه */
    if(it.adj) return;                  /* قسط اتعدّل يدويًا بتعديل عقد — بيفضل بالرقم المحسوب */
    if(it.settled) return;              /* قسط اتخصم منه تسوية دفعة زيادة — بيفضل بالرقم المحسوب */
    if(it.advCut) return;               /* مبلغه اتخصم منه زيادة دفعة — بيفضل بالرقم بالظبط، مفيش تقريب */
    it.amount = APP.roundUp10(it.amount);
  });
  return sch;
};
/* إجمالي العقد = مجموع الأقساط */
APP.schTotal = function(sch){
  var t=0; (sch||[]).forEach(function(it){ t=APP.round2(t+(+it.amount||0)); }); return t;
};

/* ---------- فحص مطابقة الإجمالي لمجموع الأقساط ----------
   الإجمالي المخزّن (k.total) + أي تعديل (k.adjTotal) لازم يساوي مجموع الأقساط.
   لو فيه فرق، العقد بيتعلّم ويظهر في «فحص إجمالي العقود» — ومحدش بيلمس بياناته غير لما المستخدم يدوس إصلاح. */
APP.contractSchFinal = function(k){
  if(!k) return [];
  var ks=APP.contractState(k);          /* نفس الجدول اللي بيظهر في الكارت والكشف والطباعة بالظبط */
  return (ks.sch||[]).map(function(it){ return {n:it.n, due:it.due, amount:APP.round2(it.amount)}; });
};
APP.totalGapOf = function(k){
  if(!k || k.cancelled) return null;
  /* إعادة الجدولة والجدول المستورد والخصومات: الجدول فيها متعمد يختلف عن الإجمالي الأصلي — مش فرق غلط */
  if(k.schedFix && k.schedFix.length) return null;
  if(APP.rescheduleOf && APP.rescheduleOf(k)) return null;
  var _ks0=APP.contractState(k);
  if((+_ks0.discount||0)>0.005) return null;
  /* الزيادة اللي اتخصمت من مبلغ آخر قسط: مجموع الأقساط أقل من الإجمالي بمقدارها — فرق متعمد مش غلط */
  if((+_ks0.advCut||0)>0.005) return null;
  var sch=APP.contractSchFinal(k);
  if(!sch.length) return null;
  var sum=APP.schTotal(sch);
  var raw=APP.round2(+k.total||0);
  var adj=APP.round2(+k.adjTotal||0);
  var shown=APP.round2(raw+adj);          /* الإجمالي اللي بيتعرض في «خيارات» العقد */
  if(Math.abs(shown-sum)<=0.005 && Math.abs(adj)<=0.005) return null;
  var target=null;
  for(var i=sch.length-1;i>=0;i--){ if((+sch[i].paid||0) < sch[i].amount-0.005){ target=sch[i]; break; } }
  return {stored:shown, raw:raw, adj:adj, schedule:sum, diff:APP.round2(sum-raw), months:sch.length,
          target:target?{n:target.n, due:target.due, amount:APP.round2(target.amount)}:null};
};
APP.totalGaps = function(){
  var out=[];
  (APP.db.contracts||[]).forEach(function(k){
    var g=APP.totalGapOf(k);
    if(g) out.push({k:k, c:APP.customerOf(k.customerId), g:g});
  });
  out.sort(function(a,b){ return Math.abs(b.g.diff)-Math.abs(a.g.diff); });
  return out;
};
/* الإصلاح: أرقام الجدول النهائية (بعد التعديل) بتتثبت على العقد، الإجمالي = مجموع الأقساط، والتعديل بيتصفّر
   لأنه بقى مدموج جوه الأقساط — فمفيش فرق يتورّث تاني. */
APP.foldContractTotals = function(k){
  if(!k) return null;
  var sch=APP.contractSchFinal(k);
  if(!sch.length) return null;
  var before=APP.round2(+k.total||0);
  var sum=APP.schTotal(sch);
  var m={};
  sch.forEach(function(it){ m[it.n]=APP.round2(it.amount); });
  k.instAmts=m;
  k.adjTotal=0;
  k.total=sum;
  if(+k.months!==sch.length) k.months=sch.length;
  return {before:before, after:sum, diff:APP.round2(sum-before), lastN:sch[sch.length-1].n,
          target:sch[sch.length-1]};
};

/* دفعات العقد مرتبة بالتاريخ (وبالرقم لو نفس اليوم) */
APP.paymentsOf = function(contractId){
  return (APP.db.payments||[]).filter(function(p){ return p.contractId===contractId; })
    .slice().sort(function(a,b){
      var d=String(a.date||'').localeCompare(String(b.date||''));
      return d!==0 ? d : String(a.id||'').localeCompare(String(b.id||''));
    });
};
/* ===== وقت إدخال الدفعة (مختلف عن تاريخ الدفعة) =====
   createdAt بيتسجل أوتوماتيك لحظة تسجيل الدفعة، وما بيتغيّرش لو تاريخ الدفعة اتعدّل بعدين.
   الدفعة القديمة اللي اتسجلت قبل الميزة دي ملهاش وقت إدخال → «غير معروف»، ومابتكسرش أي حساب. */
APP.payEntryAt = function(p){
  var v=(p && (p.createdAt || p.enteredAt)) || '';
  if(!v) return null;
  var d=new Date(v);
  if(isNaN(d.getTime())) return null;
  return d;
};
/* يوم الإدخال بتوقيت الجهاز (مش UTC) بصيغة YYYY-MM-DD */
APP.payEntryDay = function(p){
  var d=APP.payEntryAt(p); if(!d) return '';
  return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);
};
/* «31 ديسمبر» أو «31 ديسمبر 2025» لو سنة الإدخال مختلفة عن سنة الدفعة */
APP.payEntryLabel = function(p){
  var day=APP.payEntryDay(p);
  if(!day) return '';
  var y=day.slice(0,4), payY=String((p&&p.date)||'').slice(0,4);
  var mn=APP.monthName(day.slice(0,7)).split(' ')[0];
  return (+day.slice(8,10))+' '+mn+((payY && y!==payY)?(' '+y):'');
};
/* سطر جاهز: «أُدخلت يوم 31 ديسمبر» — بيرجع فاضي لو الدفعة متسجلة في نفس يوم تاريخها */
APP.payEntryNote = function(p){
  var day=APP.payEntryDay(p);
  if(!day) return '';
  if(day===String((p&&p.date)||'')) return '';
  return 'أُدخلت يوم '+APP.payEntryLabel(p);
};
/* سطر التفاصيل في شاشة تعديل الدفعة — بيفرّق بين «قديمة من غير وقت إدخال» و«متسجلة في نفس اليوم» */
APP.payEntryLine = function(p){
  if(!APP.payEntryDay(p)) return 'أُدخلت: غير معروف';
  return APP.payEntryNote(p);
};
/* نص عمود التصدير */
APP.payEntryText = function(p){
  var day=APP.payEntryDay(p);
  if(!day) return 'غير معروف';
  return APP.fmtDate(day);
};
/* لدفعة لسه بتتسجل دلوقتي: نفس الحسبة من غير ما يكون ليها كائن بعد */
APP.payEntryNoteForDate = function(payDate){
  var now=new Date();
  var day=now.getFullYear()+'-'+('0'+(now.getMonth()+1)).slice(-2)+'-'+('0'+now.getDate()).slice(-2);
  if(!payDate || day===payDate) return '';
  return 'أُدخلت يوم '+APP.payEntryLabel({createdAt:now.toISOString(), date:payDate});
};

/* توزيع الدفعات: كل دفعة تتحسب على القسط الحالي لحد مبلغه، وأي زيادة بتتخصم من مبالغ الأقساط الأخيرة
   من الآخر للورا (قرار أحمد ٢ يناير ٢٠٢٧: «تتحسب من الأشهر الأخيرة للتسوية لعدم حدوث خطأ»):
   آخر قسط مبلغه بيقل بالزيادة، ولو خلص يبقى صفر واللي قبله ياخد الباقي، وهكذا لحد ما الزيادة تخلص.
   الإجمالي والربح ونسب التوزيع والخزنة والمحصّل ما بيتغيّرش: اللي بيتغيّر هو مبلغ القسط نفسه (بيقل)
   وبيتسجل عليه «مدفوع مقدمًا». أي زيادة أكبر من مجموع الأقساط الباقية بتبقى رصيد للعميل. */
/* نفس محرك التوزيع، بس بيرجّع كمان شرائح: كل مبلغ واتحسب على أي قسط وفي أي تاريخ دفع.
   ده اللي بيخلّي ربح كل دفعة يتحسب على تاريخ استحقاق القسط (شوف APP.realizedIn). */
APP.allocPaySlices = function(sch, pays){
  var n=(sch||[]).length, i, ptr=0, prepaid=0, slices=[];
  /* سماحية إغلاق القسط: لو فاضل حتة صغيرة (تقريب كاش) القسط بيتقفل على اللي اتدفع فعلاً */
  var tolOf=function(amt){ return Math.max(2, Math.min(10, APP.round2((+amt||0)*0.01))); };
  var closeIfTiny=function(){
    if(ptr>=n) return;
    var left=APP.round2(sch[ptr].amount-(+sch[ptr].paid||0));
    if(left<=0.005) { ptr++; return; }
    if((+sch[ptr].paid||0)>0.005 && left<=tolOf(sch[ptr].amount)){
      /* الباقي الصغير بيتسجل خصم ظاهر على القسط نفسه — مبلغ القسط الأصلي بيفضل زي ما هو */
      sch[ptr].disc=APP.round2((+sch[ptr].disc||0)+left);
      ptr++;
    }
  };
  (sch||[]).forEach(function(it){ it.paid=0; });
  (pays||[]).forEach(function(p){
    var rem=APP.round2(+p.amount||0);
    if(rem<=0.005) return;
    while(ptr<n && APP.round2(sch[ptr].amount-(+sch[ptr].paid||0))<=0.005) ptr++;
    if(ptr<n){
      var due=APP.round2(sch[ptr].amount-(+sch[ptr].paid||0));
      var take=Math.min(due, rem);
      sch[ptr].paid=APP.round2((+sch[ptr].paid||0)+take);
      slices.push({n:sch[ptr].n, due:sch[ptr].due, date:(p.date||''), amount:APP.round2(take)});
      rem=APP.round2(rem-take);
      if(sch[ptr].paid >= sch[ptr].amount-0.005) ptr++;
      else closeIfTiny();
    }
    /* الزيادة بتتخصم من مبالغ الأقساط الأخيرة من الآخر للورا: آخر قسط الأول، ولو خلص يبقى صفر
       واللي قبله ياخد الباقي، وهكذا. مبلغ القسط هو اللي بيقل، والمدفوع عليه ما بيتغيّرش. */
    for(i=n-1;i>=0 && rem>0.005;i--){
      var room=APP.round2(sch[i].amount-(+sch[i].paid||0));
      if(room<=0.005) continue;
      var cut=Math.min(room, rem);
      sch[i].amount=APP.round2(sch[i].amount-cut);
      sch[i].advCut=APP.round2((+sch[i].advCut||0)+cut);
      slices.push({n:sch[i].n, due:sch[i].due, date:(p.date||''), amount:APP.round2(cut)});
      rem=APP.round2(rem-cut);
      prepaid=APP.round2(prepaid+cut);
    }
    /* زيادة عن إجمالي العقد كله: مالهاش قسط، فبتتحسب في تاريخ الدفع نفسه (رصيد للعميل) */
    if(rem>0.005) slices.push({n:null, due:'', date:(p.date||''), amount:rem});
  });
  /* تنفيذ القرار: مبلغ آخر قسط بيقل بالمقدار اللي اتحسب عليه زيادة، والمدفوع عليه بيقل بنفس المقدار،
     فالمتبقي عليه ما بيتغيّرش. القيمة اللي اتخصمت بترجع تتضاف على إجمالي الجدول (schedTotal) عشان
     إجمالي العقد يفضل زي ما هو بالظبط. */
  /* مجموع اللي اتخصم من مبالغ الأقساط — بيتضاف على إجمالي الجدول عشان إجمالي العقد يفضل زي ما هو */
  var advCut=0, advCredit=0;
  (sch||[]).forEach(function(it){ advCut=APP.round2(advCut+(+it.advCut||0)); });
  (slices||[]).forEach(function(sl){ if(sl.n===null) advCredit=APP.round2(advCredit+sl.amount); });
  return {prepaid:prepaid, advCut:advCut, advCredit:advCredit, slices:slices};
};
APP.allocPay = function(sch, pays){ return APP.allocPaySlices(sch, pays).prepaid; };

/* تاريخ حساب ربح الشريحة: تاريخ استحقاق القسط اللي الدفعة غطته.
   ولو الدفعة اتأخرت عن الاستحقاق، الربح بيتحسب في يوم الدفع — الكاش ما بيسبقش الربح أبدًا.
   يعني ربح الفترة = ربح الفلوس اللي اتقبضت فعلًا، بس متوزّع على شهور استحقاق الأقساط. */
APP.profitDateOf = function(due, payDate){
  due=String(due||''); payDate=String(payDate||'');
  if(!due) return payDate;
  if(!payDate) return due;
  return payDate>due ? payDate : due;
};
/* ===== ربح الفترة =====
   تاريخ سريان قاعدة «الربح على تاريخ استحقاق القسط» = 2027-01-01.
   كل اللي قبل التاريخ ده بيتحسب بالطريقة القديمة بالحرف (الربح على تاريخ الدفع) — صفر فرق.
   من التاريخ ده ورايح: كل دفعة بتتوزع على الأقساط اللي غطتها، وربحها بيتحسب في تاريخ استحقاق القسط
   وبشرط ما يسبقش تاريخ الدفع (الكاش ما بيسبقش الربح).
   أي شريحة اتدفعت قبل تاريخ السريان بتفضل محسوبة بالقديم ومابتتحسبش تاني في الجديد (مفيش ازدواج). */
APP.PROFIT_RULE_FROM = '2027-01-01';

/* الطريقة القديمة: الربح على تاريخ الدفع — مستخدمة لكل الفترات اللي قبل تاريخ السريان */
APP.realizedInByPay = function(from, to){
  var byId=Object.create(null), per=Object.create(null), sum=0;
  (APP.db.contracts||[]).forEach(function(k){ byId[k.id]=k; });
  (APP.db.payments||[]).forEach(function(p){
    var k=byId[p.contractId]; if(!k) return;
    var regD=APP.regDateOf(k);
    if(!regD || regD>to) return;
    var d=p.date||regD;
    if(!d || d<from || d>to) return;
    per[k.id]=APP.round2((per[k.id]||0)+(+p.amount||0));
  });
  Object.keys(per).forEach(function(id){ sum=APP.round2(sum+APP.round2(per[id]*APP.rateOf(byId[id]))); });
  return sum;
};

/* الطريقة الجديدة: الربح على تاريخ استحقاق القسط — للفترات من تاريخ السريان ورايح */
APP.realizedInByDue = function(from, to){
  var cut=APP.PROFIT_RULE_FROM, sum=0;
  var nFrom=(from>cut)? from : cut;
  if(nFrom>to) return 0;
  var seen=Object.create(null);
  (APP.db.contracts||[]).forEach(function(k){
    var regD=APP.regDateOf(k);
    if(!regD || regD>to) return;
    seen[k.id]=1;
    var sch=APP.schedule(k);
    if(!sch.length) return;
    var al=APP.allocPaySlices(sch, APP.paymentsOf(k.id)), paidIn=0;
    (al.slices||[]).forEach(function(sl){
      if(!sl.date || sl.date<cut) return;          /* اتقبضت قبل السريان → محسوبة بالقديم */
      var d=APP.profitDateOf(sl.due, sl.date);
      if(d && d>=nFrom && d<=to) paidIn=APP.round2(paidIn+sl.amount);
    });
    if(paidIn>0) sum=APP.round2(sum+APP.round2(paidIn*APP.rateOf(k)));
  });
  /* عقد من غير جدول (مالوش تاريخ بداية): مفيش استحقاق نتحسب عليه، فبيمشي على تاريخ الدفع */
  (APP.db.contracts||[]).forEach(function(k){
    if(seen[k.id]) return;
    var regD=APP.regDateOf(k);
    if(!regD || regD>to) return;
    var paidIn=0;
    (APP.paymentsOf(k.id)||[]).forEach(function(p){
      var d=p.date||regD;
      if(d && d>=nFrom && d<=to) paidIn=APP.round2(paidIn+(+p.amount||0));
    });
    if(paidIn>0) sum=APP.round2(sum+APP.round2(paidIn*APP.rateOf(k)));
  });
  return sum;
};

/* الواجهة اللي الكل بينادي عليها: بتفصل الفترة عند تاريخ السريان لو لزم */
APP.realizedIn = function(from, to){
  var cut=APP.PROFIT_RULE_FROM;
  if(!cut || to<cut) return APP.realizedInByPay(from,to);
  var sum=0;
  if(from<cut){
    var dayBefore=APP.iso(new Date(APP.parse(cut)-86400000));
    sum=APP.round2(sum+APP.realizedInByPay(from, dayBefore));
  }
  sum=APP.round2(sum+APP.realizedInByDue(from,to));
  return sum;
};

APP.contractState = function(k){
  var sch=APP.schedule(k), paid=APP.paidOf(k.id), today=APP.today(), i, it;
  var overdue=0, overdueAmt=0, dueToday=0, dueTodayAmt=0, next=null, remaining=0, graceCnt=0, graceAmt=0, maxLate=0;
  var adj=APP.round2(+k.adjTotal||0);
  var _al = sch.length ? APP.allocPaySlices(sch, APP.paymentsOf(k.id)) : {prepaid:0, advCut:0};
  var prepaid = _al.prepaid, advCut = APP.round2(_al.advCut||0), advCredit = APP.round2(_al.advCredit||0);
  if(adj) sch=APP.applyAdj(sch, adj);
  sch=APP.roundUnpaid(sch);
  var grace=APP.graceDaysOf(k);
  for(i=0;i<sch.length;i++){
    it=sch[i];
    it.status=APP.statusOfIt(it, today, grace);
    if(k.freezeFrom && it.status!=='paid') it.status='next';
    if(it.status==='overdue'){ overdue++; overdueAmt=APP.round2(overdueAmt+it.amount-it.paid); if((+it.lateDays||0)>maxLate) maxLate=+it.lateDays; }
    if(it.status==='grace'){ graceCnt++; graceAmt=APP.round2(graceAmt+it.amount-it.paid); }
    if(it.status==='due'){ dueToday++; dueTodayAmt=APP.round2(dueTodayAmt+it.amount-it.paid); }
    if(it.status!=='paid' && !next) next=it;
    remaining=APP.round2(remaining+it.amount-it.paid-(+it.disc||0));
  }
  var roundDisc=0;
  for(i=0;i<sch.length;i++) roundDisc=APP.round2(roundDisc+(+sch[i].disc||0));
  /* إجمالي العقد = مجموع الأقساط + الزيادة اللي اتخصمت من مبلغ آخر قسط — الإجمالي بيفضل زي ما هو */
  var total = sch.length ? APP.round2(APP.schTotal(sch)+advCut) : APP.round2((+k.total||0)+adj);
  var balance=APP.round2(total-paid-roundDisc);
  return {sch:sch, paid:paid, prepaid:prepaid, advCut:advCut, advCredit:advCredit, adjTotal:adj, roundDisc:roundDisc, discount:roundDisc,
          total:total, baseTotal:APP.round2((+k.total||0)+adj),
          balance:balance<0?0:balance, credit:balance<0?APP.round2(-balance):0,
          overdue:overdue, overdueAmt:overdueAmt, dueToday:dueToday, dueTodayAmt:dueTodayAmt,
          grace:graceCnt, graceAmt:graceAmt, graceDays:grace, maxLate:maxLate,
          next:next, remaining:remaining, progress: (total? Math.min(100, Math.round(paid/total*100)) : 0)};
};

/* بنود إجماليات العقد في الطباعة/الكشف — بتظهر سطر الخصم لو فيه باقي صغير اتخصم */
APP.ctTotals = function(ks){
  var t=[['إجمالي العقد', ks.total], ['المدفوع', ks.paid]];
  if((+ks.advCut||0)>0.005) t.push(['منها زيادة اتخصمت من آخر قسط', ks.advCut]);
  if((+ks.roundDisc||0)>0.005) t.push(['خصم تقريب', ks.roundDisc]);
  t.push(['المتبقي', ks.balance]);
  return t;
};

APP.customerOf = function(id){ var c=APP.db.customers; for(var i=0;i<c.length;i++) if(c[i].id===id) return c[i]; return null; };
APP.contractsOf = function(cid){ return APP.db.contracts.filter(function(k){ return k.customerId===cid; }); };
APP.customerState = function(c){
  var ks=APP.contractsOf(c.id), bal=0, od=0, odCnt=0, due=0, dueCnt=0, next=null, nextAmt=0, paid=0, total=0, gr=0, grCnt=0, maxLate=0, credit=0, i, j, st, it;
  var oldestOD=null, lastPay=null, ids={}, p, today0=APP.today(), upDue=null, upAmt=0;
  for(i=0;i<ks.length;i++){
    st=APP.contractState(ks[i]);
    bal=APP.round2(bal+st.balance); od=APP.round2(od+st.overdueAmt); odCnt+=st.overdue;
    due=APP.round2(due+st.dueTodayAmt); dueCnt+=st.dueToday;
    paid=APP.round2(paid+st.paid); total=APP.round2(total+st.total);
    credit=APP.round2(credit+(st.credit||0));
    gr=APP.round2(gr+(st.graceAmt||0)); grCnt+=(st.grace||0); if((+st.maxLate||0)>maxLate) maxLate=+st.maxLate;
    if(st.next && (!next || st.next.due<next)){ next=st.next.due; nextAmt=APP.round2(st.next.amount-(st.next.paid||0)); }
    for(j=0;j<st.sch.length;j++){
      it=st.sch[j];
      if(it.status==='overdue' && (!oldestOD || it.due<oldestOD)) oldestOD=it.due;
      if(it.paid < it.amount-0.005 && it.due >= today0 && (!upDue || it.due<upDue)){ upDue=it.due; upAmt=APP.round2(it.amount-it.paid); }
    }
  }
  for(i=0;i<ks.length;i++) ids[ks[i].id]=1;
  var pays=APP.db.payments||[];
  for(i=0;i<pays.length;i++){
    p=pays[i];
    if(!ids[p.contractId]) continue;
    if(!lastPay || (p.date||'')>=(lastPay.date||'')) lastPay={amount:APP.round2(p.amount), date:p.date||'', contractId:p.contractId};
  }
  var lateDays = oldestOD ? Math.max(0, Math.round((APP.parse(APP.today())-APP.parse(oldestOD))/86400000)) : 0;
  return {contracts:ks, balance:bal, credit:credit, overdueAmt:od, overdueCount:odCnt, dueAmt:due, dueCount:dueCnt,
          graceAmt:gr, graceCount:grCnt, maxLate:maxLate,
          next:next, nextAmt:nextAmt, nextUp:upDue, nextUpAmt:upAmt, lastPay:lastPay, paid:paid, total:total, oldestOverdue:oldestOD, lateDays:lateDays};
};

/* تجميع العقود المفتوحة لعميل واحد — العقد المفتوح = مش ملغي والرصيد لسه فيه.
   المقفول/المسدد (الرصيد صفر) مش داخل في الحساب، والمجمّد بيدخل لأنه لسه عليه فلوس. */
APP.openAggOf = function(cid){
  var o={count:0, monthly:0, balance:0, paid:0, total:0, closed:0, contracts:[]};
  APP.contractsOf(cid).forEach(function(k){
    if(k.cancelled){ o.closed++; return; }
    var ks=APP.contractState(k);
    if(ks.balance<=0.5){ o.closed++; return; }
    o.contracts.push(k);
    o.count++;
    o.monthly=APP.round2(o.monthly + (ks.sch.length ? ks.sch[0].amount : 0));
    o.balance=APP.round2(o.balance + ks.balance);
    o.paid=APP.round2(o.paid + ks.paid);
  });
  o.total=APP.round2(o.paid + o.balance);
  return o;
};

/* تصنيف العميل من بياناته نفسها: مشكلة = 3 أقساط متأخرة أو تأخير أكتر من 60 يوم */
APP.custClass = function(st){
  if(st.overdueCount>=3 || (+st.lateDays||0)>60) return {key:'bad', label:'مشكلة'};
  if(st.overdueCount>0) return {key:'late', label:'متأخر'};
  return {key:'good', label:'منتظم'};
};
/* عقود قربت تخلص: باقي قسط أو قسطين — من غير المجمّد والملغي */
APP.nearDoneContracts = function(maxLeft){
  var lim=maxLeft||2, out=[];
  (APP.db.contracts||[]).forEach(function(k){
    if(k.freezeFrom || k.cancelled) return;
    var ks=APP.contractState(k);
    if(ks.balance<=0.5) return;
    var left=0, nx=null;
    ks.sch.forEach(function(it){
      if(it.paid >= it.amount-0.005) return;
      left++;
      if(!nx) nx={due:it.due, amount:APP.round2(it.amount-(it.paid||0))};
    });
    if(left>0 && left<=lim) out.push({k:k, c:APP.customerOf(k.customerId), left:left, next:nx});
  });
  out.sort(function(a,b){ return a.next.due<b.next.due?-1:1; });
  return out;
};

/* عيد ميلاد العميل: تاريخه، عيده الجاي، باقي كام يوم، وسنه */
APP.birthInfo = function(c){
  if(!c || !c.birth) return null;
  var p=(c.birth||'').split('-').map(Number);
  if(p.length<3 || !p[0] || !p[1] || !p[2]) return null;
  var t=APP.today().split('-').map(Number);
  var mm=('0'+p[1]).slice(-2), dd=('0'+p[2]).slice(-2);
  var next=t[0]+'-'+mm+'-'+dd;
  if(next < APP.today()) next=(t[0]+1)+'-'+mm+'-'+dd;
  var days=Math.round((APP.parse(next)-APP.parse(APP.today()))/86400000);
  var hadBirthday = (p[1]<t[1]) || (p[1]===t[1] && p[2]<=t[2]);
  var age=t[0]-p[0]-(hadBirthday?0:1);
  return {date:c.birth, next:next, days:days, age:age, today:days===0};
};
/* «باقي يوم / يومين / N أيام» */
APP.daysLeftTxt = function(n){
  n=+n||0;
  if(n<=0) return 'النهاردة';
  if(n===1) return 'باقي يوم';
  if(n===2) return 'باقي يومين';
  if(n<=10) return 'باقي '+n+' أيام';
  return 'باقي '+n+' يوم';
};
APP.upcomingBirthdays = function(days){
  var lim=days||14, out=[];
  (APP.db.customers||[]).forEach(function(c){
    var b=APP.birthInfo(c);
    if(b && b.days<=lim) out.push({c:c, b:b});
  });
  out.sort(function(x,y){ return x.b.days-y.b.days; });
  return out;
};

APP.daysSince = function(s){
  if(!s) return null;
  return Math.round((APP.parse(APP.today())-APP.parse(s))/86400000);
};

APP.stats = function(){
  var today=APP.today(), mk=today.slice(0,7);
  var out={balance:0, overdueAmt:0, overdueCount:0, overdueCustomers:0, dueAmt:0, dueCount:0,
           collectedMonth:0, collectedCount:0, contracts:0, newMonth:0, customers:APP.db.customers.length,
           profitExpected:0, goodsValue:0, totalSold:0};
  var i, st, c, seen={};
  for(i=0;i<APP.db.customers.length;i++){
    c=APP.db.customers[i]; st=APP.customerState(c);
    out.balance=APP.round2(out.balance+st.balance);
    out.overdueAmt=APP.round2(out.overdueAmt+st.overdueAmt);
    out.overdueCount+=st.overdueCount;
    if(st.overdueCount>0) out.overdueCustomers++;
    out.dueAmt=APP.round2(out.dueAmt+st.dueAmt);
    out.dueCount+=st.dueCount;
    if(st.next && st.next<today) seen.next=1;
  }
  for(i=0;i<APP.db.contracts.length;i++){
    st=APP.db.contracts[i];
    out.contracts++;
    var _ks=APP.contractState(st);
    out.goodsValue=APP.round2(out.goodsValue+(+st.cash||0));
    out.totalSold=APP.round2(out.totalSold+_ks.total);
    out.profitExpected=APP.round2(out.profitExpected+(_ks.total+(+st.deposit||0)-(+st.cash||0)));
    if(st.date && st.date.slice(0,7)===mk) out.newMonth++;
  }
  for(i=0;i<APP.db.payments.length;i++){
    var p=APP.db.payments[i];
    if(p.date && p.date.slice(0,7)===mk){ out.collectedMonth=APP.round2(out.collectedMonth+(+p.amount||0)); out.collectedCount++; }
  }
  return out;
};

APP.monthlySeries = function(n){
  var out=[], i, d=new Date(), y=d.getFullYear(), m=d.getMonth()+1, key, sum;
  for(i=n-1;i>=0;i--){
    var t=new Date(y,m-1-i,1);
    key=t.getFullYear()+'-'+pad(t.getMonth()+1);
    sum=0;
    APP.db.payments.forEach(function(p){ if(p.date && p.date.slice(0,7)===key) sum+=+p.amount||0; });
    out.push({key:key, label:AR_MONTHS[t.getMonth()], value:APP.round2(sum)});
  }
  return out;
};

/* ---------- ui helpers ---------- */
APP.esc = function(s){ return String(s==null?'':s).replace(/[&<>"']/g, function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]; }); };
APP.PERSON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1B6B3A" stroke-width="1.9"><circle cx="12" cy="8.6" r="3.5"/><path d="M5.2 20c0-3.6 3-5.9 6.8-5.9s6.8 2.3 6.8 5.9"/></svg>';
APP.BACK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M9 6l6 6-6 6"/></svg>';

APP.toast = function(msg){
  var t=document.getElementById('toast');
  if(!t){ t=document.createElement('div'); t.id='toast'; t.className='toast'; document.body.appendChild(t); }
  t.textContent=msg; t.classList.add('show');
  clearTimeout(APP._tt); APP._tt=setTimeout(function(){ t.classList.remove('show'); }, 2200);
};

APP.go = function(hash){ location.hash = hash; };

APP.tabbar = function(active){
  var items=[['home','الرئيسية','M3 10.5 12 3l9 7.5M5 9.5V21h14V9.5'],
             ['customers','العملاء','M2.5 20c0-3.4 2.9-5.6 6.5-5.6s6.5 2.2 6.5 5.6M9 8a3.2 3.2 0 1 0 0 .1'],
             ['collect','تحصيل','M2.5 6h19v12h-19zM12 12a2.6 2.6 0 1 0 0 .1'],
             ['reports','التقارير','M4 20V10M10 20V4M16 20v-7M22 20H2']];
  return '<div class="tabbar">'+items.map(function(it){
    return '<button class="tab '+(active===it[0]?'on':'')+'" onclick="APP.go(\'#/'+it[0]+'\')">'+
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="'+it[2]+'"/></svg>'+it[1]+'</button>';
  }).join('')+'</div>';
};

APP.ICON_MOON='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.6 6.6 0 0 0 9.8 9.8z"/></svg>';
APP.ICON_SUN='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2.2M12 19.8V22M2 12h2.2M19.8 12H22M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M19.1 4.9l-1.6 1.6M6.5 17.5l-1.6 1.6"/></svg>';
APP.ICON_THEME=APP.ICON_MOON;
APP.ICON_SEARCH='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#9AA69D" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
APP.ICON_GEAR='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.1"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
APP.themePref = function(){ var s=(APP.db&&APP.db.settings)||{}; return s.theme||'auto'; };
APP.themeResolved = function(){
  var p=APP.themePref();
  if(p==='light'||p==='dark') return p;
  try{ return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light'; }catch(e){ return 'light'; }
};
APP.applyTheme = function(){
  var t=APP.themeResolved();
  try{ document.documentElement.setAttribute('data-theme', t); }catch(e){}
  try{ var m=document.querySelector('meta[name="theme-color"]'); if(m) m.setAttribute('content', t==='dark'?'#0F1613':'#1B6B3A'); }catch(e){}
  return t;
};
APP.setTheme = function(v){
  APP.db.settings=APP.db.settings||{};
  APP.db.settings.theme=v||'auto';
  APP.save(); APP.applyTheme();
  APP.toast(v==='dark'?'الوضع الليلي':(v==='light'?'الوضع النهاري':'المظهر يتبع الموبايل'));
  try{ if(APP.route) APP.route(); }catch(e){}
};
APP.toggleTheme = function(){ APP.setTheme(APP.themeResolved()==='dark'?'light':'dark'); };

APP.ICON_REFRESH = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v4.5h-4.5"/></svg>';
APP.ICON_CASH = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.6" width="18" height="14.8" rx="2.4"/><circle cx="12" cy="12" r="3.3"/><path d="M12 8.7V7.2M12 16.8v-1.5M8.7 12H7.2M16.8 12h-1.5"/></svg>';
APP.header = function(opts){
  opts=opts||{};
  var darkNow=(APP.themeResolved()==='dark');
  var ttl=opts.title||'';
  var sub=opts.sub||'';
  if(ttl && ttl===(((APP.db||{}).settings||{}).company||'')){ ttl=''; sub=''; }
  var h='<div class="hdr">';
  h+='<div class="brandbar"><div class="brandplate" onclick="APP.go(\'#/home\')"><img class="brandlogo" src="logo.png" alt="التيسير"></div></div>';
  h+='<div class="actionbar">';
  if(opts.back) h+='<button class="iconbtn" onclick="'+opts.back+'">'+APP.BACK+'</button>';
  h+='<div class="ttl">'+APP.esc(ttl)+(sub?'<span class="sub">'+APP.esc(sub)+'</span>':'')+'</div>';
  h+='<div class="spacer"></div>';
  if(opts.action) h+=opts.action;
  h+='<button class="iconbtn" onclick="APP.go(\'#/cashbox\')" aria-label="الخزنة">'+APP.ICON_CASH+'</button>';
  h+='<button class="iconbtn" onclick="APP.checkUpdateQuick()" aria-label="فحص التحديث">'+APP.ICON_REFRESH+'</button>';
  h+='<button class="iconbtn" onclick="APP.toggleTheme()" aria-label="الوضع الليلي والنهاري">'+(darkNow?APP.ICON_SUN:APP.ICON_MOON)+'</button>';
  h+='<button class="iconbtn" onclick="APP.go(\'#/settings\')" aria-label="الضبط">'+APP.ICON_GEAR+'</button>';
  h+='</div>';
  if(!opts.nosearch) h+='<div class="sbar" onclick="APP.go(\'#/search\')">'+APP.ICON_SEARCH+'<div class="sq">ابحث: عميل · تليفون · عقد · مساهم · دفعة</div></div>';
  h+='</div>';
  return h;
};

/* ---------- موضع السكرول: الضغط على أي اختيار بيعيد رسم الشاشة، فلازم الشاشة تفضل مكانها ---------- */
APP.scrollY = function(){
  return window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0;
};
/* بياخد صورة لموضع السكرول (الصفحة + أي حاوية جوّاها بتتسكرول) قبل إعادة الرسم */
APP.scrollSnap = function(){
  var snap={hash:(location.hash||''), y:APP.scrollY(), els:[]};
  var i, list=document.querySelectorAll('.scroll, #app');
  for(i=0;i<list.length;i++){
    var el=list[i];
    if(el.scrollTop>0) snap.els.push({id:el.id||'', idx:i, top:el.scrollTop});
  }
  return snap;
};
APP.scrollRestore = function(snap){
  if(!snap) return;
  /* شاشة تانية (الرابط اتغيّر) = تبدأ من فوق، مش من موضع الشاشة القديمة */
  if((location.hash||'')!==snap.hash){
    var top=function(){
      try{ window.scrollTo(0,0); }catch(e){}
      try{ if(document.documentElement) document.documentElement.scrollTop=0; }catch(e){}
      try{ if(document.body) document.body.scrollTop=0; }catch(e){}
      var list=document.querySelectorAll('.scroll, #app');
      for(var i=0;i<list.length;i++){ try{ list[i].scrollTop=0; }catch(e){} }
    };
    top();
    if(window.requestAnimationFrame) window.requestAnimationFrame(top);
    setTimeout(top, 0);
    return;
  }
  var apply=function(){
    try{ window.scrollTo(0, snap.y); }catch(e){}
    try{ if(document.documentElement) document.documentElement.scrollTop=snap.y; }catch(e){}
    try{ if(document.body) document.body.scrollTop=snap.y; }catch(e){}
    var list=document.querySelectorAll('.scroll, #app');
    for(var i=0;i<snap.els.length;i++){
      var e=snap.els[i], el=null;
      if(e.id) el=document.getElementById(e.id);
      if(!el && list[e.idx]) el=list[e.idx];
      if(el) el.scrollTop=e.top;
    }
  };
  apply();
  if(window.requestAnimationFrame) window.requestAnimationFrame(apply);
  setTimeout(apply, 0);
};

/* أول الشاشة: بنسكرول لفوق */
APP.scrollToTop = function(){
  var top=function(){
    try{ window.scrollTo(0,0); }catch(e){}
    try{ if(document.documentElement) document.documentElement.scrollTop=0; }catch(e){}
    try{ if(document.body) document.body.scrollTop=0; }catch(e){}
    var list=document.querySelectorAll('.scroll, #app');
    for(var i=0;i<list.length;i++){ try{ list[i].scrollTop=0; }catch(e){} }
  };
  top();
  if(window.requestAnimationFrame) window.requestAnimationFrame(top);
  setTimeout(top, 0);
};

APP._renderHash = null;
APP.render = function(inner, active){
  var h=(location.hash||'');
  var sameScreen=(APP._renderHash===h);       /* نفس الشاشة = تعديل اختيار، مش تنقّل */
  var snap=sameScreen ? APP.scrollSnap() : null;
  document.getElementById('app').innerHTML = inner + (active?APP.tabbar(active):'');
  APP._renderHash=h;
  if(snap) APP.scrollRestore(snap); else APP.scrollToTop();
};

window.__back = function(){
  var h=location.hash.replace(/^#/,'');
  if(h && h!=='/home'){ location.hash='#/home'; return true; }
  return false;
};
})();
