// Pure scene data: compatible with CLI, JSON import, undo and scene save.
export const VISUALS=['stone','rock','stalactite','pillar','banner','brazier','paving'];
export function validVisual(v){return !!v&&typeof v==='object'&&VISUALS.includes(v.kind)&& (v.seed===undefined||Number.isInteger(v.seed)&&v.seed>=0&&v.seed<=2147483647)}
export function validEnvironment(e){return !!e&&e.kind==='dragon-cave'&&['low','high','ultra'].includes(e.quality)&&Number.isInteger(e.seed)&&e.seed>=0&&e.seed<=2147483647&&Number.isFinite(e.mist)&&e.mist>=0&&e.mist<=1&&Number.isFinite(e.rays)&&e.rays>=0&&e.rays<=1&&['reflection','embers','wind'].every(k=>e[k]===undefined||Number.isFinite(e[k])&&e[k]>=0&&e[k]<=1)}
export function caveLayout(seed=42){let a=[],n=0;const add=(name,kind,position,size,color,terrain=false,rotation=0,desc='Đá cổ phong hóa, ẩm ướt, phủ rêu xanh')=>a.push({name,position,size,color,terrain,rotation,desc,visual:{kind,seed:(seed+n++)%2147483648},unit:'m'});
 add('Sàn đá đại sảnh','paving',[0,-.06,-1],[26,.12,38],'#647185',true,0,'Đá phiến ướt lát lệch, khe nứt, vòng cổ ngữ bạc');
 for(let s of [-1,1])for(let z of [-14,-7,0,7,14]){add(`Vách đá ${s} ${z}`,'rock',[s*12,4.3,z],[5,9,10],'#35465d');add(`Vòm vai ${s} ${z}`,'rock',[s*8.8,8.8,z],[8,4.6,10],'#293c55');}
 // Keep the left-hand passage clear between x=-10 and -5.
 add('Vách hậu điện','rock',[3,5,-19],[16,10,5],'#33465b');add('Vách cuối hầm','rock',[-8,3,-20],[5,6,2],'#233247');
 for(let z of [9,15,-15])add('Trần hang '+z,'rock',[0,11,z],[25,4,9],'#293c50');
 for(let i=0;i<42;i++){let s=i%2?1:-1,x=s*(3.5+(i%5)*1.55),z=13-Math.floor(i/2)*1.28,h=1.1+(i%6)*.58;add('Nhũ đá '+(i+1),'stalactite',[x,9.5-h/2,z],[.65+(i%3)*.35,h,.75+(i%3)*.3],'#52677e');}
 add('Nền điện thờ','stone',[1.5,.54,-11],[9.4,1.08,5.6],'#687888',true);
 for(let i=0;i<6;i++)add('Bậc '+(i+1),'stone',[1.5,(i+1)*.09,-6.0-i*.4],[4.8,(i+1)*.18,.4],'#748599',true);
 for(let s of [-1,1]){add('Thành thềm '+s,'stone',[1.5+s*3.05,.54,-7.05],[.75,1.08,2.5],'#5b6e78');add('Cột rồng '+s,'pillar',[1.5+s*6,3.1,-8.5],[1.8,6.2,1.8],'#70818b');add('Cờ rồng '+s,'banner',[1.5+s*6,3.9,-7.55],[1.08,3.5,.13],'#542735',false,0,'Cờ vải đỏ tím, thêu rồng vàng, viền cổ');add('Cột phụ '+s,'pillar',[s*9,2.05,-1.5],[1.25,4.1,1.25],'#687987');add('Cột tiền cảnh '+s,'pillar',[s*5.7,3.7,9.5],[2.2,7.4,2.2],'#526171');}
 add('Bàn tế đá','stone',[1.5,1.46,-12.4],[3.8,.76,1.6],'#687f92');add('Mặt bàn tế','stone',[1.5,1.94,-12.4],[4.3,.2,1.9],'#8797aa');
 for(let i=0;i<7;i++){let h=[6.9,5.4,4.8,3.6,3.4,2.6,2.1][i],x=[1.6,3.4,-.3,4.8,-2,5.6,-3][i];add('Đá thiêng '+i,'rock',[x,h/2,-15+(i%2)*.7],[1.5+(i%3)*.4,h,2.3],'#526d89');}
 // Arched opening constructed with individual solids, not a filled arch bounding box.
 for(let s of [-1,1])for(let j=0;j<3;j++)add('Chân vòm '+s+' '+j,'stone',[-7.6+s*2.1,.45+j*.9,-9.8],[.9,.9,1.25],'#687b88');
 for(let i=0;i<9;i++){let t=i*Math.PI/8;add('Đá vòm '+i,'stone',[-7.6+2.1*Math.cos(t),2.7+2.1*Math.sin(t),-9.8],[.85,.82,1.25],'#6b7d8c',false,[0,0,t*180/Math.PI-90]);}
 for(let z of [-13,-17]){add('Vách trong hầm '+z,'rock',[-5.2,2.3,z],[.9,4.6,4.4],'#314358');add('Mái hầm '+z,'rock',[-7.6,5,z],[5.4,1.4,4.4],'#2b3e51');}
 for(let [i,x,y,z] of [[0,-5.9,0,3.5],[1,6.6,0,3.5],[2,-5.9,0,-4.8],[3,8.2,0,-3.9],[4,-1.8,1.08,-11.5],[5,4.8,1.08,-11.5]]){add('Bệ lửa '+i,'pillar',[x,y+.65,z],[.85,1.3,.85],'#667889');add('Chậu lửa '+i,'brazier',[x,y+1.65,z],[.95,.7,.95],'#835638',false,0,'Chậu đồng cổ chứa than hồng, lửa vàng cam chuyển động');}
 for(let i=0;i<36;i++){let s=i%2?1:-1,x=s*(7.7+(i%4)*.72),z=12-Math.floor(i/2)*1.55,h=.22+(i%6)*.19;add('Đá vụn '+i,'rock',[x,h/2,z],[.6+(i%5)*.32,h,.7+(i%3)*.38],'#4b6071',false,(i*47)%180);}
 // Architectural depth: masonry on the altar, receding arches and asymmetric ruined columns.
 for(let j=0;j<2;j++)for(let i=0;i<9;i++)if(i<2||i>6)add('Đá xây mặt thềm '+j+' '+i,'stone',[-2.7+i*1.05,.25+j*.52,-8.13],[1.02,.49,.18],'#75828a');
 for(let [i,x,z,h] of [[0,-2.4,-14.0,3.9],[1,5.7,-13.9,3.4],[2,-5.8,-13.1,2.5],[3,8.5,-12.2,2.9]])add('Trụ đổ hậu điện '+i,'pillar',[x,h/2,z],[.75,h,.8],'#596c7e');
 for(let zz of [-12.9,-16.1]){for(let s of [-1,1])for(let j=0;j<3;j++)add('Chân vòm sâu '+zz+' '+s+' '+j,'stone',[-7.6+s*2.05,.45+j*.9,zz],[.64,.86,.75],'#43586d');for(let i=0;i<11;i++){let t=i*Math.PI/10;add('Vòm sâu '+zz+' '+i,'stone',[-7.6+2.05*Math.cos(t),2.7+2.05*Math.sin(t),zz],[.65,.72,.75],'#455a6e',false,[0,0,t*180/Math.PI-90]);}}
 for(let i=0;i<48;i++){let s=i%2?1:-1,x=s*(8.1+((i*13)%20)*.14),z=13-(i%24)*1.15,h=.09+(i%5)*.085;add('Mảnh đá phong hóa '+i,'rock',[x,h/2,z],[.25+(i%4)*.17,h,.23+(i%3)*.2],i%7===0?'#526346':'#667581',false,(i*83)%360);}
 for(let i=0;i<14;i++){let s=i%2?1:-1,x=s*(8.5+(i%3)*.5),z=11-Math.floor(i/2)*3.4;add('Rêu đá '+i,'rock',[x,.045,z],[.6+(i%3)*.35,.09,.4+(i%4)*.18],'#51633c',false,(i*31)%180);}
 return a;}
