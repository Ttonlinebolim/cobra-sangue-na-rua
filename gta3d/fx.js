import * as THREE from 'three';

export class FX {
  constructor(scene) {
    this.scene = scene;
    this.bursts = [];
    this.smokes = [];
    this.rain = null;
    this.snow = null;
    this.weather = 'clear';
  }
  burst(x, y, z) {
    const count = 28;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const vel = [];
    for (let i = 0; i < count; i++) {
      pos[i*3]=x; pos[i*3+1]=y; pos[i*3+2]=z;
      const a=Math.random()*Math.PI*2, u=Math.random()*2-1, r=Math.sqrt(1-u*u), sp=4+Math.random()*7;
      vel.push({vx:r*Math.cos(a)*sp, vy:u*sp*0.8+3, vz:r*Math.sin(a)*sp});
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos,3));
    const mat = new THREE.PointsMaterial({ color:0xffa24a, size:0.25, transparent:true, opacity:0.95, depthWrite:false });
    const pts = new THREE.Points(geo, mat);
    this.scene.add(pts);
    this.bursts.push({pts, vel, life:0.9, max:0.9});
    // flash
    const flash = new THREE.PointLight(0xffb060, 4, 30);
    flash.position.set(x,y,z);
    this.scene.add(flash);
    this.bursts.push({light:flash, life:0.18, max:0.18, kind:'light'});
  }
  setWeather(kind, quality='alto') {
    if (this.weather === kind) return;
    this.weather = kind;
    if (this.rain) { this.scene.remove(this.rain); this.rain=null; }
    if (this.snow) { this.scene.remove(this.snow); this.snow=null; }
    const count = kind==='rain'? (quality==='ultra'?2200:1400) : kind==='snow'? (quality==='ultra'?1400:900) : 0;
    if (!count) return;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count*3);
    const vel = [];
    for(let i=0;i<count;i++){
      pos[i*3]=(Math.random()-0.5)*260; pos[i*3+1]=Math.random()*45; pos[i*3+2]=(Math.random()-0.5)*260;
      vel.push(kind==='rain'? (8+Math.random()*10) : (0.8+Math.random()*1.2));
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos,3));
    const mat = new THREE.PointsMaterial({ color: kind==='rain'?0xaec6dd:0xffffff, size: kind==='rain'?0.08:0.12, transparent:true, opacity: kind==='rain'?0.55:0.8, depthWrite:false });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled=false;
    this.scene.add(pts);
    if(kind==='rain') this.rain={pts,vel}; else this.snow={pts,vel};
  }
  update(dt, player, weather){
    this.setWeather(weather);
    for (let i=this.bursts.length-1;i>=0;i--){
      const b=this.bursts[i];
      b.life -= dt;
      if(b.kind==='light'){
        b.light.intensity = Math.max(0, 4 * (b.life/b.max));
        if(b.life<=0){ this.scene.remove(b.light); this.bursts.splice(i,1); }
        continue;
      }
      const arr=b.pts.geometry.attributes.position.array;
      for(let j=0;j<b.vel.length;j++){
        const v=b.vel[j]; v.vy -= 9*dt;
        arr[j*3]+=v.vx*dt; arr[j*3+1]+=v.vy*dt; arr[j*3+2]+=v.vz*dt;
        if(arr[j*3+1]<0.05) arr[j*3+1]=0.05;
      }
      b.pts.geometry.attributes.position.needsUpdate=true;
      b.pts.material.opacity = Math.max(0, 0.95*(b.life/b.max));
      if(b.life<=0){ this.scene.remove(b.pts); b.pts.geometry.dispose(); b.pts.material.dispose(); this.bursts.splice(i,1); }
    }
    const cx=player?.x||0, cz=player?.z||0;
    if(this.rain){
      const a=this.rain.pts.geometry.attributes.position.array;
      for(let i=0;i<this.rain.vel.length;i++){
        a[i*3+1]-=this.rain.vel[i]*dt;
        a[i*3] += 1.2*dt;
        if(a[i*3+1]<0){ a[i*3+1]=35+Math.random()*10; a[i*3]=cx+(Math.random()-0.5)*260; a[i*3+2]=cz+(Math.random()-0.5)*260; }
        if(Math.abs(a[i*3]-cx)>140) a[i*3]=cx+(Math.random()-0.5)*260;
        if(Math.abs(a[i*3+2]-cz)>140) a[i*3+2]=cz+(Math.random()-0.5)*260;
      }
      this.rain.pts.geometry.attributes.position.needsUpdate=true;
    }
    if(this.snow){
      const a=this.snow.pts.geometry.attributes.position.array;
      for(let i=0;i<this.snow.vel.length;i++){
        a[i*3+1]-=this.snow.vel[i]*dt;
        a[i*3]+=Math.sin((a[i*3+1]+i)*0.2)*dt*0.6;
        if(a[i*3+1]<0){ a[i*3+1]=30+Math.random()*10; a[i*3]=cx+(Math.random()-0.5)*260; a[i*3+2]=cz+(Math.random()-0.5)*260; }
        if(Math.abs(a[i*3]-cx)>140) a[i*3]=cx+(Math.random()-0.5)*260;
        if(Math.abs(a[i*3+2]-cz)>140) a[i*3+2]=cz+(Math.random()-0.5)*260;
      }
      this.snow.pts.geometry.attributes.position.needsUpdate=true;
    }
  }
}
