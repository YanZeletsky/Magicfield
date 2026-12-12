// 🌿 scene3d.js — трёхмерный мир Soundfield
// Three.js сцена: куб из частиц, вихрь, калейдоскоп, мандала
// Здесь частицы обретают глубину и объём
let zoomMode3D=false;

function makeShellSphere(){
    // Каркас сферы линиями — тот же стиль/материал, что у каркаса куба
    const eg=new THREE.EdgesGeometry(new THREE.SphereGeometry(cubeSize3D/2,16,12));
    return new THREE.LineSegments(eg,new THREE.LineBasicMaterial({color:0x446688,transparent:true,opacity:0.3}));
}
function setShape3D(shape){
    shape3D=shape;
    if(boundaryCube)boundaryCube.visible=(shape!=='sphere');
    if(boundarySphere)boundarySphere.visible=(shape==='sphere');
    rebuild3DParticles();
    if(typeof gpu3dInvalidate==='function')gpu3dInvalidate();
}
function rebuild3DParticles(){if(!threeReady)return;
    let gap=particleGap3D;
    if(shape3D==='sphere')gap=particleGap3D*0.8; // компенсация плотности (объём шара ~52% куба)
    const pps=Math.floor(cubeSize3D/gap);
    const half=cubeSize3D/2,off=-half+gap/2,R=half,R2=R*R,sphere=(shape3D==='sphere');
    let cnt=0;
    for(let ix=0;ix<pps;ix++)for(let iy=0;iy<pps;iy++)for(let iz=0;iz<pps;iz++){
        if(!sphere){cnt++;continue;}
        const x=off+ix*gap,y=off+iy*gap,z=off+iz*gap;if(x*x+y*y+z*z<=R2)cnt++;
    }
    total3D=cnt;
    homePositions3D=new Float32Array(total3D*3);positions3D=new Float32Array(total3D*3);velocities3D=new Float32Array(total3D*3);colors3D=new Float32Array(total3D*3);
    let idx=0;
    for(let ix=0;ix<pps;ix++)for(let iy=0;iy<pps;iy++)for(let iz=0;iz<pps;iz++){
        const x=off+ix*gap,y=off+iy*gap,z=off+iz*gap;
        if(sphere&&x*x+y*y+z*z>R2)continue;
        const i3=idx*3;homePositions3D[i3]=x;homePositions3D[i3+1]=y;homePositions3D[i3+2]=z;positions3D[i3]=x;positions3D[i3+1]=y;positions3D[i3+2]=z;idx++;
    }
    update3DColors();geometry3D.setAttribute('position',new THREE.BufferAttribute(positions3D,3));geometry3D.setAttribute('color',new THREE.BufferAttribute(colors3D,3));}
function applyMandalaConstraint3D(){
    if(mandalaSubMode3D===2)return;// голограмма — без ограничений
    if(mandalaSubMode3D===0&&mandalaMap&&flowerData){// Калейдоскоп — сферическое ограничение + зеркало
        const petalAmp=mandalaPetals3D*0.4;
        // 1. мастера: проецируем на сферу с лепестками
        for(let i=0;i<total3D;i++){if(mandalaMap[i]!==i)continue;
            const i3=i*3,R0=flowerData[i3];
            const px=positions3D[i3],py=positions3D[i3+1],pz=positions3D[i3+2];
            const curR=Math.sqrt(px*px+py*py+pz*pz)||0.01;
            const phi=Math.atan2(pz,px);
            const theta=Math.acos(Math.max(-1,Math.min(1,py/curR)));
            const modR=R0*(1+petalAmp*Math.cos(mandalaRays3D*phi));
            const sinT=Math.sin(theta);
            positions3D[i3]=Math.cos(phi)*sinT*modR;
            positions3D[i3+1]=Math.cos(theta)*modR;
            positions3D[i3+2]=Math.sin(phi)*sinT*modR;
            const nx=positions3D[i3]/modR,ny=positions3D[i3+1]/modR,nz=positions3D[i3+2]/modR;
            const vn=velocities3D[i3]*nx+velocities3D[i3+1]*ny+velocities3D[i3+2]*nz;
            velocities3D[i3]-=vn*nx;velocities3D[i3+1]-=vn*ny;velocities3D[i3+2]-=vn*nz;
        }
        // 2. копии: угловое смещение мастера на сфере
        for(let i=0;i<total3D;i++){const mi=mandalaMap[i];if(mi===i)continue;
            const mi3=mi*3,i3=i*3;
            const mr=Math.sqrt(homePositions3D[mi3]**2+homePositions3D[mi3+2]**2);
            const mdy=positions3D[mi3+1]-homePositions3D[mi3+1];
            if(mr>0.01){
                const cosM=homePositions3D[mi3]/mr,sinM=homePositions3D[mi3+2]/mr;
                const mdx=positions3D[mi3]-homePositions3D[mi3],mdz=positions3D[mi3+2]-homePositions3D[mi3+2];
                const dr=mdx*cosM+mdz*sinM;
                let dt=-mdx*sinM+mdz*cosM;
                if(mandalaMirror[i])dt=-dt;
                const myR=Math.sqrt(homePositions3D[i3]**2+homePositions3D[i3+2]**2);
                if(myR>0.01){
                    const cosI=homePositions3D[i3]/myR,sinI=homePositions3D[i3+2]/myR;
                    positions3D[i3]=homePositions3D[i3]+dr*cosI-dt*sinI;
                    positions3D[i3+2]=homePositions3D[i3+2]+dr*sinI+dt*cosI;
                }
            }
            positions3D[i3+1]=homePositions3D[i3+1]+mdy;
            velocities3D[i3]=0;velocities3D[i3+1]=0;velocities3D[i3+2]=0;
        }
    }else if(mandalaSubMode3D===1){// Сфера — скольжение по оболочке
        for(let i=0;i<total3D;i++){const i3=i*3;
            const hR=Math.sqrt(homePositions3D[i3]**2+homePositions3D[i3+1]**2+homePositions3D[i3+2]**2);if(hR<0.01)continue;
            const curR=Math.sqrt(positions3D[i3]**2+positions3D[i3+1]**2+positions3D[i3+2]**2)||0.01;
            const sc=hR/curR;positions3D[i3]*=sc;positions3D[i3+1]*=sc;positions3D[i3+2]*=sc;
            const nx=positions3D[i3]/hR,ny=positions3D[i3+1]/hR,nz=positions3D[i3+2]/hR;
            const vn=velocities3D[i3]*nx+velocities3D[i3+1]*ny+velocities3D[i3+2]*nz;
            velocities3D[i3]-=vn*nx;velocities3D[i3+1]-=vn*ny;velocities3D[i3+2]-=vn*nz;}
    }
}
function buildSacredEdges3D(fig){
    const R=cubeSize3D*0.45,phi=1.6180339887;
    function edgesFromVerts(V){var e=[],mn=1e9;
        for(var i=0;i<V.length;i++)for(var j=i+1;j<V.length;j++){var dx=V[i][0]-V[j][0],dy=V[i][1]-V[j][1],dz=V[i][2]-V[j][2];var d=Math.sqrt(dx*dx+dy*dy+dz*dz);if(d<mn)mn=d;}
        for(var i2=0;i2<V.length;i2++)for(var j2=i2+1;j2<V.length;j2++){var dx2=V[i2][0]-V[j2][0],dy2=V[i2][1]-V[j2][1],dz2=V[i2][2]-V[j2][2];var d2=Math.sqrt(dx2*dx2+dy2*dy2+dz2*dz2);if(d2<=mn*1.08)e.push([V[i2],V[j2]]);}
        return e;}
    function seg(a,b){return {x1:a[0]*R,y1:a[1]*R,z1:a[2]*R,x2:b[0]*R,y2:b[1]*R,z2:b[2]*R};}
    var E,out=[];
    if(fig===1){var t1=[[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]],t2=[[-1,-1,-1],[-1,1,1],[1,-1,1],[1,1,-1]];E=edgesFromVerts(t1).concat(edgesFromVerts(t2));}
    else if(fig===2){var Vi=[[0,1,phi],[0,1,-phi],[0,-1,phi],[0,-1,-phi],[1,phi,0],[1,-phi,0],[-1,phi,0],[-1,-phi,0],[phi,0,1],[phi,0,-1],[-phi,0,1],[-phi,0,-1]];E=edgesFromVerts(Vi);}
    else if(fig===3){var ip=1/phi,Vd=[[1,1,1],[1,1,-1],[1,-1,1],[1,-1,-1],[-1,1,1],[-1,1,-1],[-1,-1,1],[-1,-1,-1],[0,ip,phi],[0,ip,-phi],[0,-ip,phi],[0,-ip,-phi],[ip,phi,0],[ip,-phi,0],[-ip,phi,0],[-ip,-phi,0],[phi,0,ip],[phi,0,-ip],[-phi,0,ip],[-phi,0,-ip]];E=edgesFromVerts(Vd);}
    else{var cube=[[1,1,1],[1,1,-1],[1,-1,1],[1,-1,-1],[-1,1,1],[-1,1,-1],[-1,-1,1],[-1,-1,-1]],octa=[[1.5,0,0],[-1.5,0,0],[0,1.5,0],[0,-1.5,0],[0,0,1.5],[0,0,-1.5]];E=edgesFromVerts(cube);for(var i=0;i<cube.length;i++)for(var j=0;j<octa.length;j++)E.push([cube[i],octa[j]]);}
    for(var k=0;k<E.length;k++)out.push(seg(E[k][0],E[k][1]));
    return out;
}
function rebuildSacred3D(fig){
    if(!homePositions3D||!threeReady)return;
    var segs=buildSacredEdges3D(fig);if(!segs.length){rebuild3DParticles();return;}
    var lens=[],cum=[0],tot=0;
    for(var j=0;j<segs.length;j++){var s=segs[j];var L=Math.sqrt((s.x2-s.x1)*(s.x2-s.x1)+(s.y2-s.y1)*(s.y2-s.y1)+(s.z2-s.z1)*(s.z2-s.z1));lens.push(L);tot+=L;cum.push(tot);}
    var sw=cubeSize3D*0.012;
    for(var i=0;i<total3D;i++){
        var d=(i/total3D)*tot,si=0;
        for(var jj=0;jj<segs.length;jj++){if(cum[jj+1]>=d){si=jj;break;}}
        var t=(d-cum[si])/(lens[si]+1e-4),sg=segs[si];
        var x=sg.x1+(sg.x2-sg.x1)*t,y=sg.y1+(sg.y2-sg.y1)*t,z=sg.z1+(sg.z2-sg.z1)*t;
        var i3=i*3;
        homePositions3D[i3]=x+Math.sin(i*0.37)*sw;homePositions3D[i3+1]=y+Math.sin(i*1.7)*sw;homePositions3D[i3+2]=z+Math.cos(i*1.3)*sw;
        positions3D[i3]=homePositions3D[i3];positions3D[i3+1]=homePositions3D[i3+1];positions3D[i3+2]=homePositions3D[i3+2];
    }
    update3DColors();
    geometry3D.setAttribute('position',new THREE.BufferAttribute(positions3D,3));
    geometry3D.setAttribute('color',new THREE.BufferAttribute(colors3D,3));
}
function rebuildMandalaHome(sub){
    if(!homePositions3D||!threeReady)return;
    if(sacredFig3D>0){rebuildSacred3D(sacredFig3D);return;}
    if(sub===2)return;// голограмма = куб
    const h=cubeSize3D/2,rays=mandalaRays3D,rings=mandalaRings3D;
    let idx=0;
    if(sub===0){// Калейдоскоп — сферические оболочки Fibonacci + лепестки + зеркало
        const sa=Math.PI*2/rays,maxR=h*0.85;
        const petalAmp=mandalaPetals3D*0.4;
        const goldenA=Math.PI*(3-Math.sqrt(5));
        const ptsPerMaster=Math.floor(total3D/rays);
        const ptsPerShell=Math.max(4,Math.floor(ptsPerMaster/rings));
        flowerData=new Float32Array(total3D*3);
        mandalaMap=new Int32Array(total3D);mandalaMirror=new Uint8Array(total3D);
        const masterPts=[];
        for(let si=1;si<=rings;si++){
            const R0=si*maxR/rings;
            const totalSph=ptsPerShell*rays;
            let placed=0;
            for(let fi=0;fi<totalSph&&placed<ptsPerShell;fi++){
                const y2=1-2*fi/(totalSph-1);
                const radY=Math.sqrt(Math.max(0,1-y2*y2));
                const phi=((fi*goldenA)%(Math.PI*2)+Math.PI*2)%(Math.PI*2);
                if(phi>sa&&phi<Math.PI*2-0.01)continue;
                const modR=R0*(1+petalAmp*Math.cos(rays*phi));
                masterPts.push({x:Math.cos(phi)*radY*modR,y:y2*modR,z:Math.sin(phi)*radY*modR,R0});
                placed++;
            }
        }
        for(let mi=0;mi<masterPts.length&&idx<total3D;mi++){
            const mp=masterPts[mi];
            const flatR=Math.sqrt(mp.x*mp.x+mp.z*mp.z);
            const baseA=Math.atan2(mp.z,mp.x);
            const masterIdx=idx;
            for(let k=0;k<rays&&idx<total3D;k++){
                const mirror=k%2===1;
                const relA=((baseA%sa)+sa)%sa;
                const a=k*sa+(mirror?sa-relA:relA);
                const i3=idx*3;
                homePositions3D[i3]=Math.cos(a)*flatR;homePositions3D[i3+1]=mp.y;homePositions3D[i3+2]=Math.sin(a)*flatR;
                flowerData[i3]=mp.R0;
                mandalaMap[idx]=masterIdx;mandalaMirror[idx]=mirror?1:0;
                idx++;
            }
        }
    }else if(sub===1){// Сфера — вложенные сферы с меридианами
        const shells=Math.max(2,rings);
        const ptsPerShell=Math.floor(total3D/shells);
        for(let s=1;s<=shells;s++){
            const R=s*h*0.85/shells;
            const latLines=Math.max(4,Math.round(Math.sqrt(ptsPerShell*0.5)));
            let placed=0;const n=s===shells?total3D-idx:ptsPerShell;
            for(let lat=0;lat<latLines&&placed<n&&idx<total3D;lat++){
                const theta=Math.PI*(lat+0.5)/latLines;
                const ringR=Math.sin(theta)*R,y=Math.cos(theta)*R;
                const lonPts=Math.max(rays,Math.round(ringR/R*latLines*1.5));
                for(let p=0;p<lonPts&&placed<n&&idx<total3D;p++){
                    const phi=p*Math.PI*2/lonPts;
                    const i3=idx*3;homePositions3D[i3]=Math.cos(phi)*ringR;homePositions3D[i3+1]=y;homePositions3D[i3+2]=Math.sin(phi)*ringR;idx++;placed++;
                }
            }
        }
    }
    while(idx<total3D){const i3=idx*3;homePositions3D[i3]=0;homePositions3D[i3+1]=0;homePositions3D[i3+2]=0;idx++;}
    for(let i=0;i<total3D*3;i++){positions3D[i]=homePositions3D[i];velocities3D[i]=0;}
    update3DColors();if(geometry3D){geometry3D.attributes.position.needsUpdate=true;geometry3D.attributes.color.needsUpdate=true;}
}

// ====== TEST MODE — Three.js 3D Cube (lazy loaded) ======
let threeReady=false,threeLoading=false,scene3D,camera3D,renderer3D,controls3D;
let points3DMesh,geometry3D,positions3D,homePositions3D,velocities3D,colors3D;
let stars3D,total3D=0,cubeSize3D=6;
let shape3D='cube',boundaryCube=null,boundarySphere=null;
let vortexForce3D=0.15,vortexSpin3D=0.3,homeDamping3D=0.04,velDamping3D=0.92,maxSpeed3D=0.8,particleSize3D=0.04,brightness3D=1.5,particleGap3D=0.15;
let testMode3D='vortex',mandalaSubMode3D=0,flowerData=null,flowerBaseR=0,mandalaMap=null,mandalaMirror=null,mandalaRays3D=8,mandalaRings3D=4,mandalaRot3D=0.3,mandalaPetals3D=0.5,mandalaSym3D=0,sacredFig3D=0;
let raycaster3D,mouse3D,interactionPlane3D,intersect3D;

function isMobileScene3D(){return !!(window.matchMedia&&window.matchMedia('(max-width:1024px)').matches);}
let mobile3DRecovering=false;
function recoverMobile3D(error){
    if(mobile3DRecovering||currentScene!=='3d')return;
    if(error)console.warn('Soundfield mobile 3D unavailable:',error);
    mobile3DRecovering=true;
    setTimeout(function(){
        mobile3DRecovering=false;
        if(currentScene!=='3d')return;
        const b=document.querySelector('.scene-btn[data-scene="2d"]');if(b)b.click();
        showLockToast('3D недоступен — возвращаемся в 2D');
    },0);
}
function loadThreeJS(callback){
    if(threeLoading)return;
    if(typeof THREE!=='undefined'&&typeof THREE.OrbitControls==='function'){callback();return;}
    threeLoading=true;
    const el=document.getElementById('threeLoading');if(el)el.style.display='block';
    function onFail(){
        threeLoading=false;if(el)el.style.display='none';
        if(isMobileScene3D()){recoverMobile3D('3D libraries failed to load');return;}
        showLockToast('3D недоступен — проверьте интернет');
        const btn2d=document.querySelector('.scene-btn[data-scene="2d"]');if(btn2d)btn2d.click();
        document.querySelectorAll('.scene-btn[data-scene="3d"]').forEach(function(b){b.classList.add('locked');});
    }
    const s1=document.createElement('script');
    s1.src='https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
    s1.onload=function(){
        const s2=document.createElement('script');
        s2.src='https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js';
        s2.onload=function(){
            var s3=document.createElement('script');
            s3.src='https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/misc/GPUComputationRenderer.js';
            s3.onload=function(){threeLoading=false;if(el)el.style.display='none';callback();};
            s3.onerror=function(){threeLoading=false;if(el)el.style.display='none';callback();}; // GCR не критичен — 3D работает и без GPU
            document.head.appendChild(s3);
        };
        s2.onerror=onFail;
        document.head.appendChild(s2);
    };
    s1.onerror=onFail;
    document.head.appendChild(s1);
}
function createGlowTex(){
    const s=64,c=document.createElement('canvas');c.width=s;c.height=s;
    const x=c.getContext('2d'),g=x.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2);
    g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(0.1,'rgba(255,255,255,0.9)');
    g.addColorStop(0.3,'rgba(255,255,255,0.6)');g.addColorStop(0.6,'rgba(255,255,255,0.15)');
    g.addColorStop(1,'rgba(255,255,255,0)');
    x.fillStyle=g;x.fillRect(0,0,s,s);
    const t=new THREE.CanvasTexture(c);t.needsUpdate=true;return t;
}
function init3DScene(){
    if(threeReady)return;
    raycaster3D=new THREE.Raycaster();mouse3D=new THREE.Vector2();
    interactionPlane3D=new THREE.Plane(new THREE.Vector3(0,0,1),0);intersect3D=new THREE.Vector3();
    const cv=document.getElementById('threeCanvas');
    scene3D=new THREE.Scene();
    camera3D=new THREE.PerspectiveCamera(60,W/H,0.1,50);
    camera3D.position.set(7,5,10);camera3D.lookAt(0,0,0);
    const mobileRenderer=isMobileScene3D();
    renderer3D=new THREE.WebGLRenderer({canvas:cv,antialias:!mobileRenderer,alpha:!mobileRenderer});
    renderer3D.setPixelRatio(Math.min(window.devicePixelRatio||1,mobileRenderer?1:2));renderer3D.setSize(W,H);
    if(!cv.__mobileLossHandler){cv.__mobileLossHandler=true;cv.addEventListener('webglcontextlost',function(e){if(isMobileScene3D()){e.preventDefault();recoverMobile3D('WebGL context lost');}});}
    renderer3D.setClearColor(0x000000,1);
    // 🌿 LEFT mouse → частицы (ПЕРЕД OrbitControls — порядок регистрации решает всё)
    cv.addEventListener('pointerdown',function(e){
        if(e.pointerType!=='touch'&&e.button===0){mouseDown=true;mousePos=sceneInputPoint(e.clientX,e.clientY);e.stopImmediatePropagation();}
    });
    cv.addEventListener('pointerup',function(e){
        if(e.pointerType!=='touch'&&e.button===0){mouseDown=false;e.stopImmediatePropagation();}
    });
    // 🌿 TOUCH: один палец → частицы, два → камера (OrbitControls)
    let _touch3dCount=0;
    cv.addEventListener('touchstart',function(e){
        _touch3dCount=e.touches.length;
        if(_touch3dCount===1){mouseDown=true;mousePos=sceneInputPoint(e.touches[0].clientX,e.touches[0].clientY);e.stopImmediatePropagation();}
    },{passive:false});
    cv.addEventListener('touchmove',function(e){
        if(_touch3dCount===1&&e.touches.length===1){mousePos=sceneInputPoint(e.touches[0].clientX,e.touches[0].clientY);e.preventDefault();}
    },{passive:false});
    cv.addEventListener('touchend',function(e){
        if(e.touches.length===0){mouseDown=false;_touch3dCount=0;}
        else{_touch3dCount=e.touches.length;}
    });
    controls3D=new THREE.OrbitControls(camera3D,cv);
    controls3D.enableDamping=true;controls3D.dampingFactor=0.08;
    controls3D.autoRotate=true;controls3D.autoRotateSpeed=0.3;
    controls3D.minDistance=2;controls3D.maxDistance=20;controls3D.target.set(0,0,0);
    controls3D.mouseButtons={LEFT:null,MIDDLE:THREE.MOUSE.PAN,RIGHT:THREE.MOUSE.ROTATE};
    controls3D.touches={ONE:null,TWO:THREE.TOUCH.DOLLY_ROTATE};
    if(window.matchMedia&&window.matchMedia('(max-width:768px)').matches){camera3D.position.setLength(controls3D.maxDistance);var _z=document.getElementById('t3dZoom');if(_z){_z.value=controls3D.maxDistance;var _zv=document.getElementById('t3dZoomV');if(_zv)_zv.textContent=String(controls3D.maxDistance);}}
    const pps=Math.floor(cubeSize3D/particleGap3D);total3D=pps*pps*pps;
    homePositions3D=new Float32Array(total3D*3);positions3D=new Float32Array(total3D*3);
    velocities3D=new Float32Array(total3D*3);colors3D=new Float32Array(total3D*3);
    const half=cubeSize3D/2,off=-half+particleGap3D/2;
    let idx=0;
    for(let ix=0;ix<pps;ix++)for(let iy=0;iy<pps;iy++)for(let iz=0;iz<pps;iz++){
        const x=off+ix*particleGap3D,y=off+iy*particleGap3D,z=off+iz*particleGap3D;
        const i3=idx*3;homePositions3D[i3]=x;homePositions3D[i3+1]=y;homePositions3D[i3+2]=z;
        positions3D[i3]=x;positions3D[i3+1]=y;positions3D[i3+2]=z;idx++;
    }
    update3DColors();
    geometry3D=new THREE.BufferGeometry();
    geometry3D.setAttribute('position',new THREE.BufferAttribute(positions3D,3));
    geometry3D.setAttribute('color',new THREE.BufferAttribute(colors3D,3));
    const mat=new THREE.PointsMaterial({size:0.04,map:createGlowTex(),vertexColors:true,
        blending:THREE.AdditiveBlending,depthWrite:false,depthTest:true,transparent:true,opacity:1.5});
    points3DMesh=new THREE.Points(geometry3D,mat);scene3D.add(points3DMesh);
    const eg=new THREE.EdgesGeometry(new THREE.BoxGeometry(cubeSize3D,cubeSize3D,cubeSize3D));
    boundaryCube=new THREE.LineSegments(eg,new THREE.LineBasicMaterial({color:0x446688,transparent:true,opacity:0.3}));scene3D.add(boundaryCube);
    boundarySphere=makeShellSphere();scene3D.add(boundarySphere);boundarySphere.visible=(shape3D==='sphere');boundaryCube.visible=(shape3D!=='sphere');
    const sg=new THREE.BufferGeometry(),sp=new Float32Array(500*3);
    for(let i=0;i<1500;i++)sp[i]=(Math.random()-0.5)*30;
    sg.setAttribute('position',new THREE.BufferAttribute(sp,3));
    stars3D=new THREE.Points(sg,new THREE.PointsMaterial({size:0.03,color:0xffffff,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,opacity:0.5}));
    scene3D.add(stars3D);
    // 🌿 pointermove — обновляем позицию мыши для частиц
    cv.addEventListener('pointermove',e=>{
        if(e.pointerType!=='touch'){mousePos=sceneInputPoint(e.clientX,e.clientY);
            if(cursorEl){cursorEl.style.left=e.clientX+'px';cursorEl.style.top=e.clientY+'px';}}
    },true);
    // 🌿 touch — и вращение (OrbitControls через pointer events), и частицы
    cv.addEventListener('touchstart',function(e){
        if(e.touches.length>=2)return;e.preventDefault();e.stopPropagation();
        if(!zoomMode3D){touchPoints=[];for(var i=0;i<e.touches.length;i++)touchPoints.push(sceneInputPoint(e.touches[i].clientX,e.touches[i].clientY));}
    },{passive:false,capture:true});
    cv.addEventListener('touchmove',function(e){
        if(e.touches.length>=2)return;e.preventDefault();e.stopPropagation();
        if(!zoomMode3D){touchPoints=[];for(var i=0;i<e.touches.length;i++)touchPoints.push(sceneInputPoint(e.touches[i].clientX,e.touches[i].clientY));}
    },{passive:false,capture:true});
    cv.addEventListener('touchend',function(e){e.preventDefault();e.stopPropagation();touchPoints=[];},{passive:false,capture:true});
    threeReady=true;
    initRotateButton();
}
// 🌿 лупа — переключает тач между обычным режимом и зумом
function toggleZoom3D(){
    if(!controls3D)return;
    zoomMode3D=!zoomMode3D;
    controls3D.enableRotate=!zoomMode3D;
    if(zoomMode3D)touchPoints=[];
    const btn=document.getElementById('zoomBtn3D');
    if(btn)btn.classList.toggle('active',zoomMode3D);
}
// 🔄 ручное вращение камеры через кнопку (мобилка)
let rotateDrag3D=false,rotLastX3D=0,rotLastY3D=0;
function initRotateButton(){
    const btn=document.getElementById('rotateBtn3D');
    if(!btn)return;
    btn.addEventListener('touchstart',function(e){
        e.preventDefault();e.stopPropagation();
        rotateDrag3D=true;rotLastX3D=e.touches[0].clientX;rotLastY3D=e.touches[0].clientY;
    },{passive:false});
    document.addEventListener('touchmove',function(e){
        if(!rotateDrag3D||!threeReady||!camera3D||!controls3D)return;
        const tx=e.touches[0].clientX,ty=e.touches[0].clientY;
        const dx=tx-rotLastX3D,dy=ty-rotLastY3D;
        rotLastX3D=tx;rotLastY3D=ty;
        // 🌿 сферические координаты — камера вращается вокруг центра
        const offset=camera3D.position.clone().sub(controls3D.target);
        const r=offset.length();
        let theta=Math.atan2(offset.x,offset.z);
        let phi=Math.acos(Math.max(-1,Math.min(1,offset.y/r)));
        theta-=dx*0.008;
        phi=Math.max(0.15,Math.min(Math.PI-0.15,phi+dy*0.008));
        offset.x=r*Math.sin(phi)*Math.sin(theta);
        offset.y=r*Math.cos(phi);
        offset.z=r*Math.sin(phi)*Math.cos(theta);
        camera3D.position.copy(controls3D.target).add(offset);
        camera3D.lookAt(controls3D.target);
    },{passive:true});
    document.addEventListener('touchend',function(){rotateDrag3D=false;});
    document.addEventListener('touchcancel',function(){rotateDrag3D=false;});
}
function update3DColors(){
    if(!colors3D||!homePositions3D)return;
    const half=cubeSize3D/2,maxD=Math.sqrt(3)*half;
    const as=transitionProgress>=1?currentStops:lerpStops(currentStops,targetStops,transitionProgress);
    const ns=normalizeStops(as);
    for(let i=0;i<total3D;i++){
        const i3=i*3,x=homePositions3D[i3],y=homePositions3D[i3+1],z=homePositions3D[i3+2];
        const dist=Math.sqrt(x*x+y*y+z*z);
        const proj=maxD>0?(x*0.577+y*0.577+z*0.577)/maxD:0;
        const dr=maxD>0?dist/maxD:0;
        const t=1/(1+Math.exp(-(2+dr*4)*proj));
        const c=getPaletteColorCPU(t,ns);
        colors3D[i3]=c[0]/255;colors3D[i3+1]=c[1]/255;colors3D[i3+2]=c[2]/255;
    }
    if(geometry3D)geometry3D.attributes.color.needsUpdate=true;
}
function screenToWorld3D(sx,sy){
    if(!raycaster3D)return{x:0,y:0,z:0};
    mouse3D.x=(sx/W)*2-1;mouse3D.y=-(sy/H)*2+1;
    raycaster3D.setFromCamera(mouse3D,camera3D);
    raycaster3D.ray.intersectPlane(interactionPlane3D,intersect3D);
    return intersect3D?{x:intersect3D.x,y:intersect3D.y,z:intersect3D.z}:{x:0,y:0,z:0};
}
function getVortexForce3D(px,py,pz,pts){
    let fx=0,fy=0,fz=0;const f=vortexForce3D,sp=vortexSpin3D*spinDirection;
    for(let p=0;p<pts.length;p++){
        const pt=pts[p],dx=pt.x-px,dy=pt.y-py,dz=pt.z-pz;
        const dist=Math.sqrt(dx*dx+dy*dy+dz*dz);if(dist<0.05)continue;
        const nx=dx/dist,ny=dy/dist,nz=dz/dist,str=pt.strength||1;
        if(dist<0.5){fx+=nx*5*str*f;fy+=ny*5*str*f;fz+=nz*5*str*f;continue;}
        const a=1.5/(dist+0.5)*str*f;
        fx+=nx*a;fy+=ny*a;fz+=nz*a;
        fx+=(-nz)*a*sp;fz+=nx*a*sp;fx+=ny*a*sp*0.3;fy+=(-nx)*a*sp*0.3;
    }
    return{fx,fy,fz};
}
// 🌿 3D-силы — масштабированы по образцу вихря (vortexForce3D ≈ 0.15)
const manualModes3D=['vortex','turbulence','electrostatic','wave','pulsar','swarm'];
const autoModes3D=['fibonacci','lorenz','mycelium','breathing'];

function getTurbulenceForce3D(px,py,pz,pts,t){
    let fx=0,fy=0,fz=0;const mp=modeParams.turbulence,inten=mp.intensity||1,ns=mp.noiseScale||1,f3d=vortexForce3D;
    for(let p=0;p<pts.length;p++){const pt=pts[p],dx=pt.x-px,dy=pt.y-py,dz=pt.z-pz;
        const dist=Math.sqrt(dx*dx+dy*dy+dz*dz);if(dist<0.05)continue;
        const nx=dx/dist,ny=dy/dist,nz=dz/dist,str=pt.strength||1;
        const n1=Math.sin(px*ns+t*2)*Math.cos(py*ns*1.3+t*1.6);
        const n2=Math.sin(py*ns*0.9+t*2.2)*Math.cos(pz*ns+t*1.4);
        const n3=Math.sin(pz*ns*1.1+t*1.8)*Math.cos(px*ns*0.8+t*2.4);
        const a=(1+n1*0.5)*f3d*inten/(dist+0.5)*str;
        fx+=nx*a+(-nz)*n2*a*0.3;fy+=ny*a+nx*n3*a*0.3;fz+=nz*a+ny*n1*a*0.3;}
    return{fx,fy,fz};}

function getElectroForce3D(px,py,pz,pts,t){
    let fx=0,fy=0,fz=0;const mp=modeParams.electrostatic,ch=mp.charge||1,cr=mp.crystal||1,f3d=vortexForce3D;
    for(let p=0;p<pts.length;p++){const pt=pts[p],dx=pt.x-px,dy=pt.y-py,dz=pt.z-pz;
        const dist=Math.sqrt(dx*dx+dy*dy+dz*dz);if(dist<0.1)continue;
        const nx=dx/dist,ny=dy/dist,nz=dz/dist,str=pt.strength||1;
        const sign=(p%2===0)?1:-1,a=sign*f3d*ch*2/(dist*dist+0.5)*str;
        fx+=nx*a;fy+=ny*a;fz+=nz*a;
        const ang=Math.atan2(dz,dx),cr2=Math.sin(ang*4+dist*0.3)*f3d*cr*0.3/(dist+0.5)*str;
        fx+=(-nz)*cr2;fz+=nx*cr2;fy+=Math.sin(ang*3+t)*f3d*cr*0.2/(dist+0.5)*str;}
    return{fx,fy,fz};}

function getWaveForce3D(px,py,pz,pts,t){
    let fx=0,fy=0,fz=0;const mp=modeParams.wave,freq=mp.frequency||1,amp=mp.amplitude||1,f3d=vortexForce3D;
    for(let p=0;p<pts.length;p++){const pt=pts[p],dx=pt.x-px,dy=pt.y-py,dz=pt.z-pz;
        const dist=Math.sqrt(dx*dx+dy*dy+dz*dz);if(dist<0.05)continue;
        const str=pt.strength||1,a=f3d*amp*2*Math.sin(dist*freq*2-t*3)/(dist+0.5)*str;
        fx+=dx/dist*a;fy+=dy/dist*a;fz+=dz/dist*a;}
    return{fx,fy,fz};}

function getPulsarForce3D(px,py,pz,pts,t){
    let fx=0,fy=0,fz=0;const mp=modeParams.pulsar,ps=mp.pulseSpeed||1,tg=mp.tangent||1,f3d=vortexForce3D;
    for(let p=0;p<pts.length;p++){const pt=pts[p],dx=pt.x-px,dy=pt.y-py,dz=pt.z-pz;
        const dist=Math.sqrt(dx*dx+dy*dy+dz*dz);if(dist<0.05)continue;
        const nx=dx/dist,ny=dy/dist,nz=dz/dist,str=pt.strength||1;
        const w=Math.sin(dist*0.8-t*ps*4),a=w*f3d*1.5/(dist+0.4)*str;
        fx+=nx*a;fy+=ny*a;fz+=nz*a;
        const tga=f3d*tg*0.3/(dist+0.5)*str;
        fx+=(-nz)*tga;fz+=nx*tga;fy+=Math.sin(t*ps*2+dist)*ny*tga*0.5;}
    return{fx,fy,fz};}

function getSwarmForce3D(px,py,pz,pts,t){
    let fx=0,fy=0,fz=0;const mp=modeParams.swarm,coh=mp.cohesion||1,sep=mp.separation||1,f3d=vortexForce3D;
    for(let p=0;p<pts.length;p++){const pt=pts[p],dx=pt.x-px,dy=pt.y-py,dz=pt.z-pz;
        const dist=Math.sqrt(dx*dx+dy*dy+dz*dz);if(dist<0.05)continue;
        const nx=dx/dist,ny=dy/dist,nz=dz/dist,str=pt.strength||1;
        const cohF=f3d*coh*1.5/(dist+0.5);
        const sepF=dist<1.5?-f3d*sep*3/(dist*dist+0.3):0;
        const ali=Math.sin(t*2+dist*3)*f3d*0.3;
        const a=(cohF+sepF+ali)*str;
        fx+=nx*a;fy+=ny*a;fz+=nz*a;}
    return{fx,fy,fz};}

function getFibonacciForce3D(px,py,pz,pts,t){
    let fx=0,fy=0,fz=0;const mp=modeParams.fibonacci,tight=mp.spiralTight||1,mf=mp.force||1,f3d=vortexForce3D;
    for(let p=0;p<pts.length;p++){const pt=pts[p],dx=pt.x-px,dy=pt.y-py,dz=pt.z-pz;
        const dist=Math.sqrt(dx*dx+dy*dy+dz*dz);if(dist<0.05)continue;
        const nx=dx/dist,ny=dy/dist,nz=dz/dist,str=pt.strength||1;
        const sa=Math.log(dist+1)*1.618*2.4*tight,a=f3d*mf*1.5/(dist+0.3)*str;
        const ca=Math.cos(sa),sna=Math.sin(sa);
        fx+=(nx*ca-nz*sna)*a;fz+=(nx*sna+nz*ca)*a;fy+=ny*a*0.5+Math.sin(sa+t)*a*0.2;}
    return{fx,fy,fz};}

function getLorenzForce3D(px,py,pz,pts,t){
    let fx=0,fy=0,fz=0;const mp=modeParams.lorenz,spd=mp.speed||1,mf=mp.force||1,f3d=vortexForce3D;
    // Лоренц — бабочка, рождённая для трёх измерений
    const sigma=10,rho=28,beta=8/3,scale=0.3;
    const lx=px*scale,ly=py*scale,lz=pz*scale+25;
    const dxl=sigma*(ly-lx)*spd,dyl=(lx*(rho-lz)-ly)*spd,dzl=(lx*ly-beta*lz)*spd;
    const len=Math.sqrt(dxl*dxl+dyl*dyl+dzl*dzl)+0.01;
    fx+=dxl/len*f3d*mf;fy+=dyl/len*f3d*mf;fz+=dzl/len*f3d*mf;
    for(let p=0;p<pts.length;p++){const pt=pts[p],dx=pt.x-px,dy=pt.y-py,dz=pt.z-pz;
        const dist=Math.sqrt(dx*dx+dy*dy+dz*dz);if(dist<0.05)continue;
        const str=pt.strength||1,a=f3d*mf/(dist+0.3)*str;
        fx+=dx/dist*a;fy+=dy/dist*a;fz+=dz/dist*a;}
    return{fx,fy,fz};}

function getMyceliumForce3D(px,py,pz,pts,t){
    let fx=0,fy=0,fz=0;const mp=modeParams.mycelium,gr=mp.growth||1,br=mp.branching||1,f3d=vortexForce3D;
    for(let p=0;p<pts.length;p++){const pt=pts[p],dx=pt.x-px,dy=pt.y-py,dz=pt.z-pz;
        const dist=Math.sqrt(dx*dx+dy*dy+dz*dz);if(dist<0.05)continue;
        const nx=dx/dist,ny=dy/dist,nz=dz/dist,str=pt.strength||1;
        const pulse=Math.sin(t*2*gr+dist*0.5)*0.5+0.5;
        const a=f3d*gr*1.5/(dist+0.3)*(0.6+pulse*0.4)*str;
        fx+=nx*a;fy+=ny*a;fz+=nz*a;
        const ang=Math.atan2(dz,dx),bf=Math.sin(ang*3*br+t*2)*f3d*br*0.3/(dist+0.3)*str;
        fx+=(-nz)*bf;fz+=nx*bf;fy+=Math.sin(ang*2*br+t*1.5)*f3d*br*0.2/(dist+0.3)*str;}
    return{fx,fy,fz};}

function getBreathingForce3D(px,py,pz,pts,t){
    let fx=0,fy=0,fz=0;const mp=modeParams.breathing,bs=mp.breathSpeed||1,dp=mp.depth||1,f3d=vortexForce3D;
    const br=Math.sin(t*bs*2)*0.5+0.5;
    for(let p=0;p<pts.length;p++){const pt=pts[p],dx=pt.x-px,dy=pt.y-py,dz=pt.z-pz;
        const dist=Math.sqrt(dx*dx+dy*dy+dz*dz);if(dist<0.05)continue;
        const str=pt.strength||1,a=f3d*dp*br*2/(dist+0.3)*str;
        fx+=dx/dist*a;fy+=dy/dist*a;fz+=dz/dist*a;}
    return{fx,fy,fz};}

// 🌌 Галактика — спиральные рукава из звёздной пыли
function getGalaxyForce3D(px,py,pz,pts,t){
    let fx=0,fy=0,fz=0;const mp=modeParams.galaxy,f3d=vortexForce3D;
    const arms=Math.round(mp.arms||3),spin=mp.spin||1,flat=mp.flatness||1;
    const r=Math.sqrt(px*px+pz*pz)+0.001,angle=Math.atan2(pz,px);
    // 🌌 сжатие в диск
    fy-=py*f3d*flat*0.4;
    // 🌌 чёрная дыра: притяжение издалека + барьер вблизи → вечная спираль
    const pull=-f3d*0.25/(r+0.2);
    const barrier=f3d*0.008/(r*r*r+0.001);
    const radial=pull+barrier;
    fx+=(px/r)*radial;fz+=(pz/r)*radial;
    // 🌌 орбитальное вращение — закрутка вокруг центра
    const orb=f3d*spin*0.15/(r*0.4+0.3);
    fx+=(-pz/r)*orb;fz+=(px/r)*orb;
    // 🌌 спиральные рукава
    const spiralA=angle-Math.log(r+0.3)*1.8+t*spin*0.3;
    const armS=Math.cos(spiralA*arms)*0.5+0.5;
    const radF=f3d*armS*0.03/(r+0.4);
    fx+=(px/r)*radF;fz+=(pz/r)*radF;
    // тач — возмущение рукавов
    for(var p=0;p<pts.length;p++){var pt=pts[p],dx=pt.x-px,dy=pt.y-py,dz=pt.z-pz;
        var dist=Math.sqrt(dx*dx+dy*dy+dz*dz);if(dist<0.05)continue;
        var str=pt.strength||1,a=f3d*str*0.12/(dist+0.5);
        fx+=dx/dist*a;fy+=dy/dist*a;fz+=dz/dist*a;}
    return{fx,fy,fz};}

// 🌌 Чёрная дыра — аккреционный диск, джеты, горизонт событий
function getBlackholeForce3D(px,py,pz,pts,t){
    let fx=0,fy=0,fz=0;const mp=modeParams.blackhole,f3d=vortexForce3D;
    const flat=mp.diskFlat||1.5,jet=mp.jet||1,spin=mp.spin||1.2;
    const r=Math.sqrt(px*px+pz*pz)+0.001;
    const dist3d=Math.sqrt(px*px+py*py+pz*pz)+0.001;
    // 🌌 притяжение к центру — гравитация чёрной дыры
    const pull=-f3d*0.3/(dist3d*0.3+0.15);
    // 🌌 барьер — горизонт событий, не пускает внутрь
    const barrier=f3d*0.012/(dist3d*dist3d*dist3d+0.002);
    const radial=pull+barrier;
    fx+=(px/dist3d)*radial;fy+=(py/dist3d)*radial;fz+=(pz/dist3d)*radial;
    // 🌌 сжатие в диск — плоскость XZ
    fy-=py*f3d*flat*0.5;
    // 🌌 орбитальное вращение в плоскости XZ
    if(r>0.05){
        const orb=f3d*spin*0.2/(r*0.4+0.3);
        fx+=(-pz/r)*orb;fz+=(px/r)*orb;
    }
    // 🌌 джеты — частицы вблизи оси Y выстреливаются вверх/вниз
    if(r<1.2&&jet>0){
        const axisDist=r; // расстояние от оси Y
        const jetStrength=f3d*jet*0.15*Math.exp(-axisDist*2);
        const dir=py>0?1:-1; // вверх если выше центра, вниз если ниже
        fy+=dir*jetStrength;
        // лёгкое отталкивание от оси — джет расширяется
        if(r>0.05){
            fx+=(px/r)*jetStrength*0.15;
            fz+=(pz/r)*jetStrength*0.15;
        }
    }
    // тач — гравитационное возмущение
    for(var p=0;p<pts.length;p++){var pt=pts[p],dx=pt.x-px,dy=pt.y-py,dz=pt.z-pz;
        var dist=Math.sqrt(dx*dx+dy*dy+dz*dz);if(dist<0.05)continue;
        var str=pt.strength||1,a=f3d*str*0.12/(dist+0.5);
        fx+=dx/dist*a;fy+=dy/dist*a;fz+=dz/dist*a;}
    return{fx,fy,fz};}

// 🧠 Нейросеть — нейроны дрейфуют, связи между ближайшими
function getNeuralForce3D(px,py,pz,pts,t){
    let fx=0,fy=0,fz=0;const mp=modeParams.neural,f3d=vortexForce3D;
    const dist=Math.sqrt(px*px+py*py+pz*pz)+0.001;
    // 🧠 пружина к центру — удержание в кубе
    fx-=px*f3d*0.06;fy-=py*f3d*0.06;fz-=pz*f3d*0.06;
    // 🧠 органический дрейф — нейроны живут
    fx+=Math.sin(t*0.0004+pz*2+py)*f3d*0.04;
    fy+=Math.cos(t*0.0005+px*2+pz)*f3d*0.04;
    fz+=Math.sin(t*0.0003+py*2+px)*f3d*0.04;
    // тач — импульс
    for(var p=0;p<pts.length;p++){var pt=pts[p],dx=pt.x-px,dy=pt.y-py,dz=pt.z-pz;
        var dd=Math.sqrt(dx*dx+dy*dy+dz*dz);if(dd<0.05)continue;
        var str=pt.strength||1;
        var imp=-f3d*str*(mp.impulse||1)*0.25/(dd*0.3+0.15);
        fx+=dx/dd*imp;fy+=dy/dd*imp;fz+=dz/dd*imp;}
    return{fx,fy,fz};}

// 💎 Кристалл — частицы стремятся к узлам решётки
function getCrystalForce3D(px,py,pz,pts,t){
    let fx=0,fy=0,fz=0;const mp=modeParams.crystal,f3d=vortexForce3D;
    const order=mp.order||1,growth=mp.growth||0.8;
    const latticeType=Math.round(mp.lattice||0);
    // 💎 определяем ближайший узел решётки
    const spacing=1.2/growth; // расстояние между узлами
    let snapX,snapY,snapZ;
    if(latticeType===0){ // Куб
        snapX=Math.round(px/spacing)*spacing;
        snapY=Math.round(py/spacing)*spacing;
        snapZ=Math.round(pz/spacing)*spacing;
    }else if(latticeType===1){ // Гекс — гексагональная плотноупакованная
        const row=Math.round(py/(spacing*0.866));
        snapY=row*spacing*0.866;
        const offset=(row%2)*spacing*0.5;
        snapX=Math.round((px-offset)/spacing)*spacing+offset;
        snapZ=Math.round(pz/spacing)*spacing;
    }else{ // Алмаз — две вложенные FCC
        const half=spacing*0.5;
        const ix=Math.round(px/spacing),iy=Math.round(py/spacing),iz=Math.round(pz/spacing);
        snapX=ix*spacing;snapY=iy*spacing;snapZ=iz*spacing;
        // Проверяем ближайший из двух поднешёток
        const altX=snapX+half,altY=snapY+half,altZ=snapZ+half;
        const d1=(px-snapX)*(px-snapX)+(py-snapY)*(py-snapY)+(pz-snapZ)*(pz-snapZ);
        const d2=(px-altX)*(px-altX)+(py-altY)*(py-altY)+(pz-altZ)*(pz-altZ);
        if(d2<d1){snapX=altX;snapY=altY;snapZ=altZ;}
    }
    // 💎 притяжение к узлу решётки — мягкая кристаллизация
    const dx=snapX-px,dy=snapY-py,dz=snapZ-pz;
    const dd=Math.sqrt(dx*dx+dy*dy+dz*dz)+0.001;
    const pullStr=f3d*order*0.06*Math.min(1,dd); // 🌿 плавно, не телепортация
    fx+=dx/dd*pullStr;fy+=dy/dd*pullStr;fz+=dz/dd*pullStr;
    // 💎 удержание в кубе
    const dist=Math.sqrt(px*px+py*py+pz*pz)+0.001;
    if(dist>3.5){const b=f3d*0.1*(dist-3.5);fx-=px/dist*b;fy-=py/dist*b;fz-=pz/dist*b;}
    // тач — разрушение кристалла, отталкивание
    for(var p=0;p<pts.length;p++){var pt=pts[p],tdx=pt.x-px,tdy=pt.y-py,tdz=pt.z-pz;
        var td=Math.sqrt(tdx*tdx+tdy*tdy+tdz*tdz);if(td<0.05)continue;
        var str=pt.strength||1;
        // отталкивание — разбиваем кристалл
        var push=-f3d*str*0.4/(td*0.2+0.2);
        fx+=tdx/td*push;fy+=tdy/td*push;fz+=tdz/td*push;}
    return{fx,fy,fz};}

// ☄️ Звездопад — частицы пронзают пространство по прямым, тач = гравитационная линза
function getMeteorForce3D(px,py,pz,pts,t){
    let fx=0,fy=0,fz=0;const mp=modeParams.meteor,f3d=vortexForce3D;
    const spd=mp.speed||1.5;
    const dist=Math.sqrt(px*px+py*py+pz*pz)+0.001;
    // ☄️ частицы летят «вниз-влево» (постоянная сила — метеорный поток)
    fx-=f3d*spd*0.08;fy-=f3d*spd*0.12;fz-=f3d*spd*0.04;
    // ☄️ респаун — улетевшие за границу возвращаются с другой стороны
    // (обрабатывается ниже через позиции)
    // ☄️ лёгкий хаос — траектории не идеально параллельные
    fx+=Math.sin(t*0.001+py*3)*f3d*0.015;
    fz+=Math.cos(t*0.001+px*3)*f3d*0.015;
    // тач — гравитационная линза, искривление траекторий
    for(var p=0;p<pts.length;p++){var pt=pts[p],dx=pt.x-px,dy=pt.y-py,dz=pt.z-pz;
        var dd=Math.sqrt(dx*dx+dy*dy+dz*dz);if(dd<0.05)continue;
        var str=pt.strength||1;
        var pull=f3d*str*(mp.gravity||0.5)*0.3/(dd*0.2+0.15);
        fx+=dx/dd*pull;fy+=dy/dd*pull;fz+=dz/dd*pull;}
    return{fx,fy,fz};}

// 🌫️ Туманность — плотное облако с яркими ядрами, тач рассеивает
function getNebulaForce3D(px,py,pz,pts,t){
    let fx=0,fy=0,fz=0;const mp=modeParams.nebula,f3d=vortexForce3D;
    const dens=mp.density||1,pulse=mp.pulse||0.8,scatter=mp.scatter||1;
    const dist=Math.sqrt(px*px+py*py+pz*pz)+0.001;
    // 🌫️ притяжение к центру — облако удерживается гравитацией
    const pull=-f3d*dens*0.12/(dist*0.3+0.2);
    fx+=px/dist*pull;fy+=py/dist*pull;fz+=pz/dist*pull;
    // 🌫️ дыхание — пульсация расширения-сжатия
    const breath=Math.sin(t*0.0006*pulse)*f3d*0.04*dens;
    fx+=px/dist*breath;fy+=py/dist*breath;fz+=pz/dist*breath;
    // 🌫️ мягкая турбулентность — облако не статично, оно клубится
    fx+=Math.sin(t*0.0003+pz*1.5+py)*f3d*0.025;
    fy+=Math.cos(t*0.0004+px*1.5+pz)*f3d*0.025;
    fz+=Math.sin(t*0.0005+py*1.5+px)*f3d*0.025;
    // тач — рассеяние (отталкивание), обнажает яркие ядра
    for(var p=0;p<pts.length;p++){var pt=pts[p],dx=pt.x-px,dy=pt.y-py,dz=pt.z-pz;
        var dd=Math.sqrt(dx*dx+dy*dy+dz*dz);if(dd<0.05)continue;
        var str=pt.strength||1;
        var push=-f3d*str*scatter*0.35/(dd*0.2+0.15);
        fx+=dx/dd*push;fy+=dy/dd*push;fz+=dz/dd*push;}
    return{fx,fy,fz};}

// 🌿 диспетчер — направляет поток к нужному инструменту
function getForce3D(px,py,pz,pts,mode,t){
    if(mode==='vortex')return getVortexForce3D(px,py,pz,pts);
    if(mode==='turbulence')return getTurbulenceForce3D(px,py,pz,pts,t);
    if(mode==='electrostatic')return getElectroForce3D(px,py,pz,pts,t);
    if(mode==='wave')return getWaveForce3D(px,py,pz,pts,t);
    if(mode==='pulsar')return getPulsarForce3D(px,py,pz,pts,t);
    if(mode==='swarm')return getSwarmForce3D(px,py,pz,pts,t);
    if(mode==='fibonacci')return getFibonacciForce3D(px,py,pz,pts,t);
    if(mode==='lorenz')return getLorenzForce3D(px,py,pz,pts,t);
    if(mode==='mycelium')return getMyceliumForce3D(px,py,pz,pts,t);
    if(mode==='breathing')return getBreathingForce3D(px,py,pz,pts,t);
    if(mode==='galaxy')return getGalaxyForce3D(px,py,pz,pts,t);
    if(mode==='blackhole')return getBlackholeForce3D(px,py,pz,pts,t);
    if(mode==='neural')return getNeuralForce3D(px,py,pz,pts,t);
    if(mode==='crystal')return getCrystalForce3D(px,py,pz,pts,t);
    if(mode==='meteor')return getMeteorForce3D(px,py,pz,pts,t);
    if(mode==='nebula')return getNebulaForce3D(px,py,pz,pts,t);
    if(mode==='mandala')return getMandalaForce3D(px,py,pz,pts,t);
    return getVortexForce3D(px,py,pz,pts);}

function mirrorSpherical3D(pts,t3d){
    const out=[],rays=mandalaRays3D,bands=Math.max(2,mandalaRings3D),sa=Math.PI*2/rays,sb=Math.PI/bands,rot=t3d*mandalaRot3D;
    for(let p=0;p<pts.length;p++){const pt=pts[p];
        const r=Math.sqrt(pt.x*pt.x+pt.y*pt.y+pt.z*pt.z)||1e-3;
        const theta=Math.acos(Math.max(-1,Math.min(1,pt.y/r)));
        const phi=Math.atan2(pt.z,pt.x)-rot;
        const relP=((phi%sa)+sa)%sa, relT=((theta%sb)+sb)%sb;
        for(let k=0;k<rays;k++){const a=k*sa+rot+(k%2===1?sa-relP:relP);
            for(let m=0;m<bands;m++){const th=m*sb+(m%2===1?sb-relT:relT);const sinT=Math.sin(th);
                out.push({x:r*sinT*Math.cos(a),y:r*Math.cos(th),z:r*sinT*Math.sin(a),strength:(pt.strength||1)/Math.sqrt(rays*bands)});}}}
    return out;
}
function mirrorPolyhedral3D(pts,t3d){
    const out=[],rot=t3d*mandalaRot3D,perms=[[0,1,2],[1,2,0],[2,0,1]];
    for(let p=0;p<pts.length;p++){const pt=pts[p];const ca=Math.cos(rot),sa=Math.sin(rot);
        const c=[pt.x*ca-pt.z*sa,pt.y,pt.x*sa+pt.z*ca],str=(pt.strength||1)/Math.sqrt(24);
        for(let pm=0;pm<3;pm++){const P=perms[pm];
            for(let sgn=0;sgn<8;sgn++){const sx=(sgn&1)?-1:1,sy=(sgn&2)?-1:1,sz=(sgn&4)?-1:1;
                out.push({x:c[P[0]]*sx,y:c[P[1]]*sy,z:c[P[2]]*sz,strength:str});}}}
    return out;
}
function mirrorMultiAxis3D(pts,t3d){
    const out=[],rays=Math.max(3,mandalaRays3D),sa=Math.PI*2/rays,rot=t3d*mandalaRot3D;
    for(let p=0;p<pts.length;p++){const pt=pts[p],str=(pt.strength||1)/Math.sqrt(rays*3);
        for(let k=0;k<rays;k++){const a=k*sa+rot,ca=Math.cos(a),si=Math.sin(a);
            out.push({x:pt.x*ca-pt.z*si,y:pt.y,z:pt.x*si+pt.z*ca,strength:str});
            out.push({x:pt.x,y:pt.y*ca-pt.z*si,z:pt.y*si+pt.z*ca,strength:str});
            out.push({x:pt.x*ca-pt.y*si,y:pt.x*si+pt.y*ca,z:pt.z,strength:str});}}
    return out;
}
function mirrorPoints3D(pts,t3d){
    if(mandalaSym3D===1)return mirrorSpherical3D(pts,t3d);
    if(mandalaSym3D===2)return mirrorPolyhedral3D(pts,t3d);
    if(mandalaSym3D===3)return mirrorMultiAxis3D(pts,t3d);
    const out=[];const rays=mandalaRays3D,sa=Math.PI*2/rays;
    const rot=t3d*mandalaRot3D;
    for(let p=0;p<pts.length;p++){
        const pt=pts[p];
        const r=Math.sqrt(pt.x*pt.x+pt.z*pt.z);
        const baseA=Math.atan2(pt.z,pt.x)-rot;
        const relA=((baseA%sa)+sa)%sa;
        for(let k=0;k<rays;k++){
            const a=k*sa+rot+(k%2===1?sa-relA:relA);
            const mx=Math.cos(a)*r,mz=Math.sin(a)*r;
            const petalMod=mandalaPetals3D>0?0.5+0.5*Math.cos(a*3+t3d*0.5):1;
            const str=(pt.strength||1)*petalMod/Math.sqrt(rays);
            out.push({x:mx,y:pt.y,z:mz,strength:str});
            if(mandalaSubMode3D===1){out.push({x:mx,y:-pt.y,z:mz,strength:str});}
        }
    }
    return out;
}
function getMandalaForce3D(px,py,pz,pts,t3d){
    const mirrored=mirrorPoints3D(pts,t3d);
    const f=getVortexForce3D(px,py,pz,mirrored);
    if(mandalaSubMode3D===2){f.fy*=0.15;}
    // кольцевая модуляция
    if(mandalaRings3D>1){
        const r=Math.sqrt(px*px+pz*pz);
        const ringMod=0.6+0.4*Math.cos(r*mandalaRings3D*1.2);
        f.fx*=ringMod;f.fy*=ringMod;f.fz*=ringMod;
    }
    return f;
}
function updateKaleidoPhysics3D(dt){
    const dt60=Math.min(3,dt*60*spinSpeed);
    const t=time*0.001;
    const nRays=mandalaRays3D,petalAmp=mandalaPetals3D*0.4;
    const pts=[];
    if(mouseDown){const wp=screenToWorld3D(mousePos.x,mousePos.y);pts.push(wp);}
    for(let ti=0;ti<touchPoints.length;ti++){pts.push(screenToWorld3D(touchPoints[ti].x,touchPoints[ti].y));}
    if((musicPlaying||beatPlaying)&&musicBands.energy>0.01){
        const e=musicBands.energy;pts.push({x:Math.sin(t)*2,y:Math.cos(t*0.7)*2,z:0,strength:e*2});
        if(musicBands.bass>0.3)pts.push({x:0,y:0,z:0,strength:musicBands.bass*3});
    }
    // мастер-частицы: вращение + дыхание + лепестки + отклик на касание
    for(let i=0;i<total3D;i++){
        if(mandalaMap[i]!==i)continue;
        const i3=i*3,R0=flowerData[i3];
        const hx=homePositions3D[i3],hy=homePositions3D[i3+1],hz=homePositions3D[i3+2];
        const hR=Math.sqrt(hx*hx+hy*hy+hz*hz);if(hR<0.01)continue;
        const homePhi=Math.atan2(hz,hx);
        const homeTheta=Math.acos(Math.max(-1,Math.min(1,hy/hR)));
        const shellIdx=Math.round(R0/(cubeSize3D*0.85/mandalaRings3D));
        const shellRot=mandalaRot3D*(1+0.5*(mandalaRings3D-shellIdx)/Math.max(1,mandalaRings3D));
        // угловая скорость от касания
        let angVel=velocities3D[i3+1]||0;
        for(let p=0;p<pts.length;p++){
            const pt=pts[p];const dx=pt.x-positions3D[i3],dy=pt.y-positions3D[i3+1],dz=pt.z-positions3D[i3+2];
            const dist=Math.sqrt(dx*dx+dy*dy+dz*dz);
            if(dist<3){const str=(pt.strength||1)*vortexForce3D/(dist+0.3);
                angVel+=(dx*hz-dz*hx)*str*0.01*dt60;}
        }
        angVel*=velDamping3D;velocities3D[i3+1]=angVel;
        velocities3D[i3]+=(angVel*dt60);
        velocities3D[i3]*=(1-homeDamping3D*dt60);
        const phi=homePhi+t*shellRot*spinDirection+velocities3D[i3];
        const breathR=R0*(1+petalAmp*0.5*Math.sin(t*1.5+shellIdx*1.5));
        const finalR=breathR*(1+petalAmp*Math.cos(nRays*phi));
        const sinT=Math.sin(homeTheta);
        positions3D[i3]=Math.cos(phi)*sinT*finalR;
        positions3D[i3+1]=Math.cos(homeTheta)*finalR;
        positions3D[i3+2]=Math.sin(phi)*sinT*finalR;
    }
    // зеркальные копии
    for(let i=0;i<total3D;i++){const mi=mandalaMap[i];if(mi===i)continue;
        const mi3=mi*3,i3=i*3;
        const mr=Math.sqrt(homePositions3D[mi3]**2+homePositions3D[mi3+2]**2);
        if(mr>0.01){
            const cosM=homePositions3D[mi3]/mr,sinM=homePositions3D[mi3+2]/mr;
            const mdx=positions3D[mi3]-homePositions3D[mi3],mdz=positions3D[mi3+2]-homePositions3D[mi3+2];
            const dr=mdx*cosM+mdz*sinM;let dtg=-mdx*sinM+mdz*cosM;
            if(mandalaMirror[i])dtg=-dtg;
            const myR=Math.sqrt(homePositions3D[i3]**2+homePositions3D[i3+2]**2);
            if(myR>0.01){const cosI=homePositions3D[i3]/myR,sinI=homePositions3D[i3+2]/myR;
                positions3D[i3]=homePositions3D[i3]+dr*cosI-dtg*sinI;
                positions3D[i3+2]=homePositions3D[i3+2]+dr*sinI+dtg*cosI;}
        }
        positions3D[i3+1]=positions3D[mi3+1];
    }
    geometry3D.attributes.position.needsUpdate=true;
}
function updatePhysics3D(dt){
    if(testMode3D==='mandala'&&mandalaSubMode3D===0&&mandalaMap&&!sacredFig3D){updateKaleidoPhysics3D(dt);return;}
    const dt60=Math.min(3,dt*60*spinSpeed);
    const t=time*0.001;
    const pts=[];
    if(mouseDown){const wp=screenToWorld3D(mousePos.x,mousePos.y);pts.push({x:wp.x,y:wp.y,z:wp.z,strength:1});}
    for(let ti=0;ti<touchPoints.length;ti++){const wp=screenToWorld3D(touchPoints[ti].x,touchPoints[ti].y);pts.push({x:wp.x,y:wp.y,z:wp.z,strength:1});}
    if((musicPlaying||beatPlaying)&&musicBands.energy>0.01){
        const e=musicBands.energy;
        pts.push({x:Math.sin(t)*2,y:Math.cos(t*0.7)*2,z:0,strength:e*2});
        if(musicBands.bass>0.3)pts.push({x:0,y:0,z:0,strength:musicBands.bass*3});
    }
    const active=pts.length>0||(testMode3D==='galaxy')||(testMode3D==='blackhole')||(testMode3D==='neural')||(testMode3D==='crystal')||(testMode3D==='meteor')||(testMode3D==='nebula');
    if(gpu3dActive()){ try{ if(gpuStep3D(dt60,pts,active)) return; }catch(e){ console.warn('gpu3d step',e); gpu3dReady=false; } }
    if(typeof gpu3dUse==='function')gpu3dUse(0);
    for(let i=0;i<total3D;i++){
        const i3=i*3,px=positions3D[i3],py=positions3D[i3+1],pz=positions3D[i3+2];
        if(active){
            const f=testMode3D==='mandala'?getMandalaForce3D(px,py,pz,pts,t):getForce3D(px,py,pz,pts,testMode3D,t,velocities3D[i3],velocities3D[i3+1],velocities3D[i3+2]);
            velocities3D[i3]=(velocities3D[i3]+f.fx*dt60)*velDamping3D;
            velocities3D[i3+1]=(velocities3D[i3+1]+f.fy*dt60)*velDamping3D;
            velocities3D[i3+2]=(velocities3D[i3+2]+f.fz*dt60)*velDamping3D;
            const sp=Math.sqrt(velocities3D[i3]**2+velocities3D[i3+1]**2+velocities3D[i3+2]**2);
            if(sp>maxSpeed3D){const sc=maxSpeed3D/sp;velocities3D[i3]*=sc;velocities3D[i3+1]*=sc;velocities3D[i3+2]*=sc;}
            positions3D[i3]+=velocities3D[i3]*dt60;positions3D[i3+1]+=velocities3D[i3+1]*dt60;positions3D[i3+2]+=velocities3D[i3+2]*dt60;
            // ☄️ Звездопад — респаун улетевших частиц
            if(testMode3D==='meteor'){
                const bound=4;
                if(positions3D[i3]<-bound||positions3D[i3+1]<-bound||positions3D[i3+2]<-bound){
                    positions3D[i3]=(Math.random()-0.3)*bound*2;
                    positions3D[i3+1]=bound*(0.5+Math.random()*0.5);
                    positions3D[i3+2]=(Math.random()-0.5)*bound;
                    velocities3D[i3]=0;velocities3D[i3+1]=0;velocities3D[i3+2]=0;
                }
            }
        }else{
            const dx=homePositions3D[i3]-px,dy=homePositions3D[i3+1]-py,dz=homePositions3D[i3+2]-pz;
            const d=Math.sqrt(dx*dx+dy*dy+dz*dz);
            if(d<0.01){positions3D[i3]=homePositions3D[i3];positions3D[i3+1]=homePositions3D[i3+1];positions3D[i3+2]=homePositions3D[i3+2];velocities3D[i3]=0;velocities3D[i3+1]=0;velocities3D[i3+2]=0;}
            else{const lf=homeDamping3D*dt60;positions3D[i3]+=dx*lf;positions3D[i3+1]+=dy*lf;positions3D[i3+2]+=dz*lf;velocities3D[i3]=dx*lf;velocities3D[i3+1]=dy*lf;velocities3D[i3+2]=dz*lf;}
        }
    }
    if(testMode3D==='mandala'&&mandalaSubMode3D===1&&!sacredFig3D)applyMandalaConstraint3D();
    if(testMode3D==='mandala'&&mandalaSubMode3D===2&&!sacredFig3D){for(let i=0;i<total3D;i++){const i3=i*3;const r=Math.sqrt(positions3D[i3]**2+positions3D[i3+2]**2);positions3D[i3+1]=homePositions3D[i3+1]+Math.sin(r*2+t)*0.3*Math.cos(t*0.7);}}
    geometry3D.attributes.position.needsUpdate=true;
}
function render3DScene(dt){
    if(!threeReady)return;
    if(musicPlaying)analyzeMusic();decayBeatBands(dt);
    if(transitionProgress<1){transitionProgress=Math.min(1,transitionProgress+dt*3);if(transitionProgress>=1)currentStops=JSON.parse(JSON.stringify(targetStops));update3DColors();}
    updatePhysics3D(dt);
    controls3D.update();
    if(points3DMesh){
        var _tm=(typeof toneMode!=='undefined')?toneMode:'add';
        var _pw=(typeof toneDensityPower!=='undefined')?toneDensityPower:1;
        var _expo=(_tm==='add')?1:Math.min(1,Math.pow(60000/Math.max(1,total3D),_pw));
        points3DMesh.material.opacity=brightness3D*_expo;
        points3DMesh.material.size=particleSize3D;
        var _wantTM=(_tm==='hdr')?THREE.ACESFilmicToneMapping:THREE.NoToneMapping;
        if(renderer3D.toneMapping!==_wantTM){renderer3D.toneMapping=_wantTM;points3DMesh.material.needsUpdate=true;}
        renderer3D.toneMappingExposure=(_tm==='hdr')?((typeof toneAces!=='undefined')?toneAces:0.85):1.0;
    }
    if(stars3D){stars3D.rotation.y+=dt*0.03;stars3D.rotation.x+=dt*0.01;}
    // 🧠 Нейросеть — линии связей между ближайшими нейронами
    if(testMode3D==='neural'&&points3DMesh){
        if(!scene3D.userData.neuralLines){
            const lMat=new THREE.LineBasicMaterial({color:0xaa88ee,transparent:true,opacity:0.25,depthTest:false});
            const lGeo=new THREE.BufferGeometry();
            const maxSegs=2000;
            lGeo.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(maxSegs*6),3));
            lGeo.setDrawRange(0,0);
            const lines=new THREE.LineSegments(lGeo,lMat);
            scene3D.add(lines);
            scene3D.userData.neuralLines=lines;
        }
        const lines=scene3D.userData.neuralLines;
        const pos3=points3DMesh.geometry.attributes.position.array;
        const lpos=lines.geometry.attributes.position.array;
        const mp=modeParams.neural,connR=mp.connectivity||1.2;
        const threshold=connR*1.5;
        let segIdx=0,maxSegs=2000;
        // Проверяем каждую 8-ю пару для производительности
        const N=particleCount3D,step=Math.max(1,Math.floor(N/200));
        for(let i=0;i<N&&segIdx<maxSegs;i+=step){
            const ax=pos3[i*3],ay=pos3[i*3+1],az=pos3[i*3+2];
            for(let j=i+step;j<N&&segIdx<maxSegs;j+=step){
                const dx=pos3[j*3]-ax,dy=pos3[j*3+1]-ay,dz=pos3[j*3+2]-az;
                const d=dx*dx+dy*dy+dz*dz;
                if(d<threshold*threshold){
                    lpos[segIdx*6]=ax;lpos[segIdx*6+1]=ay;lpos[segIdx*6+2]=az;
                    lpos[segIdx*6+3]=pos3[j*3];lpos[segIdx*6+4]=pos3[j*3+1];lpos[segIdx*6+5]=pos3[j*3+2];
                    segIdx++;
                }
            }
        }
        lines.geometry.setDrawRange(0,segIdx*2);
        lines.geometry.attributes.position.needsUpdate=true;
        lines.visible=true;
    }else if(scene3D.userData.neuralLines){
        scene3D.userData.neuralLines.visible=false;
    }

    renderer3D.render(scene3D,camera3D);
}
function switchToTest(){
    const cv=document.getElementById('threeCanvas');
    if(isMobileScene3D()){
        // Keep 2D visible until the 3D renderer produces a frame.
        const ready=function(){
            if(currentScene!=='3d')return;
            try{
                if(!threeReady)init3DScene();
                if(!renderer3D||renderer3D.getContext().isContextLost())throw new Error('WebGL context unavailable');
                renderer3D.setSize(W,H);camera3D.aspect=W/H;camera3D.updateProjectionMatrix();update3DColors();
                renderer3D.render(scene3D,camera3D);
                document.getElementById('glCanvas').classList.add('hidden');
                document.getElementById('c2dCanvas').classList.add('hidden');
                const wc=document.getElementById('wireCanvas');if(wc)wc.style.display='none';
                cv.style.opacity='';cv.style.transition='';cv.classList.remove('hidden');cv.style.display='block';
            }catch(err){recoverMobile3D(err);}
        };
        if(threeReady)ready();else loadThreeJS(ready);
        return;
    }
    document.getElementById('glCanvas').classList.add('hidden');
    document.getElementById('c2dCanvas').classList.add('hidden');
    const wc=document.getElementById('wireCanvas');if(wc)wc.style.display='none';
    cv.classList.remove('hidden');cv.style.display='block';
    if(threeReady){renderer3D.setSize(W,H);camera3D.aspect=W/H;camera3D.updateProjectionMatrix();update3DColors();}
    else{loadThreeJS(function(){init3DScene();renderer3D.setSize(W,H);camera3D.aspect=W/H;camera3D.updateProjectionMatrix();update3DColors();});}
}
function switchFromTest(){
    if(isMobileScene3D()){
        const glC=document.getElementById('glCanvas'),c2d=document.getElementById('c2dCanvas'),thC=document.getElementById('threeCanvas');
        [glC,c2d,thC].forEach(c=>{c.style.opacity='';c.style.transition='';});
        glC.classList.toggle('hidden',!useWebGL);c2d.classList.toggle('hidden',useWebGL);
    }
    document.getElementById('threeCanvas').classList.add('hidden');
    document.getElementById('threeCanvas').style.display='none';
    if(useWebGL)document.getElementById('glCanvas').classList.remove('hidden');
    else document.getElementById('c2dCanvas').classList.remove('hidden');
}

// ═══════════════════════════════════════════════════════════════
// GPU-3D (экспериментально): симуляция частиц на GPUComputationRenderer.
// Режимы manualModes3D. Любой сбой → тихий фолбэк на CPU (3D не ломается).
// ═══════════════════════════════════════════════════════════════
var GPU3D_SPEC={vortex:[0,'',1,'',1],turbulence:[1,'intensity',1,'noiseScale',1],electrostatic:[2,'charge',1,'crystal',1],wave:[3,'frequency',1,'amplitude',1],pulsar:[4,'pulseSpeed',1,'tangent',1],swarm:[5,'cohesion',1,'separation',1],fibonacci:[6,'spiralTight',1,'force',1],lorenz:[7,'speed',1,'force',1],mycelium:[8,'growth',1,'branching',1],breathing:[9,'breathSpeed',1,'depth',1]};
var gpu3dReady=false,gpu3dN=-1,gpuCompute3D=null,posVar3D=null,velVar3D=null,homeTex3D=null,gT3D=0;

var VEL3D_FS=`
uniform sampler2D uHome; uniform vec4 uPts[8]; uniform int uNumPts,uMode;
uniform float uActive,uTime,uDt,uP0,uP1,uVF,uVS,uSpin;
void main(){
  vec2 uv=gl_FragCoord.xy/resolution.xy;
  vec3 pos=texture2D(texturePosition,uv).xyz;
  vec3 vel=texture2D(textureVelocity,uv).xyz;
  vec3 home=texture2D(uHome,uv).xyz;
  if(uActive>0.5){
    vec3 F=vec3(0.0);
    if(uMode==7){float spd=uP0,mf=uP1;float lx=pos.x*0.3,ly=pos.y*0.3,lz=pos.z*0.3+25.0;float dxl=10.0*(ly-lx)*spd;float dyl=(lx*(28.0-lz)-ly)*spd;float dzl=(lx*ly-2.6666667*lz)*spd;float ln=sqrt(dxl*dxl+dyl*dyl+dzl*dzl)+0.01;F+=vec3(dxl,dyl,dzl)/ln*uVF*mf;}
    for(int p=0;p<8;p++){ if(p>=uNumPts) break;
      vec3 d=uPts[p].xyz-pos; float dist=length(d); float str=uPts[p].w;
      if(dist<0.02) continue; vec3 n=d/dist;
      if(uMode==0){ if(dist<0.05) continue; float sp=uVS*uSpin; if(dist<0.5){F+=n*5.0*str*uVF;continue;} float a=1.5/(dist+0.5)*str*uVF; F+=n*a; F.x+=(-n.z)*a*sp; F.z+=n.x*a*sp; F.x+=n.y*a*sp*0.3; F.y+=(-n.x)*a*sp*0.3; }
      else if(uMode==1){ if(dist<0.05) continue; float inten=uP0,ns=uP1; float n1=sin(pos.x*ns+uTime*2.0)*cos(pos.y*ns*1.3+uTime*1.6); float n2=sin(pos.y*ns*0.9+uTime*2.2)*cos(pos.z*ns+uTime*1.4); float n3=sin(pos.z*ns*1.1+uTime*1.8)*cos(pos.x*ns*0.8+uTime*2.4); float a=(1.0+n1*0.5)*uVF*inten/(dist+0.5)*str; F.x+=n.x*a+(-n.z)*n2*a*0.3; F.y+=n.y*a+n.x*n3*a*0.3; F.z+=n.z*a+n.y*n1*a*0.3; }
      else if(uMode==2){ if(dist<0.1) continue; float ch=uP0,cr=uP1; float sg=(mod(float(p),2.0)<0.5)?1.0:-1.0; float a=sg*uVF*ch*2.0/(dist*dist+0.5)*str; F+=n*a; float ang=atan(n.z,n.x); float cr2=sin(ang*4.0+dist*0.3)*uVF*cr*0.3/(dist+0.5)*str; F.x+=(-n.z)*cr2; F.z+=n.x*cr2; F.y+=sin(ang*3.0+uTime)*uVF*cr*0.2/(dist+0.5)*str; }
      else if(uMode==3){ if(dist<0.05) continue; float a=uVF*uP1*2.0*sin(dist*uP0*2.0-uTime*3.0)/(dist+0.5)*str; F+=n*a; }
      else if(uMode==4){ if(dist<0.05) continue; float w=sin(dist*0.8-uTime*uP0*4.0); float a=w*uVF*1.5/(dist+0.4)*str; F+=n*a; float tga=uVF*uP1*0.3/(dist+0.5)*str; F.x+=(-n.z)*tga; F.z+=n.x*tga; F.y+=sin(uTime*uP0*2.0+dist)*n.y*tga*0.5; }
      else if(uMode==5){ if(dist<0.05) continue; float cohF=uVF*uP0*1.5/(dist+0.5); float sepF=dist<1.5?-uVF*uP1*3.0/(dist*dist+0.3):0.0; float ali=sin(uTime*2.0+dist*3.0)*uVF*0.3; float a=(cohF+sepF+ali)*str; F+=n*a; }
      else if(uMode==6){ if(dist<0.05) continue; float tight=uP0,mf=uP1; float sa=log(dist+1.0)*1.618*2.4*tight; float a2=uVF*mf*1.5/(dist+0.3)*str; float ca=cos(sa),sna=sin(sa); F.x+=(n.x*ca-n.z*sna)*a2; F.z+=(n.x*sna+n.z*ca)*a2; F.y+=n.y*a2*0.5+sin(sa+uTime)*a2*0.2; }
      else if(uMode==7){ if(dist<0.05) continue; float mf7=uP1; float a2=uVF*mf7/(dist+0.3)*str; F+=n*a2; }
      else if(uMode==8){ if(dist<0.05) continue; float gr=uP0,br=uP1; float pulse=sin(uTime*2.0*gr+dist*0.5)*0.5+0.5; float a2=uVF*gr*1.5/(dist+0.3)*(0.6+pulse*0.4)*str; F+=n*a2; float ang=atan(n.z,n.x); float bf=sin(ang*3.0*br+uTime*2.0)*uVF*br*0.3/(dist+0.3)*str; F.x+=(-n.z)*bf; F.z+=n.x*bf; F.y+=sin(ang*2.0*br+uTime*1.5)*uVF*br*0.2/(dist+0.3)*str; }
      else if(uMode==9){ if(dist<0.05) continue; float bs=uP0,dp=uP1; float brb=sin(uTime*bs*2.0)*0.5+0.5; float a2=uVF*dp*brb*2.0/(dist+0.3)*str; F+=n*a2; }
    }
    vel=(vel+F*uDt)*0.92; float sp=length(vel); if(sp>0.8) vel=vel*0.8/sp;
  } else {
    vec3 dH=home-pos; float dd=length(dH);
    if(dd<0.01) vel=vec3(0.0); else vel=dH*(0.04*uDt);
  }
  gl_FragColor=vec4(vel,1.0);
}`;

var POS3D_FS=`
uniform sampler2D uHome; uniform float uActive,uDt;
void main(){
  vec2 uv=gl_FragCoord.xy/resolution.xy;
  vec3 pos=texture2D(texturePosition,uv).xyz;
  vec3 vel=texture2D(textureVelocity,uv).xyz;
  vec3 home=texture2D(uHome,uv).xyz;
  if(uActive>0.5){ pos+=vel*uDt; }
  else { vec3 dH=home-pos; float dd=length(dH); if(dd<0.01) pos=home; else pos+=dH*(0.04*uDt); }
  gl_FragColor=vec4(pos,1.0);
}`;

function gpu3dPatchMaterial(){
    var mat=points3DMesh.material;
    var ref=new Float32Array(total3D*2);
    for(var j=0;j<total3D;j++){ref[j*2]=((j%gT3D)+0.5)/gT3D;ref[j*2+1]=(Math.floor(j/gT3D)+0.5)/gT3D;}
    geometry3D.setAttribute('ref',new THREE.BufferAttribute(ref,2));
    mat.onBeforeCompile=function(shader){
        shader.uniforms.uPosTex={value:null};
        shader.uniforms.uUseGpu={value:0.0};
        mat.userData._sh=shader;
        shader.vertexShader='uniform sampler2D uPosTex;\nuniform float uUseGpu;\nattribute vec2 ref;\n'+shader.vertexShader.replace('#include <begin_vertex>','vec3 transformed = uUseGpu>0.5 ? texture2D(uPosTex, ref).xyz : vec3(position);');
    };
    mat.needsUpdate=true;
}
function gpu3dUse(v){var mat=points3DMesh&&points3DMesh.material;if(mat&&mat.userData._sh&&mat.userData._sh.uniforms.uUseGpu)mat.userData._sh.uniforms.uUseGpu.value=v;}
function gpu3dBuild(){
    if(typeof THREE==='undefined'||typeof THREE.GPUComputationRenderer!=='function'||!renderer3D||!geometry3D||!points3DMesh)return false;
    gT3D=Math.ceil(Math.sqrt(total3D));var N=gT3D*gT3D;
    gpuCompute3D=new THREE.GPUComputationRenderer(gT3D,gT3D,renderer3D);
    var dtP=gpuCompute3D.createTexture(),dtV=gpuCompute3D.createTexture();
    var pd=dtP.image.data,vd=dtV.image.data,hd=new Float32Array(N*4);
    for(var i=0;i<N;i++){var o=i*4; if(i<total3D){var i3=i*3;pd[o]=positions3D[i3];pd[o+1]=positions3D[i3+1];pd[o+2]=positions3D[i3+2];pd[o+3]=1;vd[o]=velocities3D[i3];vd[o+1]=velocities3D[i3+1];vd[o+2]=velocities3D[i3+2];vd[o+3]=1;hd[o]=homePositions3D[i3];hd[o+1]=homePositions3D[i3+1];hd[o+2]=homePositions3D[i3+2];hd[o+3]=1;}else{pd[o+3]=1;vd[o+3]=1;hd[o+3]=1;}}
    homeTex3D=new THREE.DataTexture(hd,gT3D,gT3D,THREE.RGBAFormat,THREE.FloatType);
    homeTex3D.minFilter=THREE.NearestFilter;homeTex3D.magFilter=THREE.NearestFilter;homeTex3D.needsUpdate=true;
    velVar3D=gpuCompute3D.addVariable('textureVelocity',VEL3D_FS,dtV);
    posVar3D=gpuCompute3D.addVariable('texturePosition',POS3D_FS,dtP);
    gpuCompute3D.setVariableDependencies(velVar3D,[posVar3D,velVar3D]);
    gpuCompute3D.setVariableDependencies(posVar3D,[posVar3D,velVar3D]);
    var vu=velVar3D.material.uniforms;
    vu.uHome={value:homeTex3D};vu.uPts={value:_gpu3dPtsBuf()};vu.uNumPts={value:0};vu.uMode={value:0};
    vu.uActive={value:0};vu.uTime={value:0};vu.uDt={value:0};vu.uP0={value:1};vu.uP1={value:1};
    vu.uVF={value:vortexForce3D};vu.uVS={value:vortexSpin3D};vu.uSpin={value:1};
    var pu=posVar3D.material.uniforms;
    pu.uHome={value:homeTex3D};pu.uActive={value:0};pu.uDt={value:0};
    var err=gpuCompute3D.init();
    if(err){console.warn('GPU3D init:',err);gpuCompute3D=null;return false;}
    gpu3dPatchMaterial();
    gpu3dN=total3D;gpu3dReady=true;return true;
}
var _gpu3dPts=null;
function _gpu3dPtsBuf(){ if(!_gpu3dPts){_gpu3dPts=[];for(var i=0;i<8;i++)_gpu3dPts.push(new THREE.Vector4());} return _gpu3dPts; }
function gpu3dEnsure(){ if(gpu3dReady&&gpu3dN===total3D)return true; try{return gpu3dBuild();}catch(e){console.warn('GPU3D build:',e);gpu3dReady=false;return false;} }
function gpu3dInvalidate(){gpu3dReady=false;gpu3dN=-1;}
function gpu3dActive(){return typeof engineMode!=='undefined'&&engineMode==='gpu'&&typeof currentScene!=='undefined'&&currentScene==='3d'&&threeReady&&!!GPU3D_SPEC[testMode3D]&&gpu3dEnsure();}

function gpuStep3D(dt60,pts,active){
    var spec=GPU3D_SPEC[testMode3D]||GPU3D_SPEC.vortex;var mp=modeParams[testMode3D]||{};
    var p0=(spec[1]?mp[spec[1]]:0)||spec[2];var p1=(spec[3]?mp[spec[3]]:0)||spec[4];
    var buf=_gpu3dPtsBuf();var np=Math.min(8,pts.length);
    for(var i=0;i<8;i++){ if(i<np){buf[i].set(pts[i].x,pts[i].y,pts[i].z,pts[i].strength||1);} else buf[i].set(0,0,0,0); }
    var vu=velVar3D.material.uniforms;
    vu.uPts.value=buf;vu.uNumPts.value=np;vu.uMode.value=spec[0];vu.uActive.value=active?1:0;
    vu.uTime.value=time*0.001;vu.uDt.value=dt60;vu.uP0.value=p0;vu.uP1.value=p1;
    vu.uVF.value=vortexForce3D;vu.uVS.value=vortexSpin3D;vu.uSpin.value=spinDirection;
    var pu=posVar3D.material.uniforms;pu.uActive.value=active?1:0;pu.uDt.value=dt60;
    gpuCompute3D.compute();
    var mat=points3DMesh.material;
    if(mat.userData._sh){mat.userData._sh.uniforms.uPosTex.value=gpuCompute3D.getCurrentRenderTarget(posVar3D).texture;mat.userData._sh.uniforms.uUseGpu.value=1.0;}
    return true;
}
