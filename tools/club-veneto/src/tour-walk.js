// Navegação em primeira pessoa compartilhada entre as visitas carregadas sob demanda.
export function createWalk(T,surface,scene,camera,invalidate,{views,bounds,step,free,floorMax}){
  let walk=null;
  const ray=new T.Raycaster(), cursor=new T.Vector2();
  // A malha de circulação é criada uma vez com a folga dos colisores da mobília.
  const [x0,x1,z0,z1]=bounds;
  const columns=Math.ceil((x1-x0)/step)+1,rows=Math.ceil((z1-z0)/step)+1;
  const position=i=>[x0+i%columns*step,z0+Math.floor(i/columns)*step];
  const cells=Uint8Array.from({length:columns*rows},(_,i)=>free(...position(i)));
  function clearLine(a,b){
    const n=Math.max(1,Math.ceil(a.distanceTo(b)/.035));
    for(let i=1;i<=n;i++)if(!free(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n))return false;
    return true;
  }
  function route(from,to){
    if(!free(to.x,to.z))return [];
    if(clearLine(from,to))return [to];
    const point=i=>from.clone().set(x0+i%columns*step,from.y,z0+Math.floor(i/columns)*step);
    function nearest(p){
      let best=-1,dist=step*2.1;
      for(let i=0;i<cells.length;i++)if(cells[i]){
        const q=point(i),d=p.distanceTo(q);
        if(d<dist && clearLine(p,q)){best=i;dist=d;}
      }
      return best;
    }
    const start=nearest(from),end=nearest(to);
    if(start<0 || end<0)return [];
    const prev=new Int32Array(cells.length).fill(-1),queue=[start];prev[start]=start;
    for(let i=0;i<queue.length && prev[end]<0;i++){
      const current=queue[i];
      for(const next of [current-1,current+1,current-columns,current+columns]){
        if(!cells[next] || Math.abs(next%columns-current%columns)>1 || prev[next]>=0 || !clearLine(point(current),point(next)))continue;
        prev[next]=current;queue.push(next);
      }
    }
    if(prev[end]<0)return [];
    const path=[to];
    for(let i=end;i!==start;i=prev[i])path.push(point(i));
    path.push(point(start));path.reverse();
    const turns=[];let anchor=from;
    for(let i=0;i<path.length;i++){
      while(i+1<path.length && clearLine(anchor,path[i+1]))i++;
      anchor=path[i];turns.push(anchor);
    }
    return turns;
  }
  function nextLeg(path){
    const from=camera.position.clone(),to=path.shift();
    walk=to?{from,to,path,start:performance.now(),duration:matchMedia('(prefers-reduced-motion: reduce)').matches?1:Math.max(80,from.distanceTo(to)*480)}:null;
    invalidate();
  }
  function go(event) {
    const rect=surface.getBoundingClientRect();
    cursor.set((event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2);
    ray.setFromCamera(cursor,camera);
    const hit=ray.intersectObjects(scene.children,false)[0];
    if(!hit || hit.point.y>floorMax || hit.face.normal.y<.9)return;
    const from=camera.position.clone(), to=hit.point.clone();to.y=from.y;
    if(from.distanceTo(to)<.05)return;
    const path=route(from,to);
    if(path.length)nextLeg(path);
  }
  let down=null;
  let yaw=0,pitch=0,drag=null;
  const events=new AbortController(), opts={signal:events.signal};
  function aim(){camera.rotation.order='YXZ';camera.rotation.set(pitch,yaw,0,'YXZ');invalidate();}
  function room(index){walk=null;const [p,t,fov=65]=views[index];camera.fov=fov;camera.position.fromArray(p);camera.lookAt(...t);const e=new T.Euler().setFromQuaternion(camera.quaternion,'YXZ');pitch=e.x;yaw=e.y;aim();}
  surface.addEventListener('pointerdown',e=>{if(!e.isPrimary || e.button!==0)return;down=[e.clientX,e.clientY];drag=down;surface.setPointerCapture(e.pointerId);},opts);
  surface.addEventListener('pointermove',e=>{if(!drag)return;if(down && Math.hypot(e.clientX-down[0],e.clientY-down[1])<5)return;down=null;yaw-=(e.clientX-drag[0])*.005;pitch=T.MathUtils.clamp(pitch-(e.clientY-drag[1])*.004,-1.22,1.22);drag=[e.clientX,e.clientY];aim();},opts);
  surface.addEventListener('pointerup',e=>{if(down && Math.hypot(e.clientX-down[0],e.clientY-down[1])<5)go(e);down=null;drag=null;},opts);
  surface.addEventListener('lostpointercapture',()=>drag=null,opts);
  surface.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();yaw+=e.key==='ArrowLeft'?.12:e.key==='ArrowRight'?-.12:0;pitch=T.MathUtils.clamp(pitch+(e.key==='ArrowUp'?.1:e.key==='ArrowDown'?-.1:0),-1.22,1.22);aim();},opts);
  function update(){
      if(walk){const t=Math.min(1,(performance.now()-walk.start)/walk.duration);camera.position.lerpVectors(walk.from,walk.to,t*t*(3-2*t));if(t<1)invalidate();else nextLeg(walk.path);}
  }
  return {room,update,dispose:()=>events.abort()};
}
