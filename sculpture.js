const canvas = document.querySelector('#sculpture');
const ctx = canvas.getContext('2d');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const tau = 2 * Math.PI;
const rings = 144;
const sides = 18;
const vertices = [];
const center = t => {
  const radius = 1.25 + 0.46 * Math.cos(3 * t);
  return [radius * Math.cos(2 * t), radius * Math.sin(2 * t), 0.56 * Math.sin(3 * t)];
};
const cross = ([x,y,z],[a,b,c]) => [y*c-z*b,z*a-x*c,x*b-y*a];
const unit = v => {const length = Math.hypot(...v); return v.map(n => n / length);};
const dot = (a,b) => a.reduce((sum,value,index) => sum + value*b[index],0);
for(let i=0;i<rings;i++){
  const t=i*tau/rings;
  const p=center(t);
  const tangent=unit(center(t+.001).map((value,index)=>value-p[index]));
  const normal=unit(cross(tangent,[0,0,1]));
  const binormal=cross(tangent,normal);
  for(let j=0;j<sides;j++){
    const angle=j*tau/sides;
    const twist=t*2;
    const a=Math.cos(angle)*.28;
    const b=Math.sin(angle)*.155;
    const u=a*Math.cos(twist)-b*Math.sin(twist);
    const v=a*Math.sin(twist)+b*Math.cos(twist);
    const du=Math.cos(angle)/.28*Math.cos(twist)-Math.sin(angle)/.155*Math.sin(twist);
    const dv=Math.cos(angle)/.28*Math.sin(twist)+Math.sin(angle)/.155*Math.cos(twist);
    vertices.push({
      point:p.map((value,index)=>value+normal[index]*u+binormal[index]*v),
      normal:unit(normal.map((value,index)=>value*du+binormal[index]*dv))
    });
  }
}
const light=unit([-.65,-.8,1]);
const rim=unit([.8,.1,.6]);
const half=unit([light[0],light[1],light[2]+1]);
const palette=[[47,19,91],[91,45,166],[143,92,237],[213,174,255],[255,188,228],[255,242,250]];
const pointer={x:0,y:0};
const current={x:0,y:0};
let width=0,height=0,frame=0,visible=true;
function draw(now){
  frame=0;
  if(!width||!height)return;
  current.x+=(pointer.x-current.x)*.055;
  current.y+=(pointer.y-current.y)*.055;
  const time=reducedMotion.matches?0:now*.00027;
  const ax=.46+Math.sin(time)*.25+current.y*.48;
  const ay=-.38+Math.sin(time*.73)*.42+current.x*.58;
  const az=-.44+Math.sin(time*.69)*.24;
  const sx=Math.sin(ax),cx=Math.cos(ax),sy=Math.sin(ay),cy=Math.cos(ay),sz=Math.sin(az),cz=Math.cos(az);
  function rotate([x,y,z]){
    const y1=y*cx-z*sx,z1=y*sx+z*cx;
    const x2=x*cy+z1*sy;
    return [x2*cz-y1*sz,x2*sz+y1*cz,z1*cy-x*sy];
  }
  ctx.clearRect(0,0,width,height);
  const size=Math.min(width/4.8,height/4.75);
  const originX=width*.51,originY=height*.48;
  ctx.save();
  ctx.translate(originX,originY+size*1.78);
  ctx.scale(1,.18);
  const shadow=ctx.createRadialGradient(0,0,0,0,0,size*1.8);
  shadow.addColorStop(0,'rgba(67,24,91,.25)');
  shadow.addColorStop(1,'rgba(67,24,91,0)');
  ctx.fillStyle=shadow;
  ctx.fillRect(-size*1.8,-size*1.8,size*3.6,size*3.6);
  ctx.restore();
  const projected=vertices.map(({point,normal})=>{
    const [x,y,z]=rotate(point);
    const ratio=7.8/(7.8-z);
    return {x:originX+x*size*ratio,y:originY+y*size*ratio,z,n:rotate(normal)};
  });
  const faces=[];
  for(let i=0;i<rings;i++){
    const next=(i+1)%rings;
    for(let j=0;j<sides;j++){
      const side=(j+1)%sides;
      const points=[projected[i*sides+j],projected[next*sides+j],projected[next*sides+side],projected[i*sides+side]];
      const normal=unit([0,1,2].map(axis=>points.reduce((sum,p)=>sum+p.n[axis],0)));
      if(normal[2]<-.23)continue;
      faces.push({points,normal,z:points.reduce((sum,p)=>sum+p.z,0)});
    }
  }
  faces.sort((a,b)=>a.z-b.z);
  ctx.lineWidth=.75;
  ctx.lineJoin='round';
  for(const {points,normal,z} of faces){
    const diffuse=Math.max(0,dot(normal,light));
    const gloss=Math.pow(Math.max(0,dot(normal,half)),25);
    const reflection=Math.pow(Math.max(0,dot(normal,rim)),9);
    const band=.2*Math.sin(normal[0]*7+normal[1]*4+z*.21);
    const value=Math.max(0,Math.min(4.99,.75+diffuse*2.65+gloss*2.4+reflection*1.1+band));
    const index=Math.floor(value);
    const color=palette[index].map((tone,channel)=>Math.round(tone+(palette[index+1][channel]-tone)*(value-index)));
    ctx.fillStyle=ctx.strokeStyle='rgb('+color.join(',')+')';
    ctx.beginPath();
    points.forEach(({x,y},index)=>index===0?ctx.moveTo(x,y):ctx.lineTo(x,y));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  schedule();
}
function schedule(){
  if(!frame&&!reducedMotion.matches&&visible&&!document.hidden)frame=requestAnimationFrame(draw);
}
new ResizeObserver(()=>{
  const ratio=Math.min(devicePixelRatio||1,1.5);
  width=canvas.clientWidth;
  height=canvas.clientHeight;
  canvas.width=Math.round(width*ratio);
  canvas.height=Math.round(height*ratio);
  ctx.setTransform(ratio,0,0,ratio,0,0);
  if(!frame)draw(performance.now());
}).observe(canvas);
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;schedule();}).observe(canvas);
document.addEventListener('visibilitychange',schedule);
reducedMotion.addEventListener('change',()=>{if(!frame)draw(performance.now());});
const hero=canvas.closest('.hero');
hero.addEventListener('pointermove',event=>{
  if(reducedMotion.matches||event.pointerType==='touch')return;
  const box=hero.getBoundingClientRect();
  pointer.x=(event.clientX-box.left)/box.width*2-1;
  pointer.y=(event.clientY-box.top)/box.height*2-1;
});
hero.addEventListener('pointerleave',()=>{pointer.x=0;pointer.y=0;});
