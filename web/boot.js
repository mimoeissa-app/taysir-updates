/* Al-Taysir — boot (loaded last) */
(function(){
'use strict';
var APP=window.APP;

/* ================= ضغطة واحدة = عملية واحدة ================= */
/* كل زرار حفظ/تسجيل بيتقفل بعد أول ضغطة لحد ما العملية تخلص، وأي ضغطة تانية على نفس الزرار
   بتتلغي (مش بتنفّذ ومش بتسجل). وفوق كده حارس جوه دوال الحفظ نفسها، فلو الضغطة وصلت من الكود
   أو من الكيبورد برضه العملية ما تتسجلش مرتين. */
APP._busy=Object.create(null);
APP.busy=function(key, ms){
  var now=Date.now(), t=APP._busy[key]||0, win=(ms||1200);
  if(now-t<win) return true;      /* نفس العملية لسه شغالة — ارفض الضغطة */
  APP._busy[key]=now;
  return false;
};
/* أزرار التنقّل والإظهار مش بتسجل حاجة، فمش محتاجة قفل */
APP.tapFree=function(el){
  var oc=String((el&&el.getAttribute&&el.getAttribute('onclick'))||'');
  return /^APP\.(go|back|closeOverlay|closeOpenSummary|toggle|payMethod|payPick|setTheme|open|copy|share|whatsapp|waDue|callCustomer|photo|scroll|psManual|psSum|askClose)/.test(oc);
};
(function tapLock(){
  document.addEventListener('click', function(e){
    var el=e.target, guard=null, hops=0;
    while(el && el!==document.body && hops<6){
      if(el.tagName==='BUTTON' || el.hasAttribute('onclick')){ guard=el; break; }
      el=el.parentNode; hops++;
    }
    if(!guard || guard.disabled || APP.tapFree(guard)) return;
    var now=Date.now(), last=+guard.getAttribute('data-taplt')||0;
    if(last && now-last<1200){
      e.preventDefault(); e.stopPropagation();
      if(e.stopImmediatePropagation) e.stopImmediatePropagation();
      try{ APP.toast('اتسجلت — استنى لحظة'); }catch(err){}
      return false;
    }
    guard.setAttribute('data-taplt', now);
    guard.setAttribute('disabled','disabled');
    guard.style.pointerEvents='none';
    guard.style.opacity='.55';
    setTimeout(function(){ guard.removeAttribute('disabled'); guard.style.pointerEvents=''; guard.style.opacity=''; }, 1200);
  }, true);
})();
/* حارس تاني جوه دوال الحفظ نفسها */
(function guardSaves(){
  var names=['savePay','saveContract','confirmSaveContract','saveCustomer','saveCustNote','saveNewCustomer',
             'saveExpense','saveQuickExpense','addWithdrawal','saveDeposit','savePartner','saveDue',
             'savePaySplit','esApply','delPayment','deletePayment','delExpense','delWithdrawal','delDeposit'];
  names.forEach(function(n){
    var f=APP[n];
    if(typeof f!=='function') return;
    APP[n]=function(){
      if(APP.busy('fn:'+n,1200)) return;
      return f.apply(this, arguments);
    };
  });
})();

function start(){
APP.load();
APP.applyTheme();
try{ if(window.A && A.versionCode){ var __vc=+A.versionCode(); if(__vc>0) APP.VC=__vc; } }catch(e){}
try{ if(window.A && A.versionName){ var __vn=A.versionName(); if(__vn) APP.VER=__vn; } }catch(e){}
try{ window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function(){ if(APP.themePref()==='auto') APP.applyTheme(); }); }catch(e){}
if(APP.ensurePartners) APP.ensurePartners();
if(APP.lockedYears) APP.lockedYears();
/* التفعيل: أي جهاز عليه بيانات قديمة بيفضل شغال، وغير كده لازم كود مربوط بالجهاز */
try{ if(APP.licMigrate) APP.licMigrate(); }catch(e){}
try{
  if(APP.licRecheck) APP.licRecheck().then(function(ok){
    if(!ok){ try{ location.hash='#/activate'; APP.route(); }catch(e){} }
  });
}catch(e){}
try{ if(APP.grandfather) APP.grandfather(); }catch(e){}
try{ if(!APP.isActivated() && APP.licStartTrial) APP.licStartTrial(); }catch(e){}
try{
  var _route=APP.route;
  APP.route=function(){
    try{ if(APP.isActivated && !APP.isActivated()){ location.hash='#/activate'; } }catch(e){}
    return _route.apply(null, arguments);
  };
}catch(e){}
if(!location.hash) location.hash='#/home';
if(APP.showSplash && APP.splashOn && APP.splashOn() && !APP._noSplash) APP.showSplash();
APP.route();
setTimeout(function(){ try{ if((!APP.isActivated||APP.isActivated()) && APP.showOpenSummary && !(APP.reminderDue && APP.reminderDue())) APP.showOpenSummary(); }catch(e){} }, (APP.splashOn && APP.splashOn()) ? (APP.splashSecs()*1000+500) : 700);
setTimeout(function(){ try{ if((!APP.isActivated||APP.isActivated()) && APP.maybeRemind) APP.maybeRemind(false); }catch(e){} }, (APP.splashOn && APP.splashOn()) ? (APP.splashSecs()*1000+1200) : 1400);
setTimeout(function(){ try{ if(APP.cleanUpdateUrl) APP.cleanUpdateUrl(); }catch(e){} try{ if(APP.checkUpdate) APP.checkUpdate(false); }catch(e){} }, 2500);
setInterval(function(){ try{ if(APP.checkUpdate) APP.checkUpdate(false); }catch(e){} }, 3*60*60*1000);
document.addEventListener('visibilitychange', function(){
  if(document.hidden) return;
  setTimeout(function(){ try{ if(APP.checkUpdate) APP.checkUpdate(false); }catch(e){} }, 1500);
});
}

/* قفل التطبيق: بصمة أو وش أو رمز التليفون. لو التليفون مالوش قفل، التطبيق بيفتح عادي. */
/* القفل بيتفعّل لو المستخدم فعّله (المفتاح محفوظ في الجهاز وفي نسخة داخل الويب كمان)،
   ولو الجسر مش موجود خالص بنقفل برضه (fail closed) بدل ما التطبيق يفتح من غير تأكيد. */
var wantLock=false;
try{ wantLock = (localStorage.getItem('taysir_lock')==='1'); }catch(e){}
if(!wantLock){ try{ wantLock = !!(window.Bio && APP.bioLockOn && APP.bioLockOn()); }catch(e){} }
var hasBridge=false, canAuth=false;
try{ hasBridge = !!window.Bio; }catch(e){ hasBridge=false; }
try{ canAuth = hasBridge && !!(APP.bioAvail && APP.bioAvail()); }catch(e){ canAuth=false; }
if(wantLock && (canAuth || !hasBridge)){
  APP.showBioLock(start);
} else {
  start();
}
})();
