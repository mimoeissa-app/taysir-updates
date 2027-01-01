
/* ===== التيسير: QR لرقم الجهاز + ماسح كود من صورة + زرار تحديث في الشريط (أوفلاين، بدون صلاحيات) ===== */
(function(){
/* QR encoder — byte mode, ECC M, versions 1..40. لا مكتبات، أوفلاين. */
var QR=(function(){
  var RSM=[[],[1,26,16],[1,44,28],[1,70,44],[2,50,32],[2,67,43],[4,43,27],[4,49,31],[2,60,38,2,61,39],[3,58,36,2,59,37],[4,69,43,1,70,44],[1,80,50,4,81,51],[6,58,36,2,59,37],[8,59,37,1,60,38],[4,64,40,5,65,41],[5,65,41,5,66,42],[7,73,45,3,74,46],[10,74,46,1,75,47],[9,69,43,4,70,44],[3,70,44,11,71,45],[3,67,41,13,68,42],[17,68,42],[17,74,46],[4,75,47,14,76,48],[6,73,45,14,74,46],[8,75,47,13,76,48],[19,74,46,4,75,47],[22,73,45,3,74,46],[3,73,45,23,74,46],[21,73,45,7,74,46],[19,75,47,10,76,48],[2,74,46,29,75,47],[10,74,46,23,75,47],[14,74,46,21,75,47],[14,74,46,23,75,47],[12,75,47,26,76,48],[6,75,47,34,76,48],[29,74,46,14,75,47],[13,74,46,32,75,47],[40,75,47,7,76,48],[18,75,47,31,76,48]];
  var ALIGN=[[],[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50],[6,30,54],[6,32,58],[6,34,62],[6,26,46,66],[6,26,48,70],[6,26,50,74],[6,30,54,78],[6,30,56,82],[6,30,58,86],[6,34,62,90],[6,28,50,72,94],[6,26,50,74,98],[6,30,54,78,102],[6,28,54,80,106],[6,32,58,84,110],[6,30,58,86,114],[6,34,62,90,118],[6,26,50,74,98,122],[6,30,54,78,102,126],[6,26,52,78,104,130],[6,30,56,82,108,134],[6,34,60,86,112,138],[6,30,58,86,114,142],[6,34,62,90,118,146],[6,30,54,78,102,126,150],[6,24,50,76,102,128,154],[6,28,54,80,106,132,158],[6,32,58,84,110,136,162],[6,26,54,82,110,138,166],[6,30,58,86,114,142,170]];
  function utf8(str){ var o=[]; for(var i=0;i<str.length;i++){ var c=str.charCodeAt(i);
    if(c<0x80) o.push(c);
    else if(c<0x800){ o.push(0xC0|(c>>6),0x80|(c&63)); }
    else if(c>=0xD800&&c<0xDC00){ var c2=str.charCodeAt(++i); var cp=0x10000+((c-0xD800)<<10)+(c2-0xDC00);
      o.push(0xF0|(cp>>18),0x80|((cp>>12)&63),0x80|((cp>>6)&63),0x80|(cp&63)); }
    else { o.push(0xE0|(c>>12),0x80|((c>>6)&63),0x80|(c&63)); } } return o; }
  function dataCodewords(v){ var r=RSM[v], n=0; if(r.length===3) n=r[0]*r[2]; else n=r[0]*r[2]+r[3]*r[5]; return n; }
  function chooseVersion(len){
    for(var v=1;v<=40;v++){
      var ccBits = v<10?8:16, needBits = 4+ccBits+len*8;
      if(needBits <= dataCodewords(v)*8) return v;
    }
    return -1;
  }
  function gf(){ var exp=new Array(512), log=new Array(256), x=1;
    for(var i=0;i<255;i++){ exp[i]=x; log[x]=i; x<<=1; if(x&0x100) x^=0x11D; }
    for(var j=255;j<512;j++) exp[j]=exp[j-255];
    return {exp:exp,log:log}; }
  var GF=gf();
  function gmul(a,b){ if(a===0||b===0) return 0; return GF.exp[GF.log[a]+GF.log[b]]; }
  function rsGen(n){ var g=[1]; for(var i=0;i<n;i++){ var ng=new Array(g.length+1); for(var j=0;j<ng.length;j++) ng[j]=0;
      for(var k=0;k<g.length;k++){ ng[k]^=gmul(g[k],1); ng[k+1]^=gmul(g[k],GF.exp[i]); }
      g=ng; } return g; }
  function rsEncode(data,n){ var g=rsGen(n), res=new Array(n); for(var i=0;i<n;i++) res[i]=0;
    for(var i2=0;i2<data.length;i2++){ var factor=data[i2]^res[0]; res.shift(); res.push(0);
      for(var j=0;j<n;j++) res[j]^=gmul(g[j+1],factor); }
    return res; }
  function build(str){
    var bytes=utf8(str), v=chooseVersion(bytes.length);
    if(v<0) return null;
    var r=RSM[v], total=0, blocks=[];
    if(r.length===3){ for(var i=0;i<r[0];i++) blocks.push({total:r[1],data:r[2]}); }
    else { for(var i2=0;i2<r[0];i2++) blocks.push({total:r[1],data:r[2]}); for(var i3=0;i3<r[3];i3++) blocks.push({total:r[4],data:r[5]}); }
    var eccLen = blocks[0].total - blocks[0].data;
    var dc=dataCodewords(v);
    var bits=[]; function push(val,n){ for(var k=n-1;k>=0;k--) bits.push((val>>k)&1); }
    push(4,4); push(bytes.length, v<10?8:16);
    for(var b=0;b<bytes.length;b++) push(bytes[b],8);
    var cap=dc*8;
    var term=Math.min(4,cap-bits.length); for(var t=0;t<term;t++) bits.push(0);
    while(bits.length%8) bits.push(0);
    var cw=[]; for(var i4=0;i4<bits.length;i4+=8){ var v2=0; for(var k2=0;k2<8;k2++) v2=(v2<<1)|bits[i4+k2]; cw.push(v2); }
    var pad=[0xEC,0x11], p=0; while(cw.length<dc){ cw.push(pad[p%2]); p++; }
    var dataBlocks=[], eccBlocks=[], off=0;
    blocks.forEach(function(bl){ var d=cw.slice(off,off+bl.data); off+=bl.data; dataBlocks.push(d); eccBlocks.push(rsEncode(d,eccLen)); });
    var out=[], maxData=Math.max.apply(null,dataBlocks.map(function(b){return b.length;}));
    for(var i5=0;i5<maxData;i5++) dataBlocks.forEach(function(b){ if(i5<b.length) out.push(b[i5]); });
    for(var i6=0;i6<eccLen;i6++) eccBlocks.forEach(function(b){ out.push(b[i6]); });
    return {version:v, codewords:out, size:v*4+17};
  }
  function matrix(q){
    var size=q.size, m=[], fn=[];
    for(var i=0;i<size;i++){ m.push(new Array(size).fill(0)); fn.push(new Array(size).fill(0)); }
    function setF(x,y,v){ if(x<0||y<0||x>=size||y>=size) return; m[y][x]=v; fn[y][x]=1; }
    function finder(x0,y0){
      for(var dy=-1;dy<=7;dy++) for(var dx=-1;dx<=7;dx++){
        var d=Math.max(Math.abs(dx-3),Math.abs(dy-3));
        setF(x0+dx, y0+dy, (d!==2 && d<=3)?1:0);
      }
    }
    finder(0,0); finder(size-7,0); finder(0,size-7);
    for(var i2=8;i2<size-8;i2++){ setF(i2,6,(i2%2===0)?1:0); setF(6,i2,(i2%2===0)?1:0); }
    var al=ALIGN[q.version];
    for(var a=0;a<al.length;a++) for(var b=0;b<al.length;b++){
      var cx=al[a], cy=al[b];
      if((cx<=8&&cy<=8)||(cx>=size-9&&cy<=8)||(cx<=8&&cy>=size-9)) continue;
      for(var dy2=-2;dy2<=2;dy2++) for(var dx2=-2;dx2<=2;dx2++){
        setF(cx+dx2,cy+dy2, Math.max(Math.abs(dx2),Math.abs(dy2))!==1?1:0); }
    }
    for(var k=0;k<9;k++){ if(!fn[k][8]) setF(8,k,0); if(!fn[8][k]) setF(k,8,0); }
    for(var k2=0;k2<8;k2++){ setF(size-1-k2,8,0); setF(8,size-1-k2,0); }
    setF(8,size-8,1);
    if(q.version>=7){
      var vb=versionBits(q.version);
      for(var i7=0;i7<18;i7++){ var bit=(vb>>i7)&1; var r2=Math.floor(i7/3), c2=i7%3;
        setF(size-11+c2, r2, bit); setF(r2, size-11+c2, bit); }
    }
    var bits2=[]; q.codewords.forEach(function(c){ for(var kk=7;kk>=0;kk--) bits2.push((c>>kk)&1); });
    var idx=0, up=true;
    for(var right=size-1; right>=1; right-=2){
      if(right===6) right=5;
      for(var vert=0; vert<size; vert++){
        var y = up ? (size-1-vert) : vert;
        for(var j=0;j<2;j++){ var x=right-j;
          if(!fn[y][x]){ m[y][x] = idx<bits2.length ? bits2[idx++] : 0; } }
      }
      up=!up;
    }
    return {m:m, fn:fn, size:size};
  }
  function versionBits(v){
    var rem=v; for(var i=0;i<12;i++) rem=(rem<<1)^(((rem>>>11)&1)*0x1F25);
    return (v<<12)|(rem&0xFFF);
  }
  function maskFn(k,x,y){
    switch(k){
      case 0: return (x+y)%2===0;
      case 1: return y%2===0;
      case 2: return x%3===0;
      case 3: return (x+y)%3===0;
      case 4: return (Math.floor(y/2)+Math.floor(x/3))%2===0;
      case 5: return ((x*y)%2+(x*y)%3)===0;
      case 6: return (((x*y)%2+(x*y)%3)%2)===0;
      case 7: return (((x+y)%2+(x*y)%3)%2)===0;
    }
    return false;
  }
  var FORMAT_M=0; // ECC M
  function formatBits(mask){
    var data=(FORMAT_M<<3)|mask; var rem=data;
    for(var i=0;i<10;i++) rem=(rem<<1)^(((rem>>>9)&1)*0x537);
    return ((data<<10)|(rem&0x3FF))^0x5412;
  }
  function applyMask(q,k){
    var m=q.m.map(function(r){return r.slice();});
    for(var y=0;y<q.size;y++) for(var x=0;x<q.size;x++){
      if(!q.fn[y][x] && maskFn(k,x,y)) m[y][x]^=1;
    }
    var f=formatBits(k);
    function bit(i){ return (f>>i)&1; }
    for(var i=0;i<=5;i++){ m[i][8]=bit(i); }
    m[7][8]=bit(6); m[8][8]=bit(7); m[8][7]=bit(8);
    for(var i2=9;i2<15;i2++){ m[8][14-i2]=bit(i2); }
    for(var i3=0;i3<8;i3++){ m[8][q.size-1-i3]=bit(i3); }
    for(var i4=8;i4<15;i4++){ m[q.size-15+i4][8]=bit(i4); }
    m[q.size-8][8]=1;
    return m;
  }
  function penalty(m){
    var size=m.length, p=0;
    for(var y=0;y<size;y++){ var run=1; for(var x=1;x<size;x++){ if(m[y][x]===m[y][x-1]) run++; else { if(run>=5) p+=3+(run-5); run=1; } } if(run>=5) p+=3+(run-5); }
    for(var x2=0;x2<size;x2++){ var run2=1; for(var y2=1;y2<size;y2++){ if(m[y2][x2]===m[y2-1][x2]) run2++; else { if(run2>=5) p+=3+(run2-5); run2=1; } } if(run2>=5) p+=3+(run2-5); }
    for(var y3=0;y3<size-1;y3++) for(var x3=0;x3<size-1;x3++){
      var c=m[y3][x3]; if(c===m[y3][x3+1]&&c===m[y3+1][x3]&&c===m[y3+1][x3+1]) p+=3; }
    return p;
  }
  function encode(str){
    var q=build(str); if(!q) return null;
    var base=matrix(q), best=null, bestP=Infinity;
    for(var k=0;k<8;k++){ if(k===6) continue; /* ماسك 6 بيلخبط قراءة بعض الصور — أي ماسك تاني صالح بنفس الدرجة */ var mm=applyMask(base,k); var p=penalty(mm); if(p<bestP){ bestP=p; best=mm; } }
    return {size:q.size, version:q.version, modules:best};
  }
  function cw(str){ var q=build(str); return q?q.codewords:null; }
  function encodeMask(str,k){ var q=build(str); if(!q) return null; var base=matrix(q); var mm=applyMask(base,k); return {size:q.size, version:q.version, modules:mm}; }
  return {encode:encode, encodeMask:encodeMask, cw:cw, RSM:RSM, ALIGN:ALIGN};
})();




/* QR decoder (JS, offline): binarize -> finders -> perspective sample -> format -> unmask -> RS -> parse. */
var QRD=(function(){
  // ---------- GF(256) ----------
  var EXP=new Array(512), LOG=new Array(256);
  (function(){ var x=1; for(var i=0;i<255;i++){ EXP[i]=x; LOG[x]=i; x<<=1; if(x&0x100) x^=0x11D; } for(var j=255;j<512;j++) EXP[j]=EXP[j-255]; })();
  function gmul(a,b){ if(a===0||b===0) return 0; return EXP[LOG[a]+LOG[b]]; }
  function ginv(a){ return EXP[255-LOG[a]]; }
  function rsCorrect(cw, nsym){
    // returns corrected codewords or null
    var n=cw.length, synd=[], i, j, ok=true;
    for(i=0;i<nsym;i++){ var s=0; for(j=0;j<n;j++) s=gmul(s, EXP[i]) ^ cw[j]; synd.push(s); if(s!==0) ok=false; }
    if(ok) return cw;
    // Berlekamp-Massey
    var errLoc=[], e=new Array(nsym+1).fill(0), old=new Array(nsym+1).fill(0);
    e[0]=1; old[0]=1; var L=0, m=1, b=1;
    for(var r=0;r<nsym;r++){
      var d=synd[r];
      for(i=1;i<=L;i++) d ^= gmul(e[i], synd[r-i]);
      if(d===0){ m++; }
      else if(2*L<=r){
        var t=e.slice(); var coef=gmul(d, ginv(b));
        for(i=0;i<=nsym-m;i++) e[i+m] ^= gmul(coef, old[i]);
        L=r+1-L; old=t; b=d; m=1;
      } else {
        var coef2=gmul(d, ginv(b));
        for(i=0;i<=nsym-m;i++) e[i+m] ^= gmul(coef2, old[i]);
        m++;
      }
    }
    // Chien search
    var deg=L;
    for(var pos=0;pos<n;pos++){
      var xinv=EXP[(255-pos)%255], v=0;
      for(i=0;i<=deg;i++) v ^= gmul(e[i], EXP[(LOG[xinv]*i)%255]);
      if(v===0) errLoc.push(n-1-pos);
    }
    if(errLoc.length!==deg || deg===0) return null;
    // Forney
    var out=cw.slice();
    for(var k=0;k<errLoc.length;k++){
      var p=errLoc[k], x=EXP[p%255];
      var num=0, den=0;
      for(i=0;i<synd.length;i++) num ^= gmul(synd[i], EXP[((LOG[x]*(synd.length-1-i))%255+255)%255]);
      // derivative of error locator
      var der=0;
      for(i=1;i<=deg;i+=2) der ^= gmul(e[i], EXP[(LOG[x]*(i-1))%255]);
      if(der===0) return null;
      out[p] ^= gmul(num, ginv(der));
    }
    return out;
  }
  // ---------- image ----------
  function gray(data,w,h){
    var g=new Uint8Array(w*h);
    for(var i=0,p=0;i<g.length;i++,p+=4) g[i]=(data[p]*77+data[p+1]*151+data[p+2]*28)>>8;
    return g;
  }
  function otsu(g){
    var hist=new Array(256).fill(0), i;
    for(i=0;i<g.length;i++) hist[g[i]]++;
    var total=g.length, sum=0; for(i=0;i<256;i++) sum+=i*hist[i];
    var sumB=0,wB=0,max=0,thr=127;
    for(i=0;i<256;i++){ wB+=hist[i]; if(!wB) continue; var wF=total-wB; if(!wF) break;
      sumB+=i*hist[i]; var mB=sumB/wB, mF=(sum-sumB)/wF, between=wB*wF*(mB-mF)*(mB-mF);
      if(between>max){ max=between; thr=i; } }
    return thr;
  }
  function binarize(g,w,h){
    var thr=otsu(g), b=new Uint8Array(w*h);
    for(var i=0;i<g.length;i++) b[i]= g[i]<=thr?1:0; // 1 = dark
    return b;
  }
  // ---------- finder detection ----------
  function findFinders(b,w,h){
    var cands=[];
    function checkRun(runs, endIdx){
      // runs: array of {len,start}
      for(var i=0;i+4<runs.length;i++){
        var a=runs[i].len,b2=runs[i+1].len,c=runs[i+2].len,d=runs[i+3].len,e=runs[i+4].len;
        var unit=(a+b2+c+d+e)/7;
        if(unit<1) continue;
        if(Math.abs(a-unit)<unit*0.6 && Math.abs(b2-unit)<unit*0.6 && Math.abs(c-3*unit)<3*unit*0.35 && Math.abs(d-unit)<unit*0.6 && Math.abs(e-unit)<unit*0.6){
          cands.push({x:(runs[i+2].start+c/2), y:endIdx, u:unit});
        }
      }
    }
    for(var y=0;y<h;y++){
      var runs=[], cur=0, inDark=false, start=0;
      for(var x=0;x<w;x++){
        var v=b[y*w+x]?1:0;
        if(v===cur){ }
        if(x===0){ cur=v; start=0; continue; }
        if(v!==cur){ runs.push({len:x-start, start:start}); cur=v; start=x; }
      }
      runs.push({len:w-start, start:start});
      // runs alternate starting with value of first pixel
      var r2=[]; var val=b[y*w]===1?1:0;
      for(var i=0;i<runs.length;i++){ r2.push({len:runs[i].len, start:runs[i].start, dark:(i%2===0)?val:1-val}); }
      // keep only dark-light-dark-light-dark windows
      for(var i=0;i+4<r2.length;i++){
        if(r2[i].dark===1 && r2[i+1].dark===0 && r2[i+2].dark===1 && r2[i+3].dark===0 && r2[i+4].dark===1){
          var a=r2[i].len,b3=r2[i+1].len,c=r2[i+2].len,d=r2[i+3].len,e=r2[i+4].len;
          var unit=(a+b3+c+d+e)/7;
          if(unit>=1 && Math.abs(a-unit)<unit*0.7 && Math.abs(b3-unit)<unit*0.7 && Math.abs(c-3*unit)<3*unit*0.4 && Math.abs(d-unit)<unit*0.7 && Math.abs(e-unit)<unit*0.7){
            cands.push({x:r2[i+2].start+c/2, y:y, u:unit});
          }
        }
      }
    }
    // مسح الأعمدة كمان (عشان الصور المايلة)
    for(var x2=0;x2<w;x2++){
      var runs2=[], cur2=-1, start2=0;
      for(var y2=0;y2<h;y2++){
        var v2=b[y2*w+x2]?1:0;
        if(y2===0){ cur2=v2; start2=0; continue; }
        if(v2!==cur2){ runs2.push({len:y2-start2, start:start2, dark:cur2}); cur2=v2; start2=y2; }
      }
      runs2.push({len:h-start2, start:start2, dark:cur2});
      for(var i2=0;i2+4<runs2.length;i2++){
        if(runs2[i2].dark===1 && runs2[i2+1].dark===0 && runs2[i2+2].dark===1 && runs2[i2+3].dark===0 && runs2[i2+4].dark===1){
          var A=runs2[i2].len,B=runs2[i2+1].len,C=runs2[i2+2].len,D=runs2[i2+3].len,E=runs2[i2+4].len;
          var U=(A+B+C+D+E)/7;
          if(U>=1 && Math.abs(A-U)<U*0.7 && Math.abs(B-U)<U*0.7 && Math.abs(C-3*U)<3*U*0.4 && Math.abs(D-U)<U*0.7 && Math.abs(E-U)<U*0.7){
            cands.push({x:x2, y:runs2[i2+2].start+C/2, u:U});
          }
        }
      }
    }
    // cluster
    var cl=[];
    cands.forEach(function(c){
      for(var i=0;i<cl.length;i++){
        var g2=cl[i];
        if(Math.abs(g2.x-c.x)<c.u*3 && Math.abs(g2.y-c.y)<c.u*3){ g2.n++; g2.x=(g2.x*(g2.n-1)+c.x)/g2.n; g2.y=(g2.y*(g2.n-1)+c.y)/g2.n; g2.u=(g2.u*(g2.n-1)+c.u)/g2.n; return; }
      }
      cl.push({x:c.x,y:c.y,u:c.u,n:1});
    });
    cl=cl.filter(function(c){ return c.n>=2; });
    cl.sort(function(a,b){ return b.n-a.n; });
    return cl.slice(0,14);
  }
  function pick3(cl){
    if(cl.length<3) return null;
    var best=null;
    for(var i=0;i<cl.length;i++) for(var j=i+1;j<cl.length;j++) for(var k=j+1;k<cl.length;k++){
      var P=[cl[i],cl[j],cl[k]];
      var us=P.map(function(p){return p.u;});
      var um=(us[0]+us[1]+us[2])/3;
      if(Math.max.apply(null,us)-Math.min.apply(null,us) > um*0.45) continue;
      // الزاوية القائمة عند واحد منهم
      for(var v=0;v<3;v++){
        var p0=P[v], p1=P[(v+1)%3], p2=P[(v+2)%3];
        var a={x:p1.x-p0.x,y:p1.y-p0.y}, b={x:p2.x-p0.x,y:p2.y-p0.y};
        var la=Math.hypot(a.x,a.y), lb=Math.hypot(b.x,b.y);
        if(la<um*5||lb<um*5) continue;
        var cos=Math.abs((a.x*b.x+a.y*b.y)/(la*lb));
        if(cos>0.28) continue;
        var ratio=Math.abs(la-lb)/Math.max(la,lb);
        if(ratio>0.45) continue;
        var score=cos+ratio;
        if(!best||score<best.score) best={score:score,tl:p0,q1:p1,q2:p2};
      }
    }
    if(!best) return null;
    return {a:best.tl,b:best.q1,c:best.q2,_best:best};
  }
  // ---------- sampling ----------
  function sample(b,w,h,corners,size){
    // corners: TL, TR, BL (finder centers) -> build full grid via homography
    var TL=corners.tl, TR=corners.tr, BL=corners.bl;
    // module coordinates of finder centers = (3.5,3.5) from each corner
    var m=new Array(size);
    for(var y=0;y<size;y++){ m[y]=new Uint8Array(size); }
    for(var yy=0;yy<size;yy++) for(var xx=0;xx<size;xx++){
      var u=(xx+0.5)/size, v=(yy+0.5)/size;
      // bilinear from three corners (affine approx for near-planar)
      var px=(1-u)*(1-v)*TL.x + u*(1-v)*TR.x + (1-u)*v*BL.x + u*v*(TR.x+BL.x-TL.x);
      var py=(1-u)*(1-v)*TL.y + u*(1-v)*TR.y + (1-u)*v*BL.y + u*v*(TR.y+BL.y-TL.y);
      var xi=Math.round(px), yi=Math.round(py);
      m[yy][xx]= (xi>=0&&yi>=0&&xi<w&&yi<h) ? b[yi*w+xi] : 0;
    }
    return m;
  }
  return {gray:gray,binarize:binarize,findFinders:findFinders,pick3:pick3,sample:sample,rsCorrect:rsCorrect};
})();
window.QRD=QRD;


/* ---------- الجزء الثاني: قراءة الرموز ---------- */
(function(root){
  function fnMask(size, version, ALIGN){
    var fn=[]; for(var i=0;i<size;i++){ fn.push(new Uint8Array(size)); }
    function set(x,y){ if(x>=0&&y>=0&&x<size&&y<size) fn[y][x]=1; }
    function finder(x0,y0){ for(var dy=-1;dy<=7;dy++) for(var dx=-1;dx<=7;dx++) set(x0+dx,y0+dy); }
    finder(0,0); finder(size-7,0); finder(0,size-7);
    for(var i2=0;i2<size;i2++){ set(i2,6); set(6,i2); }
    var al=ALIGN[version];
    for(var a=0;a<al.length;a++) for(var b=0;b<al.length;b++){
      var cx=al[a], cy=al[b];
      if((cx<=8&&cy<=8)||(cx>=size-9&&cy<=8)||(cx<=8&&cy>=size-9)) continue;
      for(var dy2=-2;dy2<=2;dy2++) for(var dx2=-2;dx2<=2;dx2++) set(cx+dx2,cy+dy2);
    }
    for(var k=0;k<9;k++){ set(8,k); set(k,8); }
    for(var k2=0;k2<8;k2++){ set(size-1-k2,8); set(8,size-1-k2); }
    set(8,size-8);
    if(version>=7){ for(var i7=0;i7<18;i7++){ var r=Math.floor(i7/3), c=i7%3; set(size-11+c,r); set(r,size-11+c); } }
    return fn;
  }
  function maskFn(k,x,y){
    switch(k){
      case 0: return (x+y)%2===0;
      case 1: return y%2===0;
      case 2: return x%3===0;
      case 3: return (x+y)%3===0;
      case 4: return (Math.floor(y/2)+Math.floor(x/3))%2===0;
      case 5: return ((x*y)%2+(x*y)%3)===0;
      case 6: return (((x*y)%2+(x*y)%3)%2)===0;
      case 7: return (((x+y)%2+(x*y)%3)%2)===0;
    }
    return false;
  }
  function readFormat(m,size){
    var b1=0,b2=0,i;
    // copy 1: around top-left
    var bits1=[];
    for(i=0;i<=5;i++) bits1.push(m[i][8]);
    bits1.push(m[7][8]); bits1.push(m[8][8]); bits1.push(m[8][7]);
    for(i=9;i<15;i++) bits1.push(m[8][14-i]);
    var bits2=[];
    for(i=0;i<8;i++) bits2.push(m[8][size-1-i]);
    for(i=8;i<15;i++) bits2.push(m[size-15+i][8]);
    function toInt(bits){ var v=0; for(var j=0;j<bits.length;j++) if(bits[j]) v|=(1<<j); return v; }
    var cands=[toInt(bits1), toInt(bits2)];
    var best=null, bestD=99;
    for(var c=0;c<2;c++){
      var raw=cands[c]^0x5412;
      for(var mask=0;mask<8;mask++){
        for(var ec=0;ec<1;ec++){
          var data=(ec<<3)|mask, rem=data;
          for(var t=0;t<10;t++) rem=(rem<<1)^(((rem>>>9)&1)*0x537);
          var full=((data<<10)|(rem&0x3FF))^0x5412;
          var d=0, x=cands[c]^full; while(x){ d+=x&1; x>>=1; }
          if(d<bestD){ bestD=d; best={ec:ec, mask:mask}; }
        }
      }
    }
    return bestD<=3 ? best : null;
  }
  function readCodewords(m,size,version){
    var fn=fnMask(size,version,root.__QRT.ALIGN);
    var bits=[], up=true;
    for(var right=size-1; right>=1; right-=2){
      if(right===6) right=5;
      for(var vert=0; vert<size; vert++){
        var y = up ? (size-1-vert) : vert;
        for(var j=0;j<2;j++){ var x=right-j; if(!fn[y][x]) bits.push(m[y][x]?1:0); }
      }
      up=!up;
    }
    var cw=[]; for(var i=0;i+7<bits.length;i+=8){ var v=0; for(var k=0;k<8;k++) v=(v<<1)|bits[i+k]; cw.push(v); }
    return cw;
  }
  function deinterleave(cw, version, ecLevel){
    var rows=root.__QRT.RSM[version];
    var blocks=[], totalData=0;
    if(rows.length===3){ for(var i=0;i<rows[0];i++) blocks.push({total:rows[1],data:rows[2]}); }
    else { for(var i2=0;i2<rows[0];i2++) blocks.push({total:rows[1],data:rows[2]}); for(var i3=0;i3<rows[3];i3++) blocks.push({total:rows[4],data:rows[5]}); }
    var eccLen=blocks[0].total-blocks[0].data;
    var dataBlocks=blocks.map(function(){return [];}), eccBlocks=blocks.map(function(){return [];});
    var idx=0, maxData=Math.max.apply(null, blocks.map(function(b){return b.data;}));
    for(var i4=0;i4<maxData;i4++) for(var b2=0;b2<blocks.length;b2++){ if(i4<blocks[b2].data && idx<cw.length) dataBlocks[b2].push(cw[idx++]); }
    for(var i5=0;i5<eccLen;i5++) for(var b3=0;b3<blocks.length;b3++){ if(idx<cw.length) eccBlocks[b3].push(cw[idx++]); }
    var out=[];
    for(var b4=0;b4<blocks.length;b4++){
      var full=dataBlocks[b4].concat(eccBlocks[b4]);
      var fixed=root.QRD.rsCorrect(full, eccLen);
      if(!fixed) return null;
      for(var j2=0;j2<blocks[b4].data;j2++) out.push(fixed[j2]);
    }
    return out;
  }
  function parseBytes(cw){
    var bits=[]; cw.forEach(function(c){ for(var k=7;k>=0;k--) bits.push((c>>k)&1); });
    var pos=0, out='';
    function read(n){ var v=0; for(var i=0;i<n;i++){ v=(v<<1)|(bits[pos++]||0); } return v; }
    while(pos+4<=bits.length){
      var mode=read(4);
      if(mode===0) break;
      if(mode===4){ // byte
        var cnt=read(pos<10?8:16); // rough; refined below
        var bytes=[];
        for(var i=0;i<cnt && pos+8<=bits.length;i++) bytes.push(read(8));
        try{ out += decodeURIComponent(bytes.map(function(b){return '%'+('0'+b.toString(16)).slice(-2);}).join('')); }
        catch(e){ out += String.fromCharCode.apply(null, bytes); }
      } else if(mode===2){ var cnt2=read(9), s2='';
        var AL='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
        for(var j=0;j+1<cnt2;j+=2){ var v=read(11); s2+=AL[Math.floor(v/45)]+AL[v%45]; }
        if(cnt2%2) s2+=AL[read(6)];
        out+=s2;
      } else if(mode===1){ var cnt3=read(10), s3='';
        for(var k2=0;k2+1<cnt3;k2+=2){ var v2=read(11); s3+=String.fromCharCode(Math.floor(v2/45))+String.fromCharCode(v2%45); }
        if(cnt3%2) s3+=String.fromCharCode(read(6));
        out+=s3;
      } else { break; }
    }
    return out;
  }
  function tryTriple(b,w,h,P){
    // P: [p0,p1,p2] — نحدد الرأس القائمة
    var best=null,bestCos=2;
    for(var i=0;i<3;i++){
      var p=P[i], q1=P[(i+1)%3], q2=P[(i+2)%3];
      var v1={x:q1.x-p.x,y:q1.y-p.y}, v2={x:q2.x-p.x,y:q2.y-p.y};
      var cos=(v1.x*v2.x+v1.y*v2.y)/(Math.hypot(v1.x,v1.y)*Math.hypot(v2.x,v2.y)||1);
      if(Math.abs(cos)<Math.abs(bestCos)){ bestCos=cos; best={p:p,q1:q1,q2:q2}; }
    }
    if(!best) return null;
    var TL=best.p;
    var vA={x:best.q1.x-TL.x,y:best.q1.y-TL.y}, vB={x:best.q2.x-TL.x,y:best.q2.y-TL.y};
    var TR=(vA.x*vB.y-vA.y*vB.x)>0?best.q1:best.q2;
    var BL=(TR===best.q1)?best.q2:best.q1;
    for(var v=1;v<=40;v++){
      var size=v*4+17;
      var m=sampleCorners(b,w,h,TL,TR,BL,size);
      var fmt=readFormat(m,size);
      if(!fmt) continue;
      var unmasked=unmask(m,size,fmt.mask,v);
      var cw=readCodewords(unmasked,size,v);
      var data=deinterleave(cw,v,fmt.ec);
      if(!data) continue;
      var txt=parseBytes(data);
      if(txt) return {text:txt,version:v,size:size};
    }
    return null;
  }
  function decodeImage(imgData){
    var w=imgData.width, h=imgData.height;
    var g=root.QRD.gray(imgData.data,w,h);
    var b=root.QRD.binarize(g,w,h);
    var cl=root.QRD.findFinders(b,w,h);
    if(cl.length<3) return null;
    // جرّب كل التوليفات المعقولة (مرتبة بقرب الزوايا القائمة)
    var combos=[];
    for(var i=0;i<cl.length;i++) for(var j=i+1;j<cl.length;j++) for(var k=j+1;k<cl.length;k++){
      var P=[cl[i],cl[j],cl[k]];
      var us=P.map(function(p){return p.u;});
      var um=(us[0]+us[1]+us[2])/3;
      if(Math.max.apply(null,us)-Math.min.apply(null,us) > um*0.45) continue;
      var bestCos=2, bestRatio=2;
      for(var v=0;v<3;v++){
        var p0=P[v], p1=P[(v+1)%3], p2=P[(v+2)%3];
        var a={x:p1.x-p0.x,y:p1.y-p0.y}, b2={x:p2.x-p0.x,y:p2.y-p0.y};
        var la=Math.hypot(a.x,a.y), lb=Math.hypot(b2.x,b2.y);
        if(la<um*5||lb<um*5) continue;
        var cos=Math.abs((a.x*b2.x+a.y*b2.y)/(la*lb));
        if(cos<bestCos){ bestCos=cos; bestRatio=Math.abs(la-lb)/Math.max(la,lb); }
      }
      if(bestCos>0.3||bestRatio>0.45) continue;
      combos.push({P:P, score:bestCos+bestRatio});
    }
    combos.sort(function(x,y){ return x.score-y.score; });
    for(var c=0;c<combos.length && c<8;c++){
      var out=tryTriple(b,w,h,combos[c].P);
      if(out) return out;
    }
    return null;
  }
  function sampleCorners(b,w,h,TL,TR,BL,size){
    var m=new Array(size); for(var i=0;i<size;i++) m[i]=new Uint8Array(size);
    for(var y=0;y<size;y++) for(var x=0;x<size;x++){
      var u=(x-3)/(size-7), v=(y-3)/(size-7);
      var px=TL.x+u*(TR.x-TL.x)+v*(BL.x-TL.x);
      var py=TL.y+u*(TR.y-TL.y)+v*(BL.y-TL.y);
      var xi=Math.round(px), yi=Math.round(py);
      m[y][x]=(xi>=0&&yi>=0&&xi<w&&yi<h)?b[yi*w+xi]:0;
    }
    return m;
  }
  function unmask(m,size,mask,version){
    var fn=fnMask(size,version,root.__QRT.ALIGN);
    var out=new Array(size); for(var i=0;i<size;i++) out[i]=new Uint8Array(size);
    for(var y=0;y<size;y++) for(var x=0;x<size;x++){
      var v=m[y][x];
      if(!fn[y][x] && maskFn(mask,x,y)) v^=1;
      out[y][x]=v;
    }
    return out;
  }
  root.QRD.decodeImage=decodeImage;
  root.__QRT={RSM:QR.RSM,ALIGN:QR.ALIGN};
  root.QRD._x={readFormat:readFormat,sampleCorners:sampleCorners,unmask:unmask,readCodewords:readCodewords,deinterleave:deinterleave,parseBytes:parseBytes};
})(typeof window!=='undefined'?window:global);

function toast2(t){
  try{ if(window.APP&&typeof APP.toast==='function'){ APP.toast(t); return; } }catch(e){}
  try{ var el=document.querySelector('.toast,#toast'); if(el){ el.textContent=t; el.style.opacity='1'; setTimeout(function(){el.style.opacity='0';},2500);} }catch(e){}
}
function mkQR(text,px){
  try{ var r=QR.encode(text); if(!r) return null;
    var s=Math.max(2,Math.floor(px/(r.size+8))), side=(r.size+8)*s;
    var c=document.createElement('canvas'); c.width=side; c.height=side;
    c.style.cssText='width:'+px+'px;height:'+px+'px;background:#fff;border-radius:10px;display:block;margin:8px auto';
    var g=c.getContext('2d'); g.fillStyle='#fff'; g.fillRect(0,0,side,side); g.fillStyle='#0E3D22';
    for(var y=0;y<r.size;y++) for(var x=0;x<r.size;x++) if(r.modules[y][x]) g.fillRect((x+4)*s,(y+4)*s,s,s);
    return c;
  }catch(e){ return null; }
}
function decorate(){
  try{
    /* ١) QR تحت رقم الجهاز */
    var d=document.getElementById('lic-dev');
    if(d && !d.__qr && d.value){ var c=mkQR(d.value,150); if(c){ d.parentNode.insertBefore(c, d.nextSibling); d.__qr=1; } }
    /* ٢) زرار المسح */
    var form=document.querySelector('form.lic-form')||document.querySelector('form');
    var inp=document.getElementById('lic-code');
    if(form && inp && !document.getElementById('lic-scan')){
      var fi=document.createElement('input'); fi.type='file'; fi.accept='image/*'; fi.setAttribute('capture','environment'); fi.id='lic-scan-file'; fi.style.display='none';
      var b=document.createElement('button'); b.type='button'; b.className='btn ghost'; b.id='lic-scan'; b.textContent='امسح الكود (كاميرا)'; b.style.marginBottom='8px';
      var msg=document.createElement('div'); msg.id='lic-scan-msg'; msg.style.cssText='font-size:12px;color:#6B7A70;min-height:16px;text-align:center';
      b.onclick=function(){ fi.value=''; fi.click(); };
      fi.addEventListener('change', function(ev){
        var f=ev.target.files&&ev.target.files[0]; if(!f){ return; }
        msg.textContent='بيقرا الصورة…';
        var fr=new FileReader();
        fr.onload=function(){
          var im=new Image();
          im.onload=function(){
            try{
              var sc=Math.min(1, 900/Math.max(im.width,im.height));
              var cv=document.createElement('canvas'); cv.width=Math.round(im.width*sc); cv.height=Math.round(im.height*sc);
              var g=cv.getContext('2d'); g.drawImage(im,0,0,cv.width,cv.height);
              var res=QRD.decodeImage(g.getImageData(0,0,cv.width,cv.height));
              if(!res||!res.text){ msg.textContent='مقدرتش أقرا QR في الصورة — جرب صورة أوضح أو الصق الكود'; return; }
              inp.value=res.text; msg.textContent='اتقرأ الكود — بيتحقق…';
              try{ APP.activateSubmit(); }catch(e){}
            }catch(e){ msg.textContent='مقدرتش أقرا الصورة'; }
          };
          im.onerror=function(){ msg.textContent='الصورة مش مقروءة'; };
          im.src=fr.result;
        };
        fr.readAsDataURL(f);
      }, true);
      form.insertBefore(msg, form.firstChild);
      form.insertBefore(b, msg.nextSibling);
      form.insertBefore(fi, b);
    }
    /* ٣) زرار التحديث في الشريط */
    var bar=document.querySelector('.topbar');
    if(bar && !document.getElementById('hupd')){
      var u=document.createElement('button');
      u.id='hupd'; u.type='button'; u.title='فحص التحديث';
      u.textContent='⟳';
      u.style.cssText='margin-inline-start:auto;background:transparent;border:0;font-size:18px;padding:4px 8px;cursor:pointer';
      u.onclick=function(ev){
        ev.preventDefault(); ev.stopPropagation();
        try{
          if(!APP.checkUpdate){ toast2('فحص التحديثات مش متاح دلوقتي'); return; }
          var r=APP.checkUpdate(true);
          if(r&&r.then) r.then(function(v){ if(v==='ok'||v==='none'||v==='latest') toast2('إنت على آخر إصدار'); }).catch(function(){});
        }catch(e){}
      };
      bar.appendChild(u);
    }
  }catch(e){}
}
setInterval(decorate, 800); decorate();
})();
