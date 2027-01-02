/* Al-Taysir — المزامنة المكتبية: سيرفر صغير على لابتوب المكتب، والأجهزة بتزامن عليه على نفس الواي فاي
   الفكرة: سجل بسجل مش ملف كامل. كل سجل ليه معرّفه العشوائي + وقت آخر تعديل + علامة حذف،
   والجهاز بيبعت اللي اتغير عنده بس وبياخد اللي اتغير عند التاني — فمفيش مسح ورفع كامل ومفيش تكرار. */
(function(){
'use strict';
var APP=window.APP;

var TABLES=['customers','contracts','payments','partners','audit','withdrawals','expenses','cashMoves','deposits'];
var K_SEEN='taysir_sync_seen';     /* بصمة آخر حالة متزامنة لكل سجل */
var K_META='taysir_sync_meta';     /* cursor · deviceId · آخر مزامنة · تعارضات */
var K_OUT='taysir_sync_out';       /* طابور التعديلات المعلقة (للعرض والعدّ) */

function rd(k,d){ try{ var v=localStorage.getItem(k); return v?JSON.parse(v):d; }catch(e){ return d; } }
function wr(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} }
function now(){ return Date.now(); }

APP.syncMeta=function(){
  var m=rd(K_META,null)||{};
  if(!m.deviceId){ m.deviceId=APP.uid?APP.uid('d'):('d'+now().toString(36)); wr(K_META,m); }
  if(typeof m.cursor!=='number') m.cursor=0;
  if(!Array.isArray(m.conflicts)) m.conflicts=[];
  return m;
};
APP.syncSaveMeta=function(m){ wr(K_META,m); };
APP.syncSeen=function(){ return rd(K_SEEN,{}); };
APP.syncServer=function(){ var s=APP.db.settings||{}; return String(s.syncUrl||'').trim(); };
APP.syncSetServer=function(u){ APP.db.settings.syncUrl=String(u||'').trim(); APP.save(); };
APP.syncOn=function(){ return !!APP.syncServer(); };

/* بصمة سريعة لأي سجل */
function fp(o){
  var s;
  try{ s=JSON.stringify(o); }catch(e){ return 'x'; }
  var h=5381,i;
  for(i=0;i<s.length;i++){ h=(((h<<5)+h)^s.charCodeAt(i))>>>0; }
  return s.length+':'+h.toString(36);
}

/* كل السجلات دلوقتي: "table|id" → {fp, rec} */
function collect(){
  var out={}, t, i, arr, r;
  for(t=0;t<TABLES.length;t++){
    arr=(APP.db&&APP.db[TABLES[t]])||[];
    for(i=0;i<arr.length;i++){
      r=arr[i];
      if(!r || r.id==null) continue;
      out[TABLES[t]+'|'+r.id]={fp:fp(r), rec:r};
    }
  }
  return out;
}

/* اللي اتغير من آخر مزامنة ناجحة: جديد/متعدل + محذوف */
APP.syncChanges=function(){
  var seen=APP.syncSeen(), cur=collect(), key, ch=[], id, tab;
  for(key in cur){ if(cur[key].fp!==seen[key]) ch.push({key:key, t:key.split('|')[0], id:key.split('|')[1], rec:cur[key].rec, del:false}); }
  for(key in seen){
    if(cur[key]) continue;
    tab=key.split('|')[0]; id=key.split('|')[1];
    ch.push({key:key, t:tab, id:id, del:true});
  }
  return ch;
};
APP.syncPendingCount=function(){ try{ return APP.syncChanges().length; }catch(e){ return 0; } };

/* تطبيق اللي جاي من السيرفر على البيانات المحلية */
function applyRemote(ch){
  var t=ch.t, id=ch.id, arr=(APP.db&&APP.db[t])||[], i, found=-1;
  for(i=0;i<arr.length;i++){ if(String(arr[i].id)===String(id)){ found=i; break; } }
  if(ch.del){
    if(found>=0){ arr.splice(found,1); APP.db[t]=arr; return 'del'; }
    return 'noop';
  }
  if(found>=0){ arr[found]=ch.rec; APP.db[t]=arr; return 'upd'; }
  arr.push(ch.rec); APP.db[t]=arr; return 'add';
}

function post(url, body, timeoutMs){
  return new Promise(function(res, rej){
    var done=false;
    var ctl=(typeof AbortController!=='undefined')?new AbortController():null;
    var tm=setTimeout(function(){ done=true; try{ if(ctl) ctl.abort(); }catch(e){} rej(new Error('انتهت المهلة — السيرفر مش بيرد')); }, timeoutMs||15000);
    fetch(url, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body), signal:ctl?ctl.signal:undefined})
      .then(function(r){ return r.text().then(function(txt){ return {code:r.status, txt:txt}; }); })
      .then(function(o){
        if(done) return; done=true; clearTimeout(tm);
        if(o.code<200||o.code>=300){ rej(new Error('السيرفر رد '+o.code)); return; }
        var j; try{ j=JSON.parse(o.txt); }catch(e){ rej(new Error('رد السيرفر مش مفهوم')); return; }
        res(j);
      })
      .catch(function(e){ if(done) return; done=true; clearTimeout(tm); rej(e); });
  });
}

/* مزامنة كاملة: بنبعت اللي عندنا، وبنجيب اللي عند السيرفر */
APP.syncRun=function(){
  var url=APP.syncServer();
  if(!url) return Promise.reject(new Error('مفيش عنوان سيرفر متظبط'));
  var meta=APP.syncMeta();
  var changes=APP.syncChanges();
  var payload={
    device: meta.deviceId,
    deviceName: (APP.db.settings&&APP.db.settings.company)||'جهاز',
    cursor: meta.cursor||0,
    ts: now(),
    changes: changes.map(function(c){ return {t:c.t, id:c.id, rec:c.rec, del:!!c.del}; })
  };
  return post(url.replace(/\/+$/,'')+'/sync', payload, 20000).then(function(res){
    if(!res || res.ok!==true) throw new Error((res&&res.err)||'السيرفر رفض الطلب');
    /* ١) تحديث البصمات للسجلات اللي بعتناها (السيرفر قبلها أو رفضها — الرفض هيرجع في السحب) */
    var seen=APP.syncSeen();
    (res.accepted||[]).forEach(function(k){ var c=changes.filter(function(x){return x.key===k;})[0]; if(c){ if(c.del) delete seen[k]; else seen[k]=c.fp; } });
    wr(K_SEEN, seen);
    /* ٢) تطبيق اللي جاي من السيرفر */
    var applied=0;
    (res.changes||[]).forEach(function(ch){
      if(ch.dev===meta.deviceId) return;            /* صدى بتاعنا */
      applyRemote(ch); applied++;
    });
    /* ٣) تحديث البصمات للسجلات اللي نزلت + المؤشر */
    var seen2=APP.syncSeen();
    (res.changes||[]).forEach(function(ch){
      var k=ch.t+'|'+ch.id;
      if(ch.del) delete seen2[k];
      else seen2[k]=fp(ch.rec);
    });
    wr(K_SEEN, seen2);
    if(applied) APP.save();
    /* ٤) التعارضات */
    var conf=meta.conflicts||[];
    (res.conflicts||[]).forEach(function(c){ conf.unshift({t:c.t, id:c.id, dev:c.dev, at:now(), label:confLabel(c)}); });
    meta=APP.syncMeta();
    meta.cursor=(typeof res.cursor==='number')?res.cursor:(meta.cursor||0);
    meta.lastAt=now();
    meta.lastErr='';
    meta.serverName=(res.server&&res.server.name)||'';
    meta.devices=(res.server&&res.server.devices)||[];
    meta.counts=(res.server&&res.server.counts)||{};
    meta.conflicts=conf.slice(0,50);
    APP.syncSaveMeta(meta);
    return {applied:applied, sent:changes.length, conflicts:(res.conflicts||[]).length};
  }).catch(function(e){
    var m=APP.syncMeta(); m.lastErr=String((e&&e.message)||e); APP.syncSaveMeta(m);
    throw e;
  });
};

function confLabel(c){
  try{
    if(c.t==='customers'){ var x=(APP.db.customers||[]).filter(function(z){return String(z.id)===String(c.id);})[0]; return (x&&x.name)||('عميل '+c.id); }
    if(c.t==='contracts') return 'عقد '+c.id;
    if(c.t==='payments') return 'دفعة '+c.id;
    if(c.t==='withdrawals') return 'سحب '+c.id;
    if(c.t==='expenses') return 'مصروف '+c.id;
  }catch(e){}
  return (c.t||'سجل')+' '+(c.id||'');
}

/* فحص الاتصال بالسيرفر */
APP.syncPing=function(){
  var url=APP.syncServer();
  if(!url) return Promise.reject(new Error('مفيش عنوان سيرفر متظبط'));
  return post(url.replace(/\/+$/,'')+'/ping', {device:APP.syncMeta().deviceId, deviceName:(APP.db.settings&&APP.db.settings.company)||'جهاز'}, 10000).then(function(res){
    if(!res||res.ok!==true) throw new Error('السيرفر مش متاح');
    var m=APP.syncMeta(); m.serverName=res.name||''; m.lastErr=''; m.devices=res.devices||[]; m.counts=res.counts||{}; APP.syncSaveMeta(m);
    return res;
  }).catch(function(e){ var m=APP.syncMeta(); m.lastErr=String((e&&e.message)||e); APP.syncSaveMeta(m); throw e; });
};

/* مزامنة تلقائية هادية بعد الحفظ (مش بتزعّج لو السيرفر مش موجود) */
var _autoAt=0, _autoBusy=false;
APP.syncTouch=function(){
  if(!APP.syncOn()) return;
  if(_autoBusy) return;
  var t=now(); if(t-_autoAt<20000) return; _autoAt=t;
  _autoBusy=true;
  APP.syncRun().then(function(){ _autoBusy=false; try{ if(APP.VIEWS&&location.hash.indexOf('#/sync')>=0) APP.route(); }catch(e){} })
    .catch(function(){ _autoBusy=false; });
};

/* ---------- الشاشة ---------- */
function whenTxt(ts){
  if(!ts) return 'لسه ما اتعملتش';
  var d=new Date(ts), days=Math.floor((now()-ts)/86400000);
  var hh=d.getHours(), mm=d.getMinutes(), ap=hh<12?'ص':'م', h12=hh%12; if(!h12) h12=12;
  var tm=h12+':'+(mm<10?'0':'')+mm+' '+ap;
  if(days<=0) return 'النهاردة '+tm;
  if(days===1) return 'امبارح '+tm;
  return 'من '+days+' يوم ('+d.getDate()+'/'+(d.getMonth()+1)+'/'+d.getFullYear()+' '+tm+')';
}

APP.VIEWS.sync=function(){
  var m=APP.syncMeta(), url=APP.syncServer(), pend=APP.syncPendingCount();
  var online=!!m.serverName && !m.lastErr;
  var stCol=!url?'#8A968D':(m.lastErr?'#B3261E':(pend?'#8A5A11':'#1B6B3A'));
  var stTxt=!url?'مش متظبط — اكتب عنوان السيرفر تحت'
    :(m.lastErr?('مش متصل: '+m.lastErr)
      :(pend?('متصل · فيه '+pend+' تعديل لسه ما اتزامنش')
        :'متصل · كل حاجة متزامنة ✔'));
  var h=APP.header({back:'APP.go(\'#/settings\')', title:'المزامنة'});
  h+='<div class="scroll">'+
    '<div class="card" style="padding:13px">'+
      '<div class="nm">الحالة</div>'+
      '<div style="font-size:13px;font-weight:700;color:'+stCol+';margin-top:4px;line-height:1.7">'+APP.esc(stTxt)+'</div>'+
      '<div style="font-size:11.5px;color:#6B7A70;margin-top:6px;line-height:1.9">'+
        'آخر مزامنة: <b>'+APP.esc(whenTxt(m.lastAt))+'</b>'+
        (m.serverName?(' · السيرفر: <b>'+APP.esc(m.serverName)+'</b>'):'')+
        (m.counts&&m.counts.customers!=null?(' · على السيرفر: '+m.counts.customers+' عميل · '+m.counts.contracts+' عقد · '+m.counts.payments+' دفعة'):'')+
      '</div>'+
      '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">'+
        '<button class="m" style="flex:1;min-width:120px;background:#1B6B3A;color:#fff;border-color:#1B6B3A" onclick="APP.syncUiRun()">زامن دلوقتي</button>'+
        '<button class="m" style="flex:1;min-width:120px" onclick="APP.syncUiPing()">اتصال وفحص</button>'+
      '</div>'+
      '<div id="sy-note" style="font-size:11.5px;color:#6B7A70;margin-top:8px;line-height:1.8"></div>'+
    '</div>'+
    '<div class="card" style="padding:13px">'+
      '<div class="nm">سيرفر المكتب</div>'+
      '<div style="font-size:11.5px;color:#6B7A70;margin-top:4px;line-height:1.9">عنوان السيرفر اللي شغال على لابتوب المكتب. الموبايل لازم يكون على نفس شبكة الواي فاي.</div>'+
      '<div class="inp" style="margin-top:8px"><label>العنوان</label><input id="sy-url" dir="ltr" autocomplete="off" placeholder="http://192.168.1.10:8787" value="'+APP.esc(url)+'"></div>'+
      '<div style="display:flex;gap:8px;flex-wrap:wrap">'+
        '<button class="m" onclick="APP.syncUiSave()">حفظ العنوان</button>'+
        '<button class="m" onclick="APP.syncUiClear()">مسح</button>'+
      '</div>'+
    '</div>'+
    '<div class="card" style="padding:13px">'+
      '<div class="nm">تعديلات لسه ما اتزامنتش: '+pend+'</div>'+
      '<div style="font-size:11.5px;color:#6B7A70;margin-top:4px;line-height:1.9">دي سجلات اتعدلت على الجهاز ده من آخر مزامنة ناجحة. بتتبعت لوحدها أول ما تتصل بالسيرفر — حتى لو قفلت التطبيق.</div>'+
    '</div>'+
    '<div class="card" style="padding:13px">'+
      '<div class="nm">تعارضات ('+(m.conflicts||[]).length+')</div>'+
      '<div style="font-size:11.5px;color:#6B7A70;margin-top:4px;line-height:1.9">لما جهازين يعدلوا نفس السجل قبل ما يتزامنوا، الأحدث وقتًا بيفوز والتاني بيتسجل هنا — راجعه بنفسك.</div>'+
      ((m.conflicts||[]).length?('<div style="margin-top:8px">'+m.conflicts.map(function(c){
        return '<div style="font-size:12px;padding:6px 0;border-top:1px solid #EDF1ED;line-height:1.8"><b>'+APP.esc(c.label||c.id)+'</b> · '+APP.esc(whenTxt(c.at))+'</div>';
      }).join('')+'</div><button class="m" style="margin-top:8px" onclick="APP.syncUiClearConf()">مسح قايمة التعارضات</button>'):'')+
    '</div>'+
    '<div class="card" style="padding:13px"><div class="nm">إزاي بتشتغل</div>'+
      '<div style="font-size:11.5px;color:#6B7A70;margin-top:4px;line-height:1.9">'+
        'المزامنة سجل بسجل: الجهاز بيبعت اللي اتغير عنده بس وياخد اللي اتغير عند التاني، فمفيش مسح ورفع كامل ومفيش تكرار. '+
        'الشغل بره المكتب عادي جدًا — كل حاجة بتتحفظ على الموبايل وأول ما ترجع على واي فاي المكتب بتتزامن لوحدها.'+
      '</div></div>'+
    '</div>';
  document.getElementById('app').innerHTML=h;
};

APP.syncUiSave=function(){
  var el=document.getElementById('sy-url'); if(!el) return;
  var v=String(el.value||'').trim();
  if(v && !/^https?:\/\//i.test(v)) v='http://'+v;
  APP.syncSetServer(v);
  APP.toast(v?'عنوان السيرفر اتحفظ':'اتمسح');
  APP.VIEWS.sync();
};
APP.syncUiClear=function(){ APP.syncSetServer(''); APP.toast('اتمسح'); APP.VIEWS.sync(); };
APP.syncUiClearConf=function(){ var m=APP.syncMeta(); m.conflicts=[]; APP.syncSaveMeta(m); APP.VIEWS.sync(); };
APP.syncUiNote=function(txt,col){ var el=document.getElementById('sy-note'); if(el){ el.textContent=txt; el.style.color=col||'#6B7A70'; } };
APP.syncUiPing=function(){
  APP.syncUiNote('بيفحص الاتصال…');
  APP.syncPing().then(function(r){ APP.VIEWS.sync(); APP.toast('السيرفر شغال ✔'); })
    .catch(function(e){ APP.VIEWS.sync(); APP.toast(String((e&&e.message)||e)); });
};
APP.syncUiRun=function(){
  APP.syncUiNote('بيزامن…');
  APP.syncRun().then(function(r){
    APP.VIEWS.sync();
    APP.toast('اتزامن ✔ · اتبعت '+r.sent+' · نزل '+r.applied+(r.conflicts?(' · تعارض '+r.conflicts):''));
  }).catch(function(e){
    APP.VIEWS.sync();
    APP.toast('المزامنة فشلت: '+String((e&&e.message)||e));
  });
};

/* مدخل من الإعدادات */
APP.syncSettingsRow=function(){
  var m=APP.syncMeta(), url=APP.syncServer(), pend=APP.syncPendingCount();
  var meta=!url?'مش متظبط — اضغط تظبط عنوان سيرفر المكتب'
    :(m.lastErr?('مش متصل · '+m.lastErr)
      :(pend?('متصل · '+pend+' تعديل لسه ما اتزامنش')
        :('متصل · آخر مزامنة '+whenTxt(m.lastAt))));
  return '<button class="row" onclick="APP.go(\'#/sync\')"><div class="av">⇄</div><div><div class="nm">المزامنة مع لابتوب المكتب</div><div class="meta">'+APP.esc(meta)+'</div></div></button>';
};

})();
