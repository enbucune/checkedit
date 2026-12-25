// Lightweight stylized scenery props. Geometry is shared by WebGL and GLB export.
// These are visual animation assets, not manufacturing drawings.
export const PROP_MODELS = ['sword','saber','katana','dagger','knife','scissors','scissors_open','cleaver','greatsword','spear','staff','axe','hammer','wrench','screwdriver','flashlight','shovel','rock','tree','house','table','chair','bar','rope'];
// Furniture = solid boxes inside the object's unit box [-0.5, 0.5]³ (centre c, size s; both × the object's size).
// The SAME list builds the 3D model and the collision test (motion-polish objectBoxes), so what you see is exactly
// what collides: a table is a top + 4 legs (legs can go under it), a chair a seat + backrest + 4 legs (you can sit on it).
// Proportions match the kit sizes (table 120×75×70 cm: top 4 cm, legs 6 cm; chair 45×90×45 cm: seat at 45 cm, 4 cm
// thick, backrest 3 cm at the −Z side, legs 4 cm). A character sitting with yaw 0 faces +Z, back to the backrest.
const leg=(x,z,sx,sz,y0,y1,name)=>({name,c:[x,(y0+y1)/2,z],s:[sx,y1-y0,sz]}),corners=[[-1,-1],[1,-1],[-1,1],[1,1]];
// fractions of the box, from real sizes: table top .04/.75, legs .06/1.2 × .06/.7; chair seat .04/.9, back .03/.45, legs .04/.45
const TT=.04/.75,TLX=.06/1.2,TLZ=.06/.7,CS=.04/.9,CB=.03/.45,CL=.04/.45;
export const PROP_PARTS={
 // xà đơn: thanh ngang ở trên cùng + hai trụ + hai chân đế (cỡ chuẩn 1,6 × 2,35 × 0,6 m, trụ và thanh dày 4,4 cm)
 bar:[{name:'thanh xà',c:[0,.5-.022/2.35,0],s:[1,.044/2.35,.044/.6]},...[-1,1].flatMap(k=>[{name:'trụ xà',c:[k*(.5-.03/1.6),0,0],s:[.06/1.6,1,.06/.6]},{name:'chân đế',c:[k*(.5-.03/1.6),-.5+.025/2.35,0],s:[.06/1.6,.05/2.35,1]}])],
 table:[{name:'mặt bàn',c:[0,.5-TT/2,0],s:[1,TT,1]},...corners.map(([a,b])=>leg(a*(.5-TLX),b*(.5-TLZ),TLX,TLZ,-.5,.5-TT,'chân bàn'))],
 chair:[{name:'mặt ghế',c:[0,-CS/2,0],s:[1,CS,1]},{name:'lưng ghế',c:[0,.25,-.5+CB/2],s:[1,.5,CB]},...corners.map(([a,b])=>leg(a*(.5-CL/2),b*(.5-CL/2),CL,CL,-.5,-CS,'chân ghế'))],
};
const colors={steel:'#aabaca',edge:'#e4edf6',dark:'#25303a',gold:'#bba06c',wood:'#805139',accent:'#536f92',black:'#20252c'};
export function propModel(shape,accent){
 if(!PROP_MODELS.includes(shape))return null;
 const parts=new Map();
 function tri(m,a,b,c){let n=[(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]),(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]),(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])],l=Math.hypot(...n);if(l<1e-10)return;n=n.map(v=>v/l);if(!parts.has(m))parts.set(m,{name:m,color:m==='accent'?(accent||colors.accent):colors[m],positions:[],normals:[]});let p=parts.get(m);p.positions.push(...a,...b,...c);p.normals.push(...n,...n,...n)}
 function quad(m,a,b,c,d){tri(m,a,b,c);tri(m,a,c,d)}
 // Convex profile, two faces and sides. All coordinates intentionally stylized.
 function plate(m,points,z=.025,cz=0){let pts=points.slice();let area=pts.reduce((s,p,i)=>{let q=pts[(i+1)%pts.length];return s+p[0]*q[1]-q[0]*p[1]},0);if(area<0)pts.reverse();let f=pts.map(p=>[...p,cz+z/2]),b=pts.map(p=>[...p,cz-z/2]);for(let i=1;i<pts.length-1;i++){tri(m,f[0],f[i],f[i+1]);tri(m,b[0],b[i+1],b[i])}for(let i=0;i<pts.length;i++){let j=(i+1)%pts.length;quad(m,b[i],b[j],f[j],f[i])}}
 function box(m,x0,x1,y0,y1,z=.05,cz=0){plate(m,[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],z,cz)}
 function rod(m,x0,x1,r0,r1=r0,y=0,z=0,n=12){let a=[],b=[];for(let i=0;i<n;i++){let t=i/n*2*Math.PI;a.push([x0,y+r0*Math.cos(t),z+r0*Math.sin(t)]);b.push([x1,y+r1*Math.cos(t),z+r1*Math.sin(t)])}for(let i=0;i<n;i++){let j=(i+1)%n;quad(m,a[i],a[j],b[j],b[i]);tri(m,[x0,y,z],a[j],a[i]);tri(m,[x1,y,z],b[i],b[j])}}
 function pole(m,y0,y1,r0,r1=r0,x=0,z=0,n=12){let a=[],b=[];for(let i=0;i<n;i++){let t=i/n*2*Math.PI;a.push([x+r0*Math.cos(t),y0,z-r0*Math.sin(t)]);b.push([x+r1*Math.cos(t),y1,z-r1*Math.sin(t)])}for(let i=0;i<n;i++){let j=(i+1)%n;quad(m,a[i],a[j],b[j],b[i]);tri(m,[x,y0,z],a[j],a[i]);tri(m,[x,y1,z],b[i],b[j])}}
 function ring(m,x,y,rx,ry,thick,z=.045,ang=0){let o=[],i=[];for(let j=0;j<24;j++){let a=j/24*2*Math.PI;const p=(u,v)=>[x+u*Math.cos(ang)-v*Math.sin(ang),y+u*Math.sin(ang)+v*Math.cos(ang)];o.push(p(rx*Math.cos(a),ry*Math.sin(a)));i.push(p((rx-thick)*Math.cos(a),(ry-thick)*Math.sin(a)))}for(let j=0;j<24;j++){let k=(j+1)%24;plate(m,[o[j],o[k],i[k],i[j]],z)}}
 function grip(x0,x1,r=.045,m='dark'){rod(m,x0,x1,r);rod('gold',x0-.018,x0+.018,r*1.15);rod('gold',x1-.018,x1+.018,r*1.15);for(let i=1;i<7;i++){let x=x0+(x1-x0)*i/7;rod('accent',x-.005,x+.005,r*1.025)}}
 function blade(x0,x1,w,curve=0){let n=12;for(let j=0;j<n;j++){let t=j/n,u=(j+1)/n;let section=v=>{let y=curve*v*v,h=w*(v<.75?1-.15*v:Math.max(.001,(1-v)/.25)*.8875),x=x0+(x1-x0)*v;return [[x,y-h,0],[x,y-h*.66,.018],[x,y,.032],[x,y+h*.66,.018],[x,y+h,0],[x,y+h*.66,-.018],[x,y,-.032],[x,y-h*.66,-.018]]};let a=section(t),b=section(u);for(let k=0;k<8;k++){let l=(k+1)%8;quad(k===0||k===3||k===4||k===7?'edge':'steel',a[l],a[k],b[k],b[l])}if(j===0)for(let k=1;k<7;k++)tri('steel',a[0],a[k],a[k+1]);if(j===n-1)for(let k=1;k<7;k++)tri('edge',b[0],b[k+1],b[k])}}
 switch(shape){
 case 'sword':case 'greatsword':case 'dagger':case 'katana':case 'saber': {let long=shape==='greatsword',small=shape==='dagger',curved=shape==='katana'||shape==='saber',h=small?.24:long?.30:.24;grip(.02,h,.037);if(shape==='katana')rod('gold',h,h+.025,.10);else {plate('gold',[[h-.02,-.15],[h+.045,-.12],[h+.07,0],[h+.045,.12],[h-.02,.15],[h-.035,0]],.07);rod('dark',h+.02,h+.07,.06)}blade(h+.06,1,long?.11:small?.075:shape==='saber'?.077:shape==='katana'?.045:.065,curved?.10:0);break;}
 case 'knife':case 'cleaver':{grip(.02,.36,.052,'wood');plate('steel',shape==='cleaver'?[[.39,-.14],[.98,-.14],[.98,.15],[.39,.15]]:[[.39,-.075],[.82,-.075],[1,.045],[.75,.10],[.39,.10]],.045);plate('edge',shape==='cleaver'?[[.39,-.14],[.98,-.14],[.98,-.105],[.39,-.105]]:[[.39,-.075],[.82,-.075],[1,.045],[.82,-.045],[.39,-.045]],.049);break;}
 case 'scissors':case 'scissors_open':{let open=shape==='scissors_open',a=open?.38:.08;for(let s of [-1,1]){let c=Math.cos(a),v=Math.sin(a)*s;let p=(x,y)=>[.45+x*c-y*v,x*v+y*c];let handle=p(-.29,-s*.11);ring('accent',...handle,.17,.125,.045,.085,s*a);plate('steel',[p(-.20,-s*.06),p(.49,-s*.018),p(.51,s*.02),p(-.09,s*.06)],.035,s*.025)}plate('gold',Array.from({length:16},(_,i)=>[.45+.045*Math.cos(i*Math.PI/8),.045*Math.sin(i*Math.PI/8)]),.095);break;}
 case 'spear':grip(.02,.75,.025,'wood');rod('gold',.75,.80,.045);blade(.79,1,.062);break;
 case 'staff':grip(.025,.975,.03,'wood');break;
 case 'axe':grip(.04,.84,.042,'wood');plate('dark',[[.7,-.08],[.9,-.08],[.92,.08],[.72,.08]],.09);plate('steel',[[.72,.02],[.91,.05],[1,.30],[.80,.33],[.65,.22]],.055);plate('edge',[[.65,.22],[.80,.33],[1,.30],[.99,.27],[.80,.29]],.060);break;
 case 'hammer':grip(.03,.79,.05,'wood');box('dark',.75,.96,-.16,.16,.17);box('steel',.73,.98,-.18,-.12,.18);box('steel',.73,.98,.12,.18,.18);break;
 case 'wrench':grip(.17,.78,.038,'steel');ring('steel',.12,0,.12,.10,.034,.06);plate('steel',[[.73,-.05],[.87,-.13],[1,-.13],[1,-.07],[.88,-.045],[.88,.045],[1,.07],[1,.13],[.87,.13],[.73,.05]].slice(0,4),.06);plate('steel',[[.73,.05],[.87,.13],[1,.13],[1,.07],[.88,.045]],.06);box('steel',.73,.88,-.055,.055,.06);break;
 case 'screwdriver':grip(.04,.46,.075,'accent');rod('steel',.46,.91,.025);box('steel',.91,1,-.035,.035,.025);break;
 case 'flashlight':grip(.02,.68,.065,'dark');rod('dark',.68,.90,.085,.13);rod('steel',.90,1,.13);rod('edge',1,1.008,.105);break;
 case 'rock':plate('accent',[[0,-.2],[.15,-.5],[.8,-.5],[1,-.1],[.75,.5],[.25,.35]],.7);break;
 case 'tree':box('wood',.44,.56,-.5,.1,.12);plate('accent',[[0,-.05],[.5,.5],[1,-.05]],.65);break;
 case 'house':box('accent',0,1,-.5,.15,.8);plate('wood',[[0,.15],[.5,.5],[1,.15]],.9);break;
 case 'bar':{rod('steel',-.8,.8,.022,.022,2.328,0,16);for(const k of [-1,1]){box('accent',k*.77-.03,k*.77+.03,0,2.35,.06);box('dark',k*.77-.03,k*.77+.03,0,.05,.6)}break}
 case 'rope':{pole('wood',0,3,.016,.016);for(const y of [.03,.75,1.5,2.25])pole('dark',y,y+.07,.026,.026);pole('dark',2.93,3,.035,.035);break}
 case 'table':case 'chair':for(const pt of PROP_PARTS[shape])box(/^chân/.test(pt.name)?'wood':'accent',pt.c[0]-pt.s[0]/2,pt.c[0]+pt.s[0]/2,pt.c[1]-pt.s[1]/2,pt.c[1]+pt.s[1]/2,pt.s[2],pt.c[2]);break;
 case 'shovel':grip(.04,.72,.026,'wood');ring('accent',.08,0,.075,.12,.025,.05);plate('steel',[[.68,-.09],[.86,-.13],[1,-.055],[1,.055],[.86,.13],[.68,.09]],.04);break;
 }
 let out=[...parts.values()],lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let p of out)for(let i=0;i<p.positions.length;i++){let a=i%3;lo[a]=Math.min(lo[a],p.positions[i]);hi[a]=Math.max(hi[a],p.positions[i])}let size=hi.map((v,i)=>Math.max(1e-6,v-lo[i]));for(let p of out){p.positions=p.positions.map((v,i)=>(v-(lo[i%3]+hi[i%3])/2)/size[i%3]);for(let i=0;i<p.normals.length;i+=3){let n=p.normals.slice(i,i+3).map((v,k)=>v*size[k]),l=Math.hypot(...n);p.normals.splice(i,3,...n.map(v=>v/l))}}return out;
}
