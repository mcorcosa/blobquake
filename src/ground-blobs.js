import * as THREE from 'three';

const batchSize=64;

// Every shadow shares one shader and every colored pool uses the same radial
// texture. Batch their original transforms, colors and opacity, preserving the
// shadow-before-glow render order and additive light compositing.
export class GroundBlobEffects {
  constructor(scene,plane,shadowMaterial,glowMap,clippingPlanes) {
    this.scene=scene;this.plane=plane;this.shadowMaterial=shadowMaterial;
    this.glowMaterial=new THREE.MeshBasicMaterial({map:glowMap,color:'#ffffff',transparent:true,opacity:1,
      depthWrite:false,toneMapped:false,blending:THREE.AdditiveBlending,clippingPlanes});
    this.glowMaterial.onBeforeCompile=shader=>{
      shader.vertexShader='attribute float instanceGlowOpacity; varying float vGlowOpacity;\n'+shader.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\nvGlowOpacity=instanceGlowOpacity;');
      shader.fragmentShader='varying float vGlowOpacity;\n'+shader.fragmentShader
        .replace('vec4 diffuseColor = vec4( diffuse, opacity );','vec4 diffuseColor = vec4( diffuse, opacity * vGlowOpacity );');
    };
    this.glowMaterial.customProgramCacheKey=()=> 'blobquake-ground-glow-instances';
    this.batches=[];
    this.addBatch();
  }

  addBatch() {
    const shadow=new THREE.InstancedMesh(this.plane,this.shadowMaterial,batchSize);
    const geometry=this.plane.clone();
    const opacity=new THREE.InstancedBufferAttribute(new Float32Array(batchSize),1).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('instanceGlowOpacity',opacity);
    const glow=new THREE.InstancedMesh(geometry,this.glowMaterial,batchSize);
    glow.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(batchSize*3),3).setUsage(THREE.DynamicDrawUsage);
    shadow.renderOrder=-3;glow.renderOrder=-2;
    for(const mesh of [shadow,glow]) {
      mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    }
    this.scene.add(shadow,glow);
    const batch={shadow,glow,opacity};this.batches.push(batch);
    return batch;
  }

  setShaped(enabled) {
    this.glowMaterial.stencilWrite=enabled;
    this.glowMaterial.stencilRef=1;
    this.glowMaterial.stencilFunc=THREE.EqualStencilFunc;
    this.glowMaterial.stencilWriteMask=0;
  }

  sync(creatures) {
    let count=0;
    for(const {shadow,caustic} of creatures) {
      const batchIndex=Math.floor(count/batchSize),index=count%batchSize;
      const batch=this.batches[batchIndex]??this.addBatch();
      shadow.updateMatrix();caustic.updateMatrix();
      batch.shadow.setMatrixAt(index,shadow.matrix);
      batch.glow.setMatrixAt(index,caustic.matrix);
      batch.glow.setColorAt(index,caustic.material.color);
      batch.opacity.setX(index,caustic.material.opacity);
      count++;
    }
    for(const [i,batch] of this.batches.entries()) {
      const visible=Math.max(0,Math.min(batchSize,count-i*batchSize));
      for(const mesh of [batch.shadow,batch.glow]) {
        mesh.count=visible;mesh.visible=visible>0;
        if(visible) mesh.instanceMatrix.needsUpdate=true;
      }
      if(visible) {batch.glow.instanceColor.needsUpdate=true;batch.opacity.needsUpdate=true;}
    }
  }

  clear() {
    this.sync([]);
    // Keep one warm pair between runs. Additional batches follow the maximum
    // live population in the current run instead of accumulating forever.
    for(const {shadow,glow} of this.batches.splice(1)) {
      this.scene.remove(shadow,glow);shadow.dispose();glow.dispose();glow.geometry.dispose();
    }
  }
}
