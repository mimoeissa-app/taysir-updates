/* Al-Taysir — boot (loaded last) */
(function(){
'use strict';
var APP=window.APP;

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
