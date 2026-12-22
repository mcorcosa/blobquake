import { Vector3 } from 'three';

const tau=Math.PI*2;
const ease=value=>{const t=Math.max(0,Math.min(1,value));return t*t*(3-2*t);};
const colors=['#fff7b2','#ffbc54','#f48fff','#91ffff','#c8aeff'];
const core=[[0,'#080316'],[.76,'#0e0421'],[.94,'#3e1457'],[.98,'#ffb666'],[1,'#fffbd9']];
const corona=[[0,'#f055ff'],[.32,'#ff923f'],[.48,'#ec418569'],[.75,'#9535fb4d'],[1,'#732ae000']];
const plasma=[[0,'#fffde0'],[.18,'#fff09d'],[.47,'#ffa33c8c'],[1,'#fd4dc000']];
const cosmos=[[0,'#1b0b3e'],[.32,'#370b7a'],[.58,'#291059'],[.96,'#080420'],[1,'#08042000']];

// The projected ribbons and the consumed 3D pair follow one curve. The
// fastest empty board reaches settlement in 2.39s, after the final handoff.
export const quasarDuration=1.94;
export function quasarBirth(age) {
  const pull=ease((age-.05)/.33);
  const stretch=ease((age-.60)/.95);
  const horizon=ease((age-1.55)/.39);
  const focus=ease((age-.58)/1.62);
  return {
    pull,stretch,horizon,focus,
    dissolve:ease((age-.10)/.18),
    squeeze:Math.sin(Math.PI*pull),
    orb:(1+.16*pull+.095*Math.sin(Math.PI*ease((age-.33)/.29))-.79*stretch)*(1-horizon),
    spin:Math.max(0,age-.45)*(3.1+2.35*stretch),
    flatten:ease((age-1.62)/.51),
  };
}

const violetBloom=[[0,'#fff2a1c9'],[.22,'#eca4ffb3'],[.58,'#b655ff54'],[1,'#722cff00']];
const whiteHeart=[[0,'#fffef9'],[.25,'#feffac'],[.51,'#eeff9c99'],[.84,'#ee95ff45'],[1,'#d875ff00']];

// A pair of tapering, wet ribbons grows out of the Quasar's luminous loop.
// A travelling highlight, an irregular rim and a lime seam share its spine.
function pour(ctx,pigment,reach,wind,offset,width,phase) {
  const count=52;
  ctx.fillStyle=pigment;
  ctx.beginPath();
  for(let i=0;i<=2*count+1;i++) {
    const side=i<=count?1:-1;
    const u=(side===1?i:2*count+1-i)/count;
    const a=wind*(u-.14*u*u);
    const wave=Math.sin(11*u-phase);
    const band=(.64+Math.sin(Math.PI*u)*.46+.12*wave)*(1-u**2.25);
    const r=reach*(.035+.965*u**1.16)+(offset+width*side)*band;
    const x=r*Math.cos(a),y=r*Math.sin(a);
    if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
  }
  ctx.closePath();ctx.fill();
}

function windingGel(ctx,unit,age,birth) {
  const {stretch,spin,flatten,horizon,pull}=birth;
  if(pull<=0||flatten>=1)return;
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  ctx.globalAlpha=pull*(1-flatten)*.88;
  glow(ctx,unit*(.26+.2*stretch),violetBloom);
  if(pull>.3) {
    ctx.globalAlpha=ease((pull-.3)/.7)*(1-stretch)*.91;
    glow(ctx,.108*unit,whiteHeart);
  }
  ctx.restore();
  if(stretch<=0)return;
  ctx.save();
  ctx.rotate(-.27);
  ctx.scale(1,.93-flatten*.60);
  ctx.rotate(-spin);
  ctx.globalAlpha=ease(stretch*7)*(1-flatten);
  const reach=unit*(.12+.27*stretch-.12*flatten);
  const wind=4.2+3.9*stretch;
  const thickness=unit*(.044+.012*Math.sin(3*stretch));
  for(let i=0;i<2;i++) {
    ctx.rotate(Math.PI);
    const phase=age*6+i*.63;
    const highlight=ctx.createRadialGradient(0,0,0,0,0,reach);
    highlight.addColorStop(0,'#ffffcd');highlight.addColorStop(.31,'#fee6ff');
    highlight.addColorStop(.49,'#eb85ff');highlight.addColorStop(.78,'#a75bff');highlight.addColorStop(1,'#da92ff35');
    const dx=Math.cos(spin)*reach,dy=Math.sin(spin)*reach;
    const seam=ctx.createLinearGradient(-dx,-dy,dx,dy);
    seam.addColorStop(0,'#efaaff');seam.addColorStop(.28,'#fdffc9');
    seam.addColorStop(.56,'#edff75');seam.addColorStop(.72,'#e298ff');seam.addColorStop(1,'#fff');
    const layer=(paint,offset,width)=>pour(ctx,paint,reach,wind,offset*thickness,width*thickness,phase);
    layer('#b24fff26',0,1.66);layer('#a559ff4a',0,1.26);
    layer('#7925c3',0,1);layer('#bb5bf8',.18,.82);
    layer(highlight,.33,.62);
    layer(seam,.21,.17);layer('#fffef3cf',.29,.061);
    layer('#ffc4ffb4',.87,.072);layer('#efbaff',-.91,.032);
    ctx.save();ctx.rotate(.17);
    pour(ctx,'#fac7ffba',reach*1.08,wind,-.77*thickness,.055*thickness,phase);
    ctx.restore();
    for(let n=0;n<18;n++) {
      const u=(n*.615+age*.51)%1;
      const a=wind*(u-.14*u*u)-.22;
      const r=reach*(.15+.93*u**1.16);
      ctx.fillStyle=n%3?'#ffc9ff':'#fffcc5';
      const x=r*Math.cos(a),y=r*Math.sin(a);
      const size=unit*(n%3 ? .006 : .015)*Math.sin(Math.PI*u);
      if(n%3)star(ctx,x,y,size);
      else {
        ctx.save();ctx.translate(x,y);
        ctx.globalCompositeOperation='lighter';
        glow(ctx,size*4,violetBloom);ctx.fillStyle='#fffeec';star(ctx,0,0,size*1.7);
        ctx.restore();
      }
    }
  }
  ctx.restore();
  ctx.save();
  ctx.globalAlpha=ease(stretch*3)*(1-horizon);
  glow(ctx,unit*(.054+.11*stretch),whiteHeart);
  ctx.restore();
}

function glow(ctx,r,stops) {
  const gradient=ctx.createRadialGradient(0,0,0,0,0,r);
  for(const [offset,color] of stops)gradient.addColorStop(offset,color);
  ctx.fillStyle=gradient;
  ctx.fillRect(-r,-r,r*2,r*2);
}

function star(ctx,x,y,r) {
  ctx.beginPath();ctx.moveTo(x,y-r);
  ctx.quadraticCurveTo(x,y,x+r*.7,y);ctx.quadraticCurveTo(x,y,x,y+r);
  ctx.quadraticCurveTo(x,y,x-r*.7,y);ctx.quadraticCurveTo(x,y,x,y-r);
  ctx.fill();
}

// Draw one half of the luminous disk behind the event horizon, then lens
// the near side across it. Each arc has an independent orbital velocity.
function belt(ctx,r,time,front) {
  ctx.save();ctx.scale(1,.31);
  ctx.beginPath();ctx.rect(-3*r,front?0:-3*r,6*r,3*r);ctx.clip();
  const g=ctx.createRadialGradient(0,0,0,0,0,r*2.9);
  for(const [at,color] of [[.28,'#ffbd2900'],[.37,'#fff18b'],[.42,'#fffcea'],[.47,'#ffa540'],[.59,'#ff5db9ab'],[.76,'#983cfe55'],[1,'#882cff00']])g.addColorStop(at,color);
  ctx.fillStyle=g;ctx.fillRect(-3*r,-3*r,6*r,6*r);
  for(let i=0;i<27;i++) {
    const a=2.4*i+time*(2.8-i*.05);
    ctx.strokeStyle=colors[i%5];ctx.lineWidth=r*(i%3===0?.054:.024);
    ctx.beginPath();ctx.arc(0,0,r*(1.12+.05*i),a,a+.7+.25*(i%6));ctx.stroke();
  }
  ctx.restore();
}

function disk(ctx,r,time,beltStrength=1) {
  if(r<.1)return;
  ctx.save();ctx.rotate(-.27+.06*Math.sin(time*1.9));
  glow(ctx,r*3.1,corona);
  ctx.globalAlpha=beltStrength;
  belt(ctx,r,time,false);
  ctx.globalAlpha=1;
  ctx.beginPath();ctx.arc(0,0,r,0,tau);
  ctx.save();ctx.clip();glow(ctx,r,core);ctx.restore();
  ctx.globalAlpha=beltStrength;
  for(let i=0;i<8;i++) {
    const a=2.4*i+time*(1+i*.36);
    ctx.beginPath();ctx.arc(0,0,r*(1.02+i*.026),a,a+1.6);
    ctx.strokeStyle=colors[i%5];ctx.lineWidth=r*(i? .018:.055);ctx.stroke();
  }
  belt(ctx,r,time,true);
  ctx.globalCompositeOperation='lighter';
  for(const sign of [-1,1]) {
    ctx.save();ctx.translate(sign*r*1.2,0);ctx.scale(1,.24);glow(ctx,.58*r,plasma);ctx.restore();
  }
  ctx.restore();
}

// Deterministic spirals. No particle pool, textures or per-frame DOM nodes.
function streaks(ctx,outer,inner,time,count,alpha,burst=false) {
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(let i=0;i<count;i++) {
    const t=burst?1-time:(time*(.34+.055*(i%7))+i*.618034)%1;
    const a=i*1.831+(burst?0:time*.39+2.6*t*t);
    const radius=inner+outer*(1-t*t)*(.54+.46*((i*17%43)/43));
    const x=radius*Math.cos(a),y=radius*Math.sin(a);
    const length=outer*(burst?.03:.07*t);
    const r=outer*(i%8?.005:.018)*(.6+.4*Math.sin(i+time*5));
    ctx.globalAlpha=alpha*(burst?1-time:Math.sin(Math.PI*t));
    ctx.strokeStyle=ctx.fillStyle=colors[i%5];
    if(i%8===0)star(ctx,x,y,r*1.7);
    else if(i%3!==0){ctx.beginPath();ctx.arc(x,y,r*1.4,0,tau);ctx.fill();}
    else {
      const turn=burst?0:.24;
      ctx.lineWidth=Math.max(.6,r);ctx.beginPath();
      ctx.moveTo(x,y);
      ctx.quadraticCurveTo((radius+length)*Math.cos(a-turn*.5),(radius+length)*Math.sin(a-turn*.5),
        (radius+length*1.8)*Math.cos(a-turn),(radius+length*1.8)*Math.sin(a-turn));
      ctx.stroke();
    }
  }
  ctx.restore();
}

// Build the mist and dust once. Rotate it beneath the type without allocating
// a full-screen texture or creating gradients for every wisp on each frame.
function makeNebula() {
  const sheet=document.createElement('canvas');
  sheet.width=sheet.height=640;
  const ctx=sheet.getContext('2d');
  ctx.translate(320,320);ctx.globalCompositeOperation='lighter';
  for(let i=0;i<180;i++) {
    const t=(i%60)/60;
    ctx.save();ctx.rotate(Math.floor(i/60)*tau/3-t*3.1);
    ctx.translate(59+205*t,10*Math.sin(i*3));
    ctx.scale(.55,1.8);
    ctx.globalAlpha=.085*Math.sin(Math.PI*t);
    glow(ctx,46+14*Math.sin(i),i%4?corona:plasma);
    ctx.restore();
  }
  for(let i=0;i<840;i++) {
    const t=(i*.382714)%1;
    const a=(i%3)*tau/3-t*3.1+.44*Math.sin(i*7.7);
    const r=51+t*243;
    ctx.fillStyle=colors[i%5];ctx.globalAlpha=(.4+.3*Math.cos(i))*Math.sin(Math.PI*t);
    const x=r*Math.cos(a),y=r*Math.sin(a);
    if(i%34===0)star(ctx,x,y,4+4*Math.sin(i));else ctx.fillRect(x,y,1.7,1.7);
  }
  return sheet;
}

export class Singularity {
  constructor(canvas) {
    this.canvas=canvas;
    this.point=new Vector3();
    this.origins=[];
  }

  merge(event) {
    // All Ultimates in the same shot feed a single, persistent destination.
    this.origins.push({x:event.x,z:event.z,height:event.radius,age:0});
  }

  clear() {
    this.origins.length=0;
    this.canvas.hidden=true;
    this.bounds=null;
  }

  draw(view,dt) {
    const visual=view.journeyVisual;
    if(!this.origins.length&&!visual)return;
    const reduced=visual?.reduced??view.aimMotionPreference?.matches;
    if(reduced&&!visual){this.canvas.hidden=true;return;}
    const canvas=this.canvas,w=window.innerWidth,h=window.innerHeight;
    const density=Math.min(window.devicePixelRatio||1,2,1600/Math.max(w,h));
    const width=Math.round(w*density),height=Math.round(h*density);
    if(!this.bounds||canvas.width!==width||canvas.height!==height||
        this.viewWidth!==view.viewWidth||this.viewHeight!==view.viewHeight) {
      this.bounds=view.host.getBoundingClientRect();
      this.viewWidth=view.viewWidth;this.viewHeight=view.viewHeight;
      canvas.width=width;canvas.height=height;
    }
    const ctx=this.ctx??=canvas.getContext('2d');
    if(canvas.hidden)canvas.hidden=false;
    ctx.setTransform(width/w,0,0,height/h,0,0);ctx.clearRect(0,0,w,h);
    const pulse=visual?.pulse,cover=reduced?1:pulse?.cover??0;
    const span=Math.hypot(w,h)*.54+4;
    const unit=Math.min(view.viewWidth,view.viewHeight*.61);
    const time=reduced?0:(this.origins[0]?.age??0)+(visual?.age??0)*.6;
    if(time>.6||visual)this.nebula??=makeNebula();
    if(!reduced) {
      for(const origin of this.origins)origin.age+=dt;
      // Concurrent or late additional holes converge on the first one.
      for(let i=Math.max(0,this.origins.length-1);i>=0;i--) {
        const origin=this.origins[i]??{age:3,x:0,z:.2,height:.66};
        const birth=quasarBirth(origin.age);
        const focus=visual?1:birth.focus;
        if(i>0&&focus===1){this.origins.splice(i,1);continue;}
        const anchor={x:origin.x*(1-focus),y:origin.height*(1-focus)+.66*focus,z:.2*focus+origin.z*(1-focus)};
        const p=this.point.set(anchor.x,anchor.y,anchor.z).applyMatrix4(view.arenaRoot.matrixWorld).project(view.camera);
        const x=this.bounds.left+(1+p.x)*view.viewWidth*.5;
        const y=this.bounds.top+(1-p.y)*view.viewHeight*.5;
        const surge=visual&&!visual.arriving?ease(visual.age/.82):0;
        const charge=ease((time-2.25)/1.8);
        const radius=visual?.arriving ? .052 : .08+charge*.014+surge*.027;
        const r=unit*radius*birth.horizon*(1+.04*Math.sin(time*6))*(i?1-ease((origin.age-1.91)/.29):1);
        ctx.save();ctx.translate(x+(w/2-x)*cover,y+(h/2-y)*cover);
        if(!visual&&birth.flatten<1)windingGel(ctx,unit,origin.age,birth);
        if(cover<1&&birth.horizon>0) {
          const scale=1-(pulse?.collapse??0);
          const reach=visual?.arriving ? .18 : .40+surge*.2+charge*.14;
          if(scale>0)streaks(ctx,unit*reach,r,time,90,birth.horizon*scale*(1-cover));
          disk(ctx,r*scale+span*cover,time,ease((birth.horizon-.48)/.52));
        }
        if(pulse?.flash>0) {
          ctx.save();ctx.globalAlpha=pulse.flash;
          glow(ctx,unit*.97,plasma);ctx.scale(1,.065);glow(ctx,unit*1.3,plasma);
          ctx.restore();
          ctx.save();ctx.globalAlpha=pulse.flash*.54;ctx.fillStyle='#fff9cd';ctx.fillRect(-w,-h,2*w,2*h);ctx.restore();
          ctx.fillStyle='#fff';star(ctx,0,0,unit*.36*pulse.flash);
          if(pulse.collapse===1)streaks(ctx,unit*.76,0,1-pulse.flash,58,1,true);
        }
        ctx.restore();
      }
    }
    if(cover>.04) {
      ctx.save();
      const p=this.point;
      const x=reduced?w/2:(this.bounds.left+(1+p.x)*view.viewWidth*.5)*(1-cover)+w/2*cover;
      const y=reduced?h/2:(this.bounds.top+(1-p.y)*view.viewHeight*.5)*(1-cover)+h/2*cover;
      ctx.translate(x,y);
      ctx.globalAlpha=ease((cover-.04)/.35);
      const radius=span*cover;
      glow(ctx,radius,cosmos);
      ctx.rotate(time*.24);ctx.globalCompositeOperation='lighter';
      ctx.drawImage(this.nebula,-radius,-radius,2*radius,2*radius);
      streaks(ctx,radius*.76,.06*unit*cover,time,116,.88*ctx.globalAlpha);
      ctx.restore();
    }
  }
}
