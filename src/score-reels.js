// A score target is exact, while each visible decimal reel owns a continuous
// unwrapped position. New awards retarget the running reels without snapping.
export class ScoreReels {
  constructor() { this.reset(); }
  reset(value=0) {
    this.value=value;
    this.reels=String(value).split('').reverse().map(digit=>({position:Number(digit),target:Number(digit)}));
    this.pulse=0;this.gainIntensity=0;
  }
  set(value) {
    if(value===this.value) return;
    if(value<this.value) {this.reset(value);return;}
    const old=this.value;
    for(let place=0;place<String(value).length;place++) {
      const divisor=10**place;
      const before=Math.floor(old/divisor),after=Math.floor(value/divisor);
      const reel=this.reels[place]??{position:before%10,target:before%10};
      const delta=after-before;
      if(delta>0) {
        reel.target+=delta;
        if(reel.target-reel.position>20) {
          const digit=after%10;
          reel.target=Math.floor(reel.position/10)*10+digit+10;
          if(reel.target-reel.position<4) reel.target+=10;
        }
      }
      this.reels[place]=reel;
    }
    this.value=value;this.pulse=1;
    this.gainIntensity=Math.min(1,.48+Math.log2(Math.max(1,value-old))*.09);
  }
  tick(dt) {
    this.pulse=Math.max(0,this.pulse-dt*2.7);
    for(const reel of this.reels) {
      const distance=reel.target-reel.position;
      if(distance<=.0001) {reel.position=reel.target;continue;}
      reel.position+=Math.min(distance,Math.max(7,Math.min(40,distance*15))*dt);
    }
  }
  get moving() {return this.pulse>0 || this.reels.some(reel=>reel.position!==reel.target);}
}

export function createScoreOdometer(host) {
  const model=new ScoreReels(),columns=[];
  function sync() {
    while(columns.length>model.reels.length) columns.pop().wrapper.remove();
    while(columns.length<model.reels.length) {
      const wrapper=document.createElement('span'),track=document.createElement('span');
      wrapper.className='score-reel';track.className='score-reel-track';
      for(let digit=0;digit<12;digit++) {
        const glyph=document.createElement('span');glyph.textContent=String(digit%10);glyph.style.top=`${digit}em`;track.append(glyph);
      }
      wrapper.append(track);host.prepend(wrapper);columns.push({wrapper,track});
    }
    host.style.setProperty('--digits',Math.max(5,model.reels.length+(model.reels.length>=7?2:0)));
  }
  function draw() {
    for(let i=0;i<columns.length;i++) columns[i].track.style.transform=`translateY(${-model.reels[i].position%10}em)`;
    const flare=Math.sin(Math.PI*model.pulse)*model.gainIntensity;
    const bounce=flare*(model.reels.length>=7?.045:.19);
    host.style.transform=`skew(-10deg) scale(${1+bounce},${1-bounce*.34})`;
    host.style.setProperty('--score-spark',String(flare));
    host.style.setProperty('--score-spark-scale',String((model.reels.length>=7?.60:1)*(.35+flare)));
    host.style.setProperty('--score-spark-angle',`${(1-model.pulse)*38}deg`);
  }
  sync();draw();
  return {model,set(value){model.set(value);sync();draw();},update(dt){if(!model.moving)return;model.tick(dt);draw();}};
}
