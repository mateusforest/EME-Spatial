import * as THREE from 'three';

// Superfície ondulada do assento, com duas longarinas e travessas de madeira.
export function lounge(x,z,add) {
  const profile = [[-.93,.42],[-.55,.45],[-.12,.50],[.19,.43],[.38,.49],[.68,.70],[.92,.92]];
  for (let i=1;i<profile.length;i++) {
    const [za,ya]=profile[i-1], [zb,yb]=profile[i];
    const length=Math.hypot(zb-za,yb-ya), tilt=-Math.atan2(yb-ya,zb-za);
    for (const [dx,w,dy,h,color] of [[0,.66,.04,.053,'#ede5d7'],[-.35,.055,-.018,.083,'#aa7853'],[.35,.055,-.018,.083,'#aa7853']]) {
      const g=new THREE.BoxGeometry(w,h,length+.014);
      g.rotateX(tilt); g.translate(x+dx,(ya+yb)/2+dy,z+(za+zb)/2); add(g,color);
    }
  }
  for(const dx of [-.31,.31]) for(const dz of [-.59,.39]) {
    const leg=new THREE.BoxGeometry(.055,.27,.065);
    leg.translate(x+dx,.31,z+dz); add(leg,'#795e48');
  }
}

export function palmCrown(x,z,s,addLeaf,addTrunk,random) {
  const h=4.35*s;
  const profile=[[0,.22],[.32,.24],[1,.16],[3.7,.135],[4.12,.19],[4.35,.14]];
  const trunk=new THREE.LatheGeometry(profile.map(([y,r])=>new THREE.Vector2(r*s,y*s)),12);
  trunk.translate(x,0,z); addTrunk(trunk,'#90826b');
  for(let i=1;i<18;i++) {
    const band=new THREE.CylinderGeometry(.143*s,.158*s,.066*s,10);
    band.translate(x,(.75+i*.18)*s,z); addTrunk(band,'#83745e');
  }
  for(let i=0;i<18;i++) {
    const angle=i*2.39996+random()*.13, upright=i%3===0;
    const reach=(upright?1.55:2.32)*s, rise=(upright?1.75:1.00)*s;
    const pos=[], idx=[];
    function point(t,side=0,dip=0) {
      return [x+Math.cos(angle)*reach*t-Math.sin(angle)*side,h+rise*Math.sin(Math.PI*t*.95)-t*t*(upright?.02:.74)*s-dip,z+Math.sin(angle)*reach*t+Math.cos(angle)*side];
    }
    // A nervura e os folíolos compartilham uma única malha por folha.
    for(let k=0;k<19;k++) {
      const a=k/19,b=(k+1)/19, j=pos.length/3, rib=.022*s*(1-.75*a);
      pos.push(...point(a,-rib),...point(a,rib),...point(b,rib*.96),...point(b,-rib*.96));
      idx.push(j,j+1,j+2,j,j+2,j+3);
      if(k===0) continue;
      for(const side of [-1,1]) {
        const w=(.11+.38*Math.sin(Math.PI*a))*s, n=pos.length/3;
        pos.push(...point(a),...point(a+.05),...point(a+.14,side*w,.11*s+w*.34),...point(a+.064,side*w*.47,.046*s));
        idx.push(n,n+1,n+3,n+1,n+2,n+3);
      }
    }
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);
    g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(pos.length/3*2),2));g.computeVertexNormals();
    addLeaf(g,['#466342','#648149','#788b50','#526e44'][i%4]);
  }
}

// Ondulações periódicas com normais derivadas da mesma altura usada nas cáusticas.
export function poolMaps(canvasTex) {
  const tau=Math.PI*2;
  const height=(u,v)=>Math.sin(tau*(4*u+2*v)+1.7*Math.sin(tau*v))+.53*Math.sin(tau*(2*u-5*v)+1.3*Math.cos(tau*u));
  function map(normal) {
    return canvasTex(256,(ctx,n)=>{
      const im=ctx.createImageData(n,n);
      for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
        const u=x/n,v=y/n,h=height(u,v),i=(y*n+x)*4;
        if(normal) {
          const dx=(height(u+1/n,v)-h)*2.1,dy=(height(u,v+1/n)-h)*2.1, l=Math.hypot(dx,dy,1);
          im.data.set([(1-dx/l)*127.5,(1+dy/l)*127.5,(1+1/l)*127.5,255],i);
        } else {
          const light=3.7*h+15*Math.exp(-Math.abs(h-.48)*11);
          im.data.set([65+light,169+light*.7,173+light*.6,255],i);
        }
      }
      ctx.putImageData(im,0,0);
    },!normal);
  }
  return {map:map(false),normalMap:map(true)};
}
