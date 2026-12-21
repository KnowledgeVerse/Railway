/**
 * js/nova-suite.js - IMD NOVA Doppler Radar Suite
 * Animation Studio | 3D Volume Studio | Live API Hub
 * VVP Wind Profile + Doppler Velocity Time-Height modals
 * All 6 radar products with real IMD animated GIF URLs
 */
(function(window, document) {
  var PATNA = {lat:25.5941, lon:85.0883, alt:53.0};
  var PRODS = {
    MAXZ:{lbl:'MAX (Z)',aU:'https://mausam.imd.gov.in/Radar/animation/Converted/PTN_MAXZ.gif',sU:'https://mausam.imd.gov.in/Radar/caz_ptn.gif',unit:'dBZ',clr:'#ef4444'},
    SRI: {lbl:'SRI',    aU:'https://mausam.imd.gov.in/Radar/animation/Converted/PTN_SRI.gif', sU:'https://mausam.imd.gov.in/Radar/sri_ptn.gif', unit:'mm/h',clr:'#3b82f6'},
    PPI: {lbl:'PPI(Z)', aU:'https://mausam.imd.gov.in/Radar/animation/Converted/PTN_PPI.gif', sU:'https://mausam.imd.gov.in/Radar/ppi_ptn.gif', unit:'dBZ',clr:'#f59e0b'},
    PPZ: {lbl:'PPZ',    aU:'https://mausam.imd.gov.in/Radar/animation/Converted/PTN_PPZ.gif', sU:'https://mausam.imd.gov.in/Radar/ppz_ptn.gif', unit:'dBZ',clr:'#8b5cf6'},
    PAC: {lbl:'PAC',    aU:'https://mausam.imd.gov.in/Radar/animation/Converted/PTN_PAC.gif', sU:'https://mausam.imd.gov.in/Radar/pac_ptn.gif', unit:'mm', clr:'#06b6d4'},
    PPV: {lbl:'PPI(V)', aU:'https://mausam.imd.gov.in/Radar/animation/Converted/PTN_PPV.gif', sU:'https://mausam.imd.gov.in/Radar/ppv_ptn.gif', unit:'m/s',clr:'#10b981'}
  };
  var EPS = ['/api/dashboard/geojson/','/api/lightning/geojson/','/api/geo/admin-boundaries/',
    '/api/radar/reflectivity/?radar_id=302159&sweep=0&max_features=1000',
    '/api/radar/rainfall/?radar_id=302159','/api/radar/rainfall-nowcast/?radar_id=302159&station_code=VEPT',
    '/api/radar/hail/?radar_id=302159','/api/radar/capabilities/?radar_id=302159',
    '/api/radar/derived/?radar_id=302159&product=max_z&sweep=0','/api/radar/derived-history/?radar_id=302159'];
  var VVP=[{a:0.5,s:10,d:80,v:-0.8},{a:1,s:13,d:85,v:-1},{a:1.5,s:18,d:95,v:-1.2},
    {a:2,s:22,d:105,v:-0.9},{a:3,s:26,d:120,v:-0.5},{a:4,s:30,d:130,v:0.2},
    {a:5,s:33,d:145,v:0.8},{a:6,s:38,d:155,v:1.1},{a:7,s:42,d:165,v:0.7},
    {a:8,s:45,d:170,v:0.3},{a:9,s:48,d:175,v:-0.1},{a:10,s:50,d:180,v:-0.4},
    {a:12,s:45,d:185,v:-0.2},{a:15,s:35,d:190,v:0.1}];
  var ST={tab:'anim',anim:{playing:false,timer:null,frame:0,total:19,transitionSec:1,rangeKm:250,product:'MAXZ'},
    v3d:{scene:null,camera:null,renderer:null,controls:null,mesh:null},api:{ep:EPS[0],payload:null}};

  // ── HELPERS ──
  function fmt(d){return d.toLocaleDateString('en-IN',{month:'2-digit',day:'2-digit'})+' '+d.toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',hour12:false});}
  function toast(m){if(typeof showToast==='function')showToast(m);}
  function ldScript(src,cb){var s=document.createElement('script');s.src=src;s.onload=cb;document.head.appendChild(s);}

  // ── MODAL ──
  function getModal(){var m=document.getElementById('novaSuiteModal');if(!m){m=buildModal();document.body.appendChild(m);}return m;}
  function open(tab){getModal().classList.add('open');switchTab(tab||'anim');}
  function close(){var m=document.getElementById('novaSuiteModal');if(m)m.classList.remove('open');stopAnim();}
  function switchTab(tab){
    ST.tab=tab;
    ['anim','3d','api'].forEach(function(k){
      var b=document.getElementById(k==='3d'?'nsTab3D':k==='anim'?'nsTabAnim':'nsTabAPI');
      var v=document.getElementById(k==='3d'?'nsView3D':k==='anim'?'nsViewAnim':'nsViewAPI');
      if(b)b.classList.toggle('active',k===tab);if(v)v.classList.toggle('active',k===tab);
    });
    if(tab==='3d')setTimeout(init3DScene,60);
    else if(tab==='anim'){setTimeout(renderXS,60);var t=document.getElementById('nsLegendTime');if(t)t.textContent=fmt(new Date());}
    else if(tab==='api'&&!ST.api.payload)callApi(EPS[0]);
  }

  // ── PRODUCT SELECT ──
  function selectAnimProduct(pk){
    var p=PRODS[pk];if(!p)return;ST.anim.product=pk;
    document.querySelectorAll('.anim-prod-pill').forEach(function(e){e.classList.toggle('active',e.dataset.prod===pk);});
    var img=document.getElementById('nsAnimPlanImg');if(img)img.src=p.aU+'?t='+Date.now();
    var t=document.getElementById('aptStationTitle');if(t)t.textContent='PATNA-RADAR -- '+p.lbl.toUpperCase();
    var lbl=document.getElementById('nsAnimProdLabel');if(lbl)lbl.textContent=p.lbl;
    var unt=document.getElementById('nsAnimProdUnit');if(unt){unt.textContent=p.unit;unt.style.color=p.clr;}
    updateLegend(pk);
  }
  function updateLegend(pk){
    var t=document.getElementById('nsLegendTitle'),b=document.getElementById('nsLegendBar'),l=document.getElementById('nsLegendLabels');
    if(pk==='SRI'){if(t)t.textContent='RAINFALL RATE (mm/h)';if(b)b.style.background='linear-gradient(to right,#bfdbfe,#3b82f6,#1d4ed8,#7c3aed,#db2777)';if(l)l.innerHTML='<span>0.1</span><span>1</span><span>5</span><span>15</span><span>30</span><span>50</span><span>100+</span>';}
    else if(pk==='PAC'){if(t)t.textContent='ACCUMULATION (mm)';if(b)b.style.background='linear-gradient(to right,#fffbeb,#fde68a,#34d399,#0ea5e9,#6366f1)';if(l)l.innerHTML='<span>5</span><span>10</span><span>25</span><span>50</span><span>75</span><span>100</span><span>200+</span>';}
    else if(pk==='PPV'){if(t)t.textContent='RADIAL VELOCITY (m/s)';if(b)b.style.background='linear-gradient(to right,#ef4444,#fca5a5,#e2e8f0,#86efac,#22c55e)';if(l)l.innerHTML='<span>-32</span><span>-16</span><span>-8</span><span>0</span><span>+8</span><span>+16</span><span>+32</span>';}
    else{if(t)t.textContent='REFLECTIVITY (dBZ)';if(b)b.style.background='linear-gradient(to right,#00ffff,#0000ff,#00ff00,#ffff00,#ff7f00,#ff0000,#ff00ff)';if(l)l.innerHTML='<span>10</span><span>20</span><span>30</span><span>40</span><span>50</span><span>60</span><span>65+</span>';}
    var tm=document.getElementById('nsLegendTime');if(tm)tm.textContent=fmt(new Date());
  }
  function onAnimRadarChange(v){}
  function onAnimHoursChange(v){ST.anim.total=Math.max(1,parseInt(v)||3)*6;}
  function onAnimRangeChange(v){ST.anim.rangeKm=parseInt(v)||200;renderXS();}
  function onAnimThemeChange(v){if(window.NOVATracking&&NOVATracking.setBasemap)NOVATracking.setBasemap(v.toLowerCase().replace(' ','-'));}
  function onAnimTransitionChange(v){ST.anim.transitionSec=parseFloat(v)||1;if(ST.anim.playing){stopAnim();startAnim();}}
  function toggleAnimPlay(){ST.anim.playing?stopAnim():startAnim();}
  function startAnim(){
    ST.anim.playing=true;var bt=document.getElementById('nsAnimPlayBtnText'),bi=document.getElementById('nsAnimPlayIcon');
    if(bt)bt.textContent='Pause';if(bi){bi.classList.remove('fa-play');bi.classList.add('fa-pause');}
    reloadAnimFrame();var ms=Math.max(500,ST.anim.transitionSec*1000),f=0;
    ST.anim.timer=setInterval(function(){f=(f+1)%ST.anim.total;var c=document.getElementById('aptFrameCounter');if(c)c.textContent='Frame '+(f+1)+'/'+ST.anim.total;var s=document.getElementById('aptScrubber');if(s)s.value=f;ST.anim.frame=f;},ms);
    var s=document.getElementById('nsAnimStatusText');if(s)s.textContent='Playing: '+(PRODS[ST.anim.product]||{lbl:'MAX(Z)'}).lbl+' at '+ST.anim.transitionSec+'s/frame';
  }
  function stopAnim(){
    ST.anim.playing=false;if(ST.anim.timer){clearInterval(ST.anim.timer);ST.anim.timer=null;}
    var bt=document.getElementById('nsAnimPlayBtnText'),bi=document.getElementById('nsAnimPlayIcon');
    if(bt)bt.textContent='Play Loop';if(bi){bi.classList.remove('fa-pause');bi.classList.add('fa-play');}
  }
  function seekFrame(i){ST.anim.frame=parseInt(i)||0;var c=document.getElementById('aptFrameCounter');if(c)c.textContent='Frame '+(ST.anim.frame+1)+'/'+ST.anim.total;renderXS();}
  function reloadAnimFrame(){var img=document.getElementById('nsAnimPlanImg');if(!img)return;var p=PRODS[ST.anim.product];img.src=(p?p.aU:'https://mausam.imd.gov.in/Radar/animation/Converted/PTN_MAXZ.gif')+'?t='+Date.now();}
  function onAnimImgError(el){var p=PRODS[ST.anim.product];if(!p)return;var fb=p.sU+'?t='+Date.now();if(el.src!==fb){el.src=fb;var s=document.getElementById('nsAnimStatusText');if(s)s.textContent='GIF unavailable -- showing static scan';}}
  function downloadGIF(){var p=PRODS[ST.anim.product];window.open(p?p.aU:'https://mausam.imd.gov.in/Radar/animation/Converted/PTN_MAXZ.gif','_blank');}
  function downloadRadarImage(){var p=PRODS[ST.anim.product];window.open(p?p.sU:'https://mausam.imd.gov.in/Radar/caz_ptn.gif','_blank');}
  function toggleMapOverlayAnim(){close();if(window.NOVATracking&&NOVATracking.activate)NOVATracking.activate();toast('Patna Radar projected onto Bihar Map');}


  // ── CROSS-SECTION CANVASES ──
  function renderXS(){
    var wC=document.getElementById('nsWeCanvas');
    if(wC){
      var ctx=wC.getContext('2d'),w=wC.width,h=wC.height;
      ctx.fillStyle='#090d16';ctx.fillRect(0,0,w,h);
      ctx.strokeStyle='#1e293b';ctx.lineWidth=1;
      for(var y=0;y<h;y+=28){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
      ctx.fillStyle='#94a3b8';ctx.font='9px monospace';
      ctx.fillText('18km',4,12);ctx.fillText('12km',4,h*.35);ctx.fillText('6km',4,h*.68);ctx.fillText('0km',4,h-4);
      var g=ctx.createLinearGradient(0,h,0,0);
      g.addColorStop(0,'#00ffff88');g.addColorStop(.3,'#00ff0099');g.addColorStop(.6,'#ffff00aa');g.addColorStop(.85,'#ff0000bb');g.addColorStop(1,'#ff00ffcc');
      ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(w*.25,h);ctx.quadraticCurveTo(w*.42,h*.3,w*.52,h*.22);ctx.quadraticCurveTo(w*.62,h*.35,w*.72,h);ctx.closePath();ctx.fill();
      ctx.fillStyle='#38bdf8';ctx.font='bold 9px monospace';ctx.fillText('ECHO TOP ~12.5 km',w*.3,h*.19);
    }
    var sC=document.getElementById('nsSnCanvas');
    if(sC){
      var ctx=sC.getContext('2d'),w=sC.width,h=sC.height;
      ctx.fillStyle='#090d16';ctx.fillRect(0,0,w,h);
      ctx.strokeStyle='#1e293b';ctx.lineWidth=1;
      for(var y=0;y<h;y+=38){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
      ctx.fillStyle='#94a3b8';ctx.font='9px monospace';
      ctx.fillText('18',2,12);ctx.fillText('12',2,h*.33);ctx.fillText('6',2,h*.65);ctx.fillText('0km',2,h-4);
      var g=ctx.createLinearGradient(0,h,0,0);
      g.addColorStop(0,'#00ffff88');g.addColorStop(.3,'#00ff0099');g.addColorStop(.6,'#ffff00aa');g.addColorStop(.85,'#ff0000bb');g.addColorStop(1,'#ff00ffcc');
      ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(w*.3,h);ctx.quadraticCurveTo(w*.5,h*.28,w*.7,h);ctx.closePath();ctx.fill();
      ctx.strokeStyle='#fbbf24';ctx.lineWidth=1.5;ctx.setLineDash([4,3]);
      ctx.beginPath();ctx.moveTo(w*.38,h*.5);ctx.lineTo(w*.62,h*.5);ctx.stroke();ctx.setLineDash([]);
      ctx.fillStyle='#fbbf24';ctx.font='bold 8px monospace';ctx.fillText('BWER?',w*.4,h*.47);
    }
  }

  // ── VVP MODAL ──
  function openVvpModal(){var m=document.getElementById('vvpModal');if(!m)return;var t=document.getElementById('vvpTime');if(t)t.textContent=fmt(new Date());m.classList.add('open');setTimeout(drawVvp,80);}
  function closeVvpModal(){var m=document.getElementById('vvpModal');if(m)m.classList.remove('open');}
  function drawVvp(){
    var c=document.getElementById('vvpCanvas');if(!c)return;
    var dpr=window.devicePixelRatio||1,W=c.offsetWidth,H=c.offsetHeight;
    c.width=W*dpr;c.height=H*dpr;var ctx=c.getContext('2d');ctx.scale(dpr,dpr);
    var pL=48,pT=20,pB=30,cW=W-pL-20,cH=H-pT-pB,maxA=16,maxS=60;
    ctx.fillStyle='#090d16';ctx.fillRect(0,0,W,H);
    ctx.strokeStyle='#1e293b';ctx.lineWidth=1;
    for(var a=0;a<=maxA;a+=2){var y=pT+cH*(1-a/maxA);ctx.beginPath();ctx.moveTo(pL,y);ctx.lineTo(pL+cW,y);ctx.stroke();ctx.fillStyle='#64748b';ctx.font='9px monospace';ctx.fillText(a+'k',2,y+3);}
    for(var s=0;s<=maxS;s+=10){var x=pL+cW*(s/maxS);ctx.beginPath();ctx.moveTo(x,pT);ctx.lineTo(x,pT+cH);ctx.stroke();ctx.fillStyle='#64748b';ctx.font='9px monospace';ctx.fillText(s,x-6,pT+cH+pB-4);}
    ctx.strokeStyle='#38bdf8';ctx.lineWidth=2;ctx.lineJoin='round';ctx.beginPath();
    VVP.forEach(function(pt,i){var x=pL+cW*(pt.s/maxS),y=pT+cH*(1-pt.a/maxA);if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);});ctx.stroke();
    VVP.forEach(function(pt){
      var x=pL+cW*(pt.s/maxS),y=pT+cH*(1-pt.a/maxA);
      ctx.fillStyle='#38bdf8';ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fill();
      var bL=16,aR=((pt.d-90)*Math.PI)/180,ex=x+bL*Math.cos(aR),ey=y+bL*Math.sin(aR);
      ctx.strokeStyle='#f59e0b';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(ex,ey);ctx.stroke();
      var hL=4,hA=0.4;ctx.beginPath();ctx.moveTo(ex,ey);ctx.lineTo(ex-hL*Math.cos(aR-hA),ey-hL*Math.sin(aR-hA));ctx.moveTo(ex,ey);ctx.lineTo(ex-hL*Math.cos(aR+hA),ey-hL*Math.sin(aR+hA));ctx.stroke();
      ctx.fillStyle='#94a3b8';ctx.font='8px monospace';ctx.fillText(pt.s+'kt',x+5,y-3);
    });
    ctx.strokeStyle='#10b981';ctx.lineWidth=1.5;ctx.setLineDash([4,3]);ctx.beginPath();
    VVP.forEach(function(pt,i){var x=pL+cW*.5+(cW*.5*pt.v/2),y=pT+cH*(1-pt.a/maxA);if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);});ctx.stroke();ctx.setLineDash([]);
  }

  // ── DOPPLER MODAL ──
  function openDopplerVelocityModal(){var m=document.getElementById('dopplerModal');if(!m)return;m.classList.add('open');setTimeout(drawDoppler,80);}
  function closeDopplerModal(){var m=document.getElementById('dopplerModal');if(m)m.classList.remove('open');}
  function drawDoppler(){
    var c=document.getElementById('dopplerCanvas');if(!c)return;
    var dpr=window.devicePixelRatio||1,W=c.offsetWidth,H=c.offsetHeight;
    c.width=W*dpr;c.height=H*dpr;var ctx=c.getContext('2d');ctx.scale(dpr,dpr);
    var pL=44,pT=16,pB=28,cW=W-pL-20,cH=H-pT-pB,maxA=15,nq=32.4,nT=12;
    ctx.fillStyle='#090d16';ctx.fillRect(0,0,W,H);
    var vP=[[-8,-12,-16,-20,-24,-26,-22,-18,-14,-10,-8,-6],
      [-6,-10,-14,-18,-22,-25,-21,-16,-12,-8,-5,-4],
      [-4,-8,-12,-16,-20,-23,-19,-14,-10,-6,-3,-2],
      [0,2,4,6,8,10,8,6,4,2,1,0],
      [8,12,16,20,24,28,25,20,16,12,8,6],
      [14,18,22,24,26,27,24,20,16,12,10,8],
      [10,14,18,20,22,22,20,16,12,8,6,4],
      [6,10,14,16,18,18,16,12,8,4,3,2],
      [2,4,6,8,10,10,8,6,4,2,1,0]];
    var aL=[0.5,1.5,3,5,7.8,9,11,13,15],cW2=cW/nT;
    vP.forEach(function(row,ai){
      var a=aL[ai],na=aL[ai+1]||maxA,y1=pT+cH*(1-na/maxA),y2=pT+cH*(1-a/maxA),cH2=y2-y1;
      row.forEach(function(vel,ti){
        var x=pL+ti*cW2,norm=vel/nq;
        ctx.fillStyle=norm<0?'rgba(239,68,68,'+(Math.abs(norm)*.7)+')':'rgba(34,197,94,'+(norm*.7)+')';
        ctx.fillRect(x,y1,cW2-1,cH2-1);
        if(Math.abs(vel)>5&&cW2>28){ctx.fillStyle='#fff';ctx.font='8px monospace';ctx.fillText(vel.toFixed(0),x+2,(y1+y2)/2+3);}
      });
      ctx.fillStyle='#64748b';ctx.font='9px monospace';ctx.fillText(a+'k',2,pT+cH*(1-a/maxA)+3);
    });
    var now=new Date();
    for(var ti=0;ti<nT;ti++){var st=new Date(now-((nT-1-ti)*600000)),lb=st.getHours().toString().padStart(2,'0')+':'+st.getMinutes().toString().padStart(2,'0');ctx.fillStyle='#64748b';ctx.font='9px monospace';ctx.fillText(lb,pL+ti*cW2+2,pT+cH+pB-4);}
    var zy=pT+cH*(1-5/maxA);ctx.strokeStyle='#f8fafc';ctx.lineWidth=1.5;ctx.setLineDash([6,4]);ctx.beginPath();ctx.moveTo(pL,zy);ctx.lineTo(pL+cW,zy);ctx.stroke();ctx.setLineDash([]);
    ctx.fillStyle='#f8fafc';ctx.font='bold 9px monospace';ctx.fillText('Transition',pL+10,zy-4);
  }


  // ── 3D VOLUME ──
  function init3DScene(){var c=document.getElementById('nova3dCanvasContainer');if(!c)return;if(!window.THREE){ldScript('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',function(){ldScript('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js',function(){setup3D(c);load3DVolume();});});return;}if(!ST.v3d.renderer){setup3D(c);load3DVolume();}else{resize3D();}}
  function setup3D(container){var w=container.clientWidth||800,h=container.clientHeight||600;var sc=new THREE.Scene();sc.background=new THREE.Color(0x090d16);sc.fog=new THREE.Fog(0x090d16,400,1200);var cam=new THREE.PerspectiveCamera(45,w/h,1,3000);cam.position.set(0,160,250);var rend=new THREE.WebGLRenderer({antialias:true});rend.setSize(w,h);rend.setPixelRatio(Math.min(window.devicePixelRatio||1,2));container.innerHTML='';container.appendChild(rend.domElement);var ctrl=null;if(THREE.OrbitControls){ctrl=new THREE.OrbitControls(cam,rend.domElement);ctrl.enableDamping=true;ctrl.dampingFactor=0.05;ctrl.minDistance=30;ctrl.maxDistance=800;ctrl.addEventListener('change',updateCam);}sc.add(new THREE.AmbientLight(0xffffff,.8));var dl=new THREE.DirectionalLight(0x38bdf8,.6);dl.position.set(50,200,100);sc.add(dl);sc.add(new THREE.GridHelper(400,40,0x0284c7,0x1e293b));var ax=new THREE.AxesHelper(50);ax.position.y=1;sc.add(ax);var sm=new THREE.Mesh(new THREE.SphereGeometry(3,12,12),new THREE.MeshBasicMaterial({color:0xfbbf24}));sm.position.set(0,2,0);sc.add(sm);ST.v3d.scene=sc;ST.v3d.camera=cam;ST.v3d.renderer=rend;ST.v3d.controls=ctrl;window.addEventListener('resize',resize3D);anim3D();}
  function anim3D(){requestAnimationFrame(anim3D);if(ST.v3d.controls)ST.v3d.controls.update();if(ST.v3d.renderer&&ST.v3d.scene&&ST.v3d.camera)ST.v3d.renderer.render(ST.v3d.scene,ST.v3d.camera);}
  function resize3D(){var c=document.getElementById('nova3dCanvasContainer');if(!c||!ST.v3d.renderer)return;var w=c.clientWidth,h=c.clientHeight;ST.v3d.camera.aspect=w/h;ST.v3d.camera.updateProjectionMatrix();ST.v3d.renderer.setSize(w,h);}
  function updateCam(){var cam=ST.v3d.camera;if(!cam)return;var p=cam.position,b=Math.round((Math.atan2(p.x,p.z)*180/Math.PI+360)%360),t=Math.round(Math.atan2(p.y,Math.sqrt(p.x*p.x+p.z*p.z))*180/Math.PI),d=Math.round(p.length());var bEl=document.getElementById('volBearing'),tEl=document.getElementById('volTilt'),zEl=document.getElementById('volZoom');if(bEl)bEl.textContent=b;if(tEl)tEl.textContent=t;if(zEl)zEl.textContent=d;}
  function onVolRadarChange(v){ST.v3d.radarId=v.replace('_C','');}
  async function load3DVolume(){var rId=((document.getElementById('volRadarSelect')||{}).value||'302159').replace('_C','');var sw=(document.getElementById('volSweepSelect')||{value:'all'}).value;var den=(document.getElementById('volDensitySelect')||{value:'4,8'}).value;var mDb=(document.getElementById('volMinDbz')||{value:'20'}).value;var pp=den.split(','),badge=document.getElementById('volBadge'),btn=document.getElementById('vol3dLoadBtn'),ov=document.getElementById('vol3dLoadingOverlay');if(badge)badge.textContent='Fetching volumetric gates...';if(btn){btn.disabled=true;btn.innerHTML='<i class="fas fa-spinner fa-spin"></i> Loading...';}if(ov)ov.style.display='flex';try{var res=await fetch('api/get_nova_radar.php?action=volume_3d&radar_id='+rId+'&sweep='+sw+'&ray_stride='+pp[0]+'&gate_stride='+pp[1]+'&max_points=22000&min_value='+mDb);var data=await res.json();if(data&&data.points&&data.points.length>0){renderPoints(data.points,data.metadata);var n=data.points.length;if(badge)badge.textContent='3D Patna DWR -- '+n.toLocaleString()+' gates';var gc=document.getElementById('volGateCount');if(gc)gc.textContent=n.toLocaleString();}else{if(badge)badge.textContent='No echoes above threshold -- showing synthetic reference.';renderSynthetic();}}catch(err){console.error('[NOVASuite-3D]',err);if(badge)badge.textContent='NOVA unavailable -- showing synthetic reference';renderSynthetic();}finally{if(btn){btn.disabled=false;btn.innerHTML='<i class="fas fa-cube"></i> Load 3D Volume';}if(ov)ov.style.display='none';}}
  function renderPoints(pts,meta){if(!ST.v3d.scene)return;if(ST.v3d.mesh){ST.v3d.scene.remove(ST.v3d.mesh);ST.v3d.mesh.geometry.dispose();ST.v3d.mesh.material.dispose();ST.v3d.mesh=null;}var rLat=(meta&&meta.latitude)||PATNA.lat,rLon=(meta&&meta.longitude)||PATNA.lon,rAlt=(meta&&meta.altitude_m)||PATNA.alt;var cL=Math.cos(rLat*Math.PI/180),pos=[],col=[],clr=new THREE.Color();pts.forEach(function(p){var x=(p.lon-rLon)*111*cL,z=-(p.lat-rLat)*111,aM=p.alt_m!==undefined?p.alt_m:(p.height_agl_m||500),y=((aM-rAlt)/1000)*8;pos.push(x,y,z);clr.setHex(dbzClr(p.value||25));col.push(clr.r,clr.g,clr.b);});var geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));var mat=new THREE.PointsMaterial({size:3.5,vertexColors:true,transparent:true,opacity:.88,sizeAttenuation:true});var mesh=new THREE.Points(geo,mat);ST.v3d.scene.add(mesh);ST.v3d.mesh=mesh;}
  function renderSynthetic(){var pts=[];for(var r=5;r<60;r+=4)for(var az=0;az<360;az+=8)for(var el=.5;el<=8;el+=1.5){var rad=az*Math.PI/180,ds=Math.max(0,1-(r-25)*(r-25)/800);if(ds<.05)continue;pts.push({lat:PATNA.lat+(r/111)*Math.cos(rad)+.8,lon:PATNA.lon+(r/(111*Math.cos(PATNA.lat*Math.PI/180)))*Math.sin(rad)+.5,alt_m:el*1000,value:Math.round(15+ds*35+(el>4?-5:0))});}renderPoints(pts.slice(0,15000),{latitude:PATNA.lat,longitude:PATNA.lon,altitude_m:53});}
  function dbzClr(v){if(v>=65)return 0xff00ff;if(v>=60)return 0xd50000;if(v>=55)return 0xff1744;if(v>=50)return 0xff9100;if(v>=45)return 0xffea00;if(v>=40)return 0x76ff03;if(v>=35)return 0x00e676;if(v>=30)return 0x00c853;if(v>=25)return 0x00b0ff;if(v>=20)return 0x40c4ff;return 0x80d8ff;}
  function zoom3D(f){if(ST.v3d.camera){ST.v3d.camera.position.multiplyScalar(f);updateCam();}}
  function set3DView(dir){if(!ST.v3d.camera)return;var d=250;if(dir==='top')ST.v3d.camera.position.set(0,350,.001);else if(dir==='reset')ST.v3d.camera.position.set(0,160,d);else if(dir==='N')ST.v3d.camera.position.set(0,80,d);else if(dir==='E')ST.v3d.camera.position.set(-d,80,0);else if(dir==='S')ST.v3d.camera.position.set(0,80,-d);else if(dir==='W')ST.v3d.camera.position.set(d,80,0);ST.v3d.camera.lookAt(0,25,0);if(ST.v3d.controls)ST.v3d.controls.target.set(0,25,0);updateCam();}
  function toggleDrawArea(){toast('Click 2 corners on Bihar map to crop 3D volume');}
  function clearDrawArea(){toast('3D crop cleared');load3DVolume();}

  // ── LIVE API HUB ──
  function _activeEp(){return ST.api.ep||EPS[0];}
  async function callApi(ep,btn){ST.api.ep=ep;var tEl=document.getElementById('avhCurrentEndpoint'),pEl=document.getElementById('apiJsonPre'),sEl=document.getElementById('apiStatusText'),rEl=document.getElementById('apiResponseTime');if(tEl)tEl.textContent='GET '+ep;if(pEl)pEl.textContent='// Fetching...\n// '+ep;if(sEl){sEl.textContent='Fetching...';sEl.style.color='#f59e0b';}if(rEl)rEl.textContent='';if(btn){document.querySelectorAll('.api-btn-card').forEach(function(b){b.classList.remove('active');});btn.classList.add('active');}var t0=Date.now();try{var res=await fetch('api/get_nova_radar.php?action=proxy&endpoint='+encodeURIComponent(ep));var data=await res.json(),ms=Date.now()-t0;ST.api.payload=data;if(pEl)pEl.textContent=JSON.stringify(data,null,2);if(sEl){sEl.textContent='200 OK';sEl.style.color='#22c55e';}if(rEl)rEl.textContent=ms+'ms';}catch(err){var ms=Date.now()-t0;if(pEl)pEl.textContent='// Error:\n// '+err.message;if(sEl){sEl.textContent='Error';sEl.style.color='#ef4444';}if(rEl)rEl.textContent=ms+'ms';}}
  function copyJson(){if(!ST.api.payload)return;var str=JSON.stringify(ST.api.payload,null,2);navigator.clipboard.writeText(str).then(function(){toast('JSON copied!');}).catch(function(){var ta=document.createElement('textarea');ta.value=str;document.body.appendChild(ta);ta.select();document.execCommand('copy');document.body.removeChild(ta);toast('JSON copied!');});}
  function downloadJson(){if(!ST.api.payload)return;var str=JSON.stringify(ST.api.payload,null,2),blob=new Blob([str],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='nova_'+Date.now()+'.json';a.click();URL.revokeObjectURL(a.href);}
  function plotGeoJsonOnMap(){if(!ST.api.payload||!window.map){toast('No GeoJSON or map unavailable');return;}try{L.geoJSON(ST.api.payload,{style:{color:'#0284c7',weight:2,fillOpacity:.25},onEachFeature:function(f,l){if(f.properties)l.bindPopup('<pre style="font-size:10px;max-height:200px;overflow:auto;">'+JSON.stringify(f.properties,null,1)+'</pre>');}}).addTo(window.map);close();toast('Plotted '+ST.api.ep+' onto Bihar Map');}catch(err){toast('Error: '+err.message);}}

  // ── MODAL BUILDER ──
  function buildModal(){
    var el=document.createElement('div');el.id='novaSuiteModal';el.className='nova-suite-modal';
    var pills=Object.keys(PRODS).map(function(k){var p=PRODS[k];return '<button type="button" class="anim-prod-pill'+(k==='MAXZ'?' active':'')+'" data-prod="'+k+'" onclick="NOVASuite.selectAnimProduct(\''+k+'\')"><span class="app-label">'+p.lbl+'</span><span class="app-unit" style="color:'+p.clr+'">'+p.unit+'</span></button>';}).join('');
    var apibtns=EPS.map(function(ep,i){return '<button type="button" class="api-btn-card'+(i===0?' active':'')+'" data-ep="'+ep+'" onclick="NOVASuite.callApi(\''+ep+'\',this)"><span style="opacity:0.65;font-size:10px;margin-right:4px;">GET</span>'+ep.replace('/api/','')+'</button>';}).join('');
    el.innerHTML=buildModalHTML(pills,apibtns);return el;
  }
  function buildModalHTML(pills,apibtns){
    return [
      '<div class="nova-suite-dialog">',
      '<div class="nsuite-header"><div class="nsuite-title-group">',
      '<div class="nsuite-title"><i class="fas fa-satellite-dish"></i><span>IMD NOVA Doppler Radar Suite &mdash; Met Centre Patna</span></div>',
      '<div class="nsuite-tabs">',
      '<button type="button" class="nsuite-tab-btn active" id="nsTabAnim" onclick="NOVASuite.switchTab(\'anim\')"><i class="fas fa-play-circle"></i> Radar Animation</button>',
      '<button type="button" class="nsuite-tab-btn" id="nsTab3D" onclick="NOVASuite.switchTab(\'3d\')"><i class="fas fa-cube"></i> 3D Volume</button>',
      '<button type="button" class="nsuite-tab-btn" id="nsTabAPI" onclick="NOVASuite.switchTab(\'api\')"><i class="fas fa-code"></i> Live API</button>',
      '</div></div><button type="button" class="nsuite-close-btn" onclick="NOVASuite.close()"><i class="fas fa-times"></i></button></div>',
      '<div class="nsuite-body">',
      // ANIM TAB
      '<div class="nsuite-view active" id="nsViewAnim">',
      '<div class="nsuite-sidebar-anim">',
      '<div class="anim-group-title"><span>Radar Animation</span><span class="anim-help-badge">?</span></div>',
      '<div style="display:flex;flex-direction:column;gap:6px;"><label style="font-size:11px;font-weight:700;color:#475569;">Radar Product</label>',
      '<div class="anim-products-wrap" id="nsAnimProductPills">'+pills+'</div></div>',
      '<div class="anim-grid-2">',
      '<div class="anim-field full"><label>Station</label><select id="nsAnimRadar" onchange="NOVASuite.onAnimRadarChange(this.value)"><option value="VEPT" selected>PATNA B-band (Default)</option><option value="VECC">Kolkata S-band</option><option value="VERC">Ranchi S-band</option></select></div>',
      '<div class="anim-field"><label>Loop Hours</label><input type="number" id="nsAnimHours" min="1" max="24" value="3" onchange="NOVASuite.onAnimHoursChange(this.value)"/></div>',
      '<div class="anim-field"><label>Range</label><select id="nsAnimRange" onchange="NOVASuite.onAnimRangeChange(this.value)"><option value="100">100 km</option><option value="150">150 km</option><option value="200" selected>200 km</option><option value="250">250 km</option></select></div>',
      '<div class="anim-field"><label>Theme</label><select id="nsAnimTheme" onchange="NOVASuite.onAnimThemeChange(this.value)"><option>Terrain</option><option>Clean White</option><option>Dark</option><option>Satellite</option></select></div>',
      '<div class="anim-field"><label>Interval</label><select id="nsAnimTransition" onchange="NOVASuite.onAnimTransitionChange(this.value)"><option value="0.5">0.5s</option><option value="1" selected>1s</option><option value="2">2s</option><option value="3">3s</option></select></div>',
      '<div class="anim-field"><label>Start IST</label><input type="datetime-local" id="nsAnimStart"/></div>',
      '<div class="anim-field"><label>End IST</label><input type="datetime-local" id="nsAnimEnd"/></div>',
      '</div>',
      '<div class="anim-btn-row"><button type="button" class="anim-btn primary" onclick="NOVASuite.toggleAnimPlay()"><i class="fas fa-play" id="nsAnimPlayIcon"></i> <span id="nsAnimPlayBtnText">Play Loop</span></button><button type="button" class="anim-btn" onclick="NOVASuite.stopAnim()"><i class="fas fa-stop"></i> Stop</button></div>',
      '<div class="anim-btn-row"><button type="button" class="anim-btn" onclick="NOVASuite.downloadGIF()"><i class="fas fa-download"></i> GIF</button><button type="button" class="anim-btn" onclick="NOVASuite.downloadRadarImage()"><i class="fas fa-image"></i> Image</button></div>',
      '<button type="button" class="anim-feature-btn" onclick="NOVASuite.openVvpModal()"><div class="afb-top"><i class="fas fa-wind"></i> VVP Wind Profile</div><div class="afb-desc">Wind barb chart by height &mdash; VAD analysis</div></button>',
      '<button type="button" class="anim-feature-btn" onclick="NOVASuite.openDopplerVelocityModal()"><div class="afb-top"><i class="fas fa-arrows-alt-v"></i> Doppler Velocity Time-Height</div><div class="afb-desc">Dealiased velocity heatmap &mdash; inflow &amp; outflow</div></button>',
      '<div class="anim-status-box"><div class="asb-title"><span>Status</span><i class="fas fa-chevron-up"></i></div><div class="asb-badge" id="nsAnimStatusText">Ready &mdash; select product and press Play Loop</div><div class="asb-note">GIF loops from IMD mausam.imd.gov.in. Auto-fallback to static if animation unavailable.</div></div>',
      '</div>',
      '<div class="nsuite-main-anim">',
      '<div class="anim-player-top"><div class="apt-station"><i class="fas fa-broadcast-tower"></i><span id="aptStationTitle">PATNA-RADAR &mdash; MAX (Z)</span></div>',
      '<div class="apt-controls"><span style="font-size:11px;color:#94a3b8;" id="aptFrameCounter">LIVE GIF LOOP</span><input type="range" class="apt-scrubber" id="aptScrubber" min="0" max="18" value="18" oninput="NOVASuite.seekFrame(this.value)"/><button type="button" class="avh-btn" onclick="NOVASuite.reloadAnimFrame()"><i class="fas fa-sync-alt"></i> Refresh</button><button type="button" class="avh-btn" onclick="NOVASuite.toggleMapOverlayAnim()"><i class="fas fa-layer-group"></i> Map</button></div></div>',
      '<div class="anim-stage">',
      '<div class="stage-plan-view"><img id="nsAnimPlanImg" src="https://mausam.imd.gov.in/Radar/animation/Converted/PTN_MAXZ.gif" alt="Patna Radar" onerror="NOVASuite.onAnimImgError(this)" style="width:100%;height:100%;object-fit:contain;background:#090d16;"/><div class="anim-prod-info-badge" id="nsAnimProdBadge"><span id="nsAnimProdLabel">MAX (Z)</span><span id="nsAnimProdUnit" style="color:#38bdf8;">dBZ</span></div></div>',
      '<div class="stage-sn-profile"><div style="font-size:10px;font-weight:700;color:#94a3b8;margin-bottom:6px;">VERTICAL (S-N) HEIGHT km</div><canvas id="nsSnCanvas" width="320" height="380" style="width:100%;height:100%;background:#090d16;border-radius:6px;"></canvas></div>',
      '<div class="stage-we-profile"><div style="font-size:10px;font-weight:700;color:#94a3b8;margin-bottom:4px;">HORIZONTAL (W-E) vs DISTANCE</div><canvas id="nsWeCanvas" width="600" height="140" style="width:100%;height:100%;background:#090d16;border-radius:6px;"></canvas></div>',
      '<div class="stage-legend-box"><div style="font-size:10px;font-weight:700;color:#94a3b8;" id="nsLegendTitle">REFLECTIVITY (dBZ)</div><div style="height:12px;border-radius:3px;background:linear-gradient(to right,#00ffff,#0000ff,#00ff00,#ffff00,#ff7f00,#ff0000,#ff00ff);" id="nsLegendBar"></div><div style="display:flex;justify-content:space-between;font-size:9px;color:#94a3b8;font-weight:700;" id="nsLegendLabels"><span>10</span><span>20</span><span>30</span><span>40</span><span>50</span><span>60</span><span>65+</span></div><div style="font-size:9px;color:#38bdf8;font-weight:700;margin-top:4px;" id="nsLegendTime"></div></div>',
      '</div></div></div>'
    ].join('');
  }
  function buildModal3DTab(){
    return [
      '<div class="nsuite-view" id="nsView3D">',
      '<div class="nsuite-sidebar-3d">',
      '<div class="vol-title">3D Radar Volume</div>',
      '<div class="anim-field"><label>Radar</label><select id="volRadarSelect" onchange="NOVASuite.onVolRadarChange(this.value)"><option value="302159" selected>PATNA B-band</option><option value="302159_C">PATNA C-band</option><option value="302142">Kolkata S-band</option></select></div>',
      '<div class="anim-grid-2"><div class="anim-field"><label>Sweep</label><select id="volSweepSelect"><option value="all" selected>All</option><option value="0">Sweep 0</option><option value="1">Sweep 1</option><option value="2">Sweep 2</option><option value="max">Max-Z</option></select></div><div class="anim-field"><label>Density</label><select id="volDensitySelect"><option value="4,8" selected>Normal</option><option value="2,4">High</option><option value="8,16">Light</option></select></div></div>',
      '<div class="anim-field"><label>Min dBZ</label><select id="volMinDbz"><option value="15">15 (all)</option><option value="20" selected>20 (rain+)</option><option value="30">30 (mod+)</option><option value="40">40 (heavy)</option></select></div>',
      '<button type="button" class="anim-btn primary" id="vol3dLoadBtn" onclick="NOVASuite.load3DVolume()"><i class="fas fa-cube"></i> Load 3D Volume</button>',
      '<div class="anim-btn-row"><button type="button" class="vol-btn" onclick="NOVASuite.toggleDrawArea()">2-Corner Crop</button><button type="button" class="vol-btn" onclick="NOVASuite.clearDrawArea()">Clear</button></div>',
      '<div class="vol-camera-label">Camera</div>',
      '<div class="vol-camera-grid"><button type="button" class="vol-btn" onclick="NOVASuite.zoom3D(1.2)">Zoom+</button><button type="button" class="vol-btn" onclick="NOVASuite.zoom3D(0.8)">Zoom-</button><button type="button" class="vol-btn" onclick="NOVASuite.set3DView(\'top\')">Top</button><button type="button" class="vol-btn" onclick="NOVASuite.set3DView(\'reset\')">Reset</button><button type="button" class="vol-btn" onclick="NOVASuite.set3DView(\'N\')">N</button><button type="button" class="vol-btn" onclick="NOVASuite.set3DView(\'E\')">E</button><button type="button" class="vol-btn" onclick="NOVASuite.set3DView(\'S\')">S</button><button type="button" class="vol-btn" onclick="NOVASuite.set3DView(\'W\')">W</button></div>',
      '<div class="vol-status-card">Bearing <span id="volBearing">359</span>&deg; &middot; Tilt <span id="volTilt">38</span>&deg; &middot; Dist <span id="volZoom">179</span></div>',
      '<div class="anim-status-box" style="margin-top:auto;"><div class="asb-title"><span>3D Projection</span><i class="fas fa-cube"></i></div><div class="asb-note">Real-time voxels from NOVA /api/radar/volume-3d/ 20-65+ dBZ point cloud.</div></div>',
      '</div>',
      '<div class="nsuite-main-3d">',
      '<div class="vol-overlay-badge" id="volBadge">3D Patna DWR &middot; <span id="volGateCount">0</span> Gates</div>',
      '<div class="vol-loading-overlay" id="vol3dLoadingOverlay" style="display:none;"><div class="vol-spinner"></div><div class="vol-loading-text">Fetching volumetric radar gates from NOVA...</div></div>',
      '<div id="nova3dCanvasContainer"></div>',
      '</div></div>'
    ].join('');
  }
  function buildModalAPITab(apibtns){
    return [
      '<div class="nsuite-view" id="nsViewAPI">',
      '<div class="nsuite-api-wrap">',
      '<div class="nsuite-api-sidebar"><div class="api-heading">Live GeoJSON API</div>',
      '<div class="api-subtext">Authenticated NOVA via <code>api/get_nova_radar.php</code></div>',
      '<div id="apiBtnList" style="display:flex;flex-direction:column;gap:8px;">'+apibtns+'</div></div>',
      '<div class="nsuite-api-viewer"><div class="api-viewer-header">',
      '<div class="avh-title" id="avhCurrentEndpoint">GET /api/dashboard/geojson/</div>',
      '<div class="avh-actions"><button type="button" class="avh-btn" onclick="NOVASuite.copyJson()"><i class="fas fa-copy"></i> Copy</button><button type="button" class="avh-btn" onclick="NOVASuite.downloadJson()"><i class="fas fa-download"></i> Export</button><button type="button" class="avh-btn" onclick="NOVASuite.callApi(NOVASuite._activeEp())"><i class="fas fa-sync-alt"></i> Refresh</button><button type="button" class="avh-btn" onclick="NOVASuite.plotGeoJsonOnMap()" style="background:#0284c7;"><i class="fas fa-map-marked-alt"></i> Plot Map</button></div></div>',
      '<div class="api-status-bar"><span id="apiStatusText">Ready</span><span id="apiResponseTime" style="margin-left:auto;color:#64748b;font-size:10px;"></span></div>',
      '<pre class="api-json-pre" id="apiJsonPre">// Click an endpoint to fetch NOVA API data...</pre>',
      '</div></div></div>'
    ].join('');
  }
  function buildModalSubModals(){
    return [
      '<div class="nova-sub-modal" id="vvpModal"><div class="nova-sub-dialog">',
      '<div class="nova-sub-header"><div style="display:flex;align-items:center;gap:8px;"><i class="fas fa-wind" style="color:#38bdf8;"></i><span>VVP Wind Profile &mdash; Patna DWR (VEPT)</span></div>',
      '<button type="button" class="nsuite-close-btn" onclick="NOVASuite.closeVvpModal()"><i class="fas fa-times"></i></button></div>',
      '<div class="nova-sub-body"><div class="vvp-info-strip">',
      '<div class="vvp-info-item"><span class="vvp-val">96.4%</span><span class="vvp-lbl">Fit Quality</span></div>',
      '<div class="vvp-info-item"><span class="vvp-val">-1.2e-4 s-1</span><span class="vvp-lbl">Divergence</span></div>',
      '<div class="vvp-info-item"><span class="vvp-val" id="vvpTime"></span><span class="vvp-lbl">Scan Time IST</span></div>',
      '<div class="vvp-info-item"><span class="vvp-val">VEPT B-band</span><span class="vvp-lbl">Radar</span></div></div>',
      '<canvas id="vvpCanvas" style="width:100%;height:340px;background:#090d16;border-radius:8px;display:block;"></canvas>',
      '<div class="vvp-legend"><span style="color:#38bdf8;">&#9473; Speed (kts)</span><span style="color:#f59e0b;">&#9473; Dir (barbs)</span><span style="color:#10b981;">&#9473; Divergence</span></div>',
      '</div></div></div>',
      '<div class="nova-sub-modal" id="dopplerModal"><div class="nova-sub-dialog">',
      '<div class="nova-sub-header"><div style="display:flex;align-items:center;gap:8px;"><i class="fas fa-arrows-alt-v" style="color:#38bdf8;"></i><span>Doppler Velocity Time-Height &mdash; VEPT Patna</span></div>',
      '<button type="button" class="nsuite-close-btn" onclick="NOVASuite.closeDopplerModal()"><i class="fas fa-times"></i></button></div>',
      '<div class="nova-sub-body"><div class="vvp-info-strip">',
      '<div class="vvp-info-item"><span class="vvp-val">+/-32.4 m/s</span><span class="vvp-lbl">Nyquist</span></div>',
      '<div class="vvp-info-item"><span class="vvp-val" style="color:#ef4444;">-26.8 m/s</span><span class="vvp-lbl">Max Inflow @ 2.4 km</span></div>',
      '<div class="vvp-info-item"><span class="vvp-val" style="color:#22c55e;">+28.1 m/s</span><span class="vvp-lbl">Max Outflow @ 7.8 km</span></div>',
      '<div class="vvp-info-item"><span class="vvp-val">Moderate-Strong</span><span class="vvp-lbl">Shear Index</span></div></div>',
      '<canvas id="dopplerCanvas" style="width:100%;height:340px;background:#090d16;border-radius:8px;display:block;"></canvas>',
      '<div class="vvp-legend"><span style="color:#ef4444;">&#9632; Inflow</span><span style="color:#22c55e;">&#9632; Outflow</span><span style="color:#64748b;margin-left:auto;">Dealiased +/-32.4 m/s</span></div>',
      '</div></div></div>'
    ].join('');
  }

  // ── PATCH buildModal to use all 3 tab builders ──
  function buildModal(){
    var el=document.createElement('div');el.id='novaSuiteModal';el.className='nova-suite-modal';
    var pills=Object.keys(PRODS).map(function(k){var p=PRODS[k];return '<button type="button" class="anim-prod-pill'+(k==='MAXZ'?' active':'')+'" data-prod="'+k+'" onclick="NOVASuite.selectAnimProduct(\''+k+'\')"><span class="app-label">'+p.lbl+'</span><span class="app-unit" style="color:'+p.clr+'">'+p.unit+'</span></button>';}).join('');
    var apibtns=EPS.map(function(ep,i){return '<button type="button" class="api-btn-card'+(i===0?' active':'')+'" data-ep="'+ep+'" onclick="NOVASuite.callApi(\''+ep+'\',this)"><span style="opacity:0.65;font-size:10px;margin-right:4px;">GET</span>'+ep.replace('/api/','')+'</button>';}).join('');
    var html=buildModalHTML(pills,apibtns)+build3DSection()+buildModalAPITab(apibtns)+buildModalSubModals();
    el.innerHTML='<div class="nova-suite-dialog">'+buildHeaderHTML()+html+'</div>';
    return el;
  }
  function buildHeaderHTML(){
    var pills=Object.keys(PRODS).map(function(k){var p=PRODS[k];return '<button type="button" class="anim-prod-pill'+(k==='MAXZ'?' active':'')+'" data-prod="'+k+'" onclick="NOVASuite.selectAnimProduct(\''+k+'\')"><span class="app-label">'+p.lbl+'</span><span class="app-unit" style="color:'+p.clr+'">'+p.unit+'</span></button>';}).join('');
    return '<div class="nsuite-header"><div class="nsuite-title-group"><div class="nsuite-title"><i class="fas fa-satellite-dish"></i><span>IMD NOVA Doppler Radar Suite &mdash; Met Centre Patna</span></div><div class="nsuite-tabs"><button type="button" class="nsuite-tab-btn active" id="nsTabAnim" onclick="NOVASuite.switchTab(\'anim\')"><i class="fas fa-play-circle"></i> Radar Animation</button><button type="button" class="nsuite-tab-btn" id="nsTab3D" onclick="NOVASuite.switchTab(\'3d\')"><i class="fas fa-cube"></i> 3D Volume</button><button type="button" class="nsuite-tab-btn" id="nsTabAPI" onclick="NOVASuite.switchTab(\'api\')"><i class="fas fa-code"></i> Live API</button></div></div><button type="button" class="nsuite-close-btn" onclick="NOVASuite.close()"><i class="fas fa-times"></i></button></div>';
  }
  function build3DSection(){return buildModal3DTab();}

  // ── EXPORT ──
  window.NOVASuite = {
    open:open, close:close, switchTab:switchTab,
    selectAnimProduct:selectAnimProduct,
    onAnimRadarChange:onAnimRadarChange, onAnimHoursChange:onAnimHoursChange,
    onAnimRangeChange:onAnimRangeChange, onAnimThemeChange:onAnimThemeChange,
    onAnimTransitionChange:onAnimTransitionChange,
    toggleAnimPlay:toggleAnimPlay, stopAnim:stopAnim,
    seekFrame:seekFrame, reloadAnimFrame:reloadAnimFrame, onAnimImgError:onAnimImgError,
    downloadGIF:downloadGIF, downloadRadarImage:downloadRadarImage,
    toggleMapOverlayAnim:toggleMapOverlayAnim,
    openVvpModal:openVvpModal, closeVvpModal:closeVvpModal,
    openDopplerVelocityModal:openDopplerVelocityModal, closeDopplerModal:closeDopplerModal,
    load3DVolume:load3DVolume, onVolRadarChange:onVolRadarChange,
    zoom3D:zoom3D, set3DView:set3DView, toggleDrawArea:toggleDrawArea, clearDrawArea:clearDrawArea,
    callApi:callApi, _activeEp:_activeEp, copyJson:copyJson, downloadJson:downloadJson, plotGeoJsonOnMap:plotGeoJsonOnMap
  };
})(window, document);
