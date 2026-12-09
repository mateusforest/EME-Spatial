// Entorno da torre em Balneário Rincão, como no render aéreo da Sonego: quadras com ruas, casas de um e dois
// pisos com telhado de barro, cinza ou metálico, alguns prédios de 4 a 9 andares (mais na primeira quadra da orla),
// árvores nos quintais, restinga na duna entre a ciclovia e a areia e coqueiros no calçadão.
// Tudo em instâncias: uma chamada de desenho por tipo de peça. Medidas e posições são ilustrativas.
import * as THREE from 'three';
import { mulberry } from './tower.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// grade das quadras: ruas perpendiculares à orla a cada 110 m (11 m de largura), paralelas a cada 85 m depois da 1ª quadra
export const QUADRA = { px: 110, rx: 11, ox: 60, pz: 85, rz: 10, oz: 75 };

const PAREDES = [0xefebe3, 0xe8dfcc, 0xd9d6cf, 0xc3d0da, 0xc8d6c2, 0xece0ae, 0xe6c3a8, 0xf3efe8, 0xd4c4ae];
const TELHAS = [0xa9512f, 0xb9643b, 0x8c3d2b, 0x6d7177, 0xa7abaf, 0x59636f, 0xb35a36];
// prédios do litoral: brancos, areias e cinzas claros (o azul e o verde saturados puxavam o olho para longe da torre)
const PREDIOS = [0xece8e0, 0xdcd6ca, 0xc9ccc9, 0xd9cfbd, 0xcfd6db, 0xe5dcc7];
const FOLHAS = [0x3f5a2c, 0x4d6a33, 0x36502a, 0x5b7038, 0x47612f];

// prisma do telhado de duas águas: base 1 x 1 em y = 0, cumeeira ao longo de x na altura 1
function prismaTelhado() {
  const v = [-0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 1, 0, -0.5, 1, 0, -0.5, 0, 0.5, 0.5, 0, 0.5];
  const idx = [0, 3, 2, 0, 2, 1, 4, 5, 2, 4, 2, 3, 0, 4, 3, 1, 2, 5, 0, 1, 5, 0, 5, 4];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx);
  const ng = g.toNonIndexed(); ng.computeVertexNormals(); return ng;
}

// janelas: escuras de dia, algumas acesas à noite (uLights), só nas faces verticais
function comJanelas(mat, uni) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCW; varying vec3 vCN; varying float vSeed;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 cw = modelMatrix * instanceMatrix * vec4(transformed,1.0); vCW = cw.xyz; vCN = normalize(mat3(modelMatrix * instanceMatrix) * objectNormal); vSeed = instanceMatrix[3].x*0.13 + instanceMatrix[3].z*0.71;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uLights; varying vec3 vCW; varying vec3 vCN; varying float vSeed;
      float h11(float n){ return fract(sin(n)*43758.5453); }
      float janela(out vec2 id){
        if (abs(vCN.y) > 0.5) { id = vec2(0.0); return 0.0; }
        vec2 c = vec2(dot(vCW.xz, normalize(vec2(-vCN.z, vCN.x))) / 3.1, vCW.y / 3.0);
        id = floor(c); vec2 f = fract(c);
        return step(0.28, f.x) * step(f.x, 0.72) * step(0.32, f.y) * step(f.y, 0.78) * step(0.9, vCW.y);
      }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 jid; float jw = janela(jid);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.16, 0.19), jw * 0.82);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (uLights > 0.01) {
        float on = step(0.68, h11(jid.x*17.1 + jid.y*31.7 + vSeed));
        totalEmissiveRadiance += vec3(1.0, 0.72, 0.42) * jw * on * uLights * 1.4;
      }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, 0.15, jw);`);
  };
}

// As palmeiras próximas usam folíolos individuais; as distantes mantêm a copa simples.
function coqueirosDoAcesso(group) {
  const plantas = [[-11.4, -0.9, 8.8, 0.4], [-12.3, 2.0, 7.4, 2.8],
    [-11.9, 5.0, 9.3, 1.6], [11.9, 2.7, 7.5, 4.2],
    [-14.5, -17.6, 12.8, 4.5], [25, -17.6, 13.5, 1.1]];
  const v = [], cores = [], indices = [];
  const cor = new THREE.Color();
  const aleatorio = mulberry(53);
  function folha(a, b, c, d, tom) {
    const i = v.length / 3;
    for (const p of [a, b, c, d]) v.push(...p);
    cor.setHex(tom);
    for (const luz of [0.62, 1.0, 0.75, 0.88]) cores.push(cor.r * luz, cor.g * luz, cor.b * luz);
    indices.push(i, i+1, i+2, i, i+2, i+3);
  }
  for (let k = 0; k < 18; k++) {
    const ang = k * 2.39996, dx = Math.cos(ang), dz = Math.sin(ang);
    const nivel = (k % 3) / 2, comp = 3.8 - nivel + aleatorio() * 0.5;
    function ponto(t, lado = 0, queda = 0) {
      const dist = comp * t;
      return [dx * dist - dz * lado, (3.8 + nivel * 3.3) * t - 5.5 * t*t - queda, dz * dist + dx * lado];
    }
    for (let j = 0; j < 20; j++) {
      const t = j / 20, fim = (j+1)/20;
      folha(ponto(t,-0.032), ponto(t,0.032), ponto(fim,0.025), ponto(fim,-0.025), 0x82924b);
      const largura = (0.15 + Math.sin(Math.PI * t) * 0.62) * (1 - 0.35 * nivel);
      for (const lado of [-1,1]) {
        const l = largura * lado;
        folha(ponto(t), ponto(t+0.026,l*0.48,0.045), ponto(t+0.11,l,largura*0.77),
          ponto(t+0.001,l*0.47,0.08), k % 3 === 0 ? 0x688441 : 0x476932);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(cores,3));
  g.setIndex(indices); g.computeVertexNormals();
  const copas = new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:0.87}),plantas.length);
  const casca = new THREE.CylinderGeometry(0.14,0.28,1,10,12).translate(0,0.5,0);
  const pos = casca.attributes.position;
  for (let i=0;i<pos.count;i++) pos.setX(i,pos.getX(i)+0.72*pos.getY(i)**2);
  casca.computeVertexNormals();
  const troncos = new THREE.InstancedMesh(casca,new THREE.MeshStandardMaterial({color:0x857460,roughness:1}),plantas.length);
  const obj = new THREE.Object3D();
  plantas.forEach(([x,z,h,ang],i) => {
    obj.position.set(x,0,z); obj.scale.set(1,h,1); obj.rotation.y=ang; obj.updateMatrix(); troncos.setMatrixAt(i,obj.matrix);
    obj.position.set(x+0.72*Math.cos(ang),h,z-0.72*Math.sin(ang)); obj.scale.setScalar(h/10); obj.updateMatrix(); copas.setMatrixAt(i,obj.matrix);
  });
  for (const mesh of [copas,troncos]) {mesh.castShadow=true; mesh.receiveShadow=true; group.add(mesh);}
}

// Silhuetas de veículos estacionados, dimensionadas em metros. Todas as peças de
// cada acabamento são reunidas antes de instanciar os carros ao longo do meio-fio.
function carrosNaAvenida(group) {
  const vagas = [[-31,0x576069],[-15,0xc1b9ad],[17,0x53636b],[35,0xafa99b]];
  const pecas = { pintura:[], vidro:[], pneu:[], roda:[], farol:[], lanterna:[] };
  function bloco(tipo,x,y,z,l,h,d) {
    pecas[tipo].push(new THREE.BoxGeometry(l,h,d).translate(x,y,z).toNonIndexed());
  }
  function perfil(tipo, secoes) {
    const pontos = [], indices = [];
    for (const [x,base,topo,largura,ombro] of secoes) {
      pontos.push(x,base,-largura, x,topo,-ombro, x,topo,ombro, x,base,largura);
    }
    for (let k=0;k<secoes.length-1;k++) for (let j=0;j<4;j++) {
      const a=4*k+j,b=4*k+(j+1)%4;
      indices.push(a,b,a+4,b,b+4,a+4);
    }
    const fim=4*(secoes.length-1);
    indices.push(0,2,1,0,3,2,fim,fim+1,fim+2,fim,fim+2,fim+3);
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pontos,3));
    g.setIndex(indices);
    const faces=g.toNonIndexed(); faces.computeVertexNormals(); pecas[tipo].push(faces);
  }
  perfil('pintura',[[-2.22,.36,.78,.80,.77],[-1.75,.29,.98,.92,.88],[-.98,.29,1.02,.94,.88],[1.12,.29,1.01,.94,.86],[1.85,.34,.93,.89,.81],[2.19,.39,.80,.81,.78]]);
  perfil('vidro',[[-1.25,.96,1.01,.85,.81],[-.72,1,1.53,.86,.68],[.42,1,1.54,.85,.69],[1.22,.98,1.02,.82,.77]]);
  bloco('pintura',-.14,1.54,0,1.18,.055,1.39);
  for (const lado of [-1,1]) {
    bloco('pneu',-.1,1.25,lado*.77,.072,.47,.06);
    bloco('pintura',.7,1.12,lado*.95,.23,.11,.20);
    bloco('farol',2.16,.72,lado*.6,.06,.12,.31);
    bloco('lanterna',-2.21,.7,lado*.61,.06,.115,.28);
    for (const x of [-1.4,1.37]) {
      pecas.pneu.push(new THREE.CylinderGeometry(.34,.34,.20,16).rotateX(Math.PI/2).translate(x,.38,lado*.87).toNonIndexed());
      pecas.roda.push(new THREE.CylinderGeometry(.21,.21,.025,12).rotateX(Math.PI/2).translate(x,.38,lado*.977).toNonIndexed());
    }
  }
  const tons={pintura:0xffffff,vidro:0x273744,pneu:0x232426,roda:0xa3a3a0,farol:0xd2d7ce,lanterna:0x933c35};
  for (const [tipo,geos] of Object.entries(pecas)) {
    for (const g of geos) g.deleteAttribute('uv');
    const metal = ['pintura','roda','vidro'].includes(tipo);
    const m = new THREE.MeshStandardMaterial({color:tons[tipo],roughness:metal?0.26:0.78,metalness:metal?0.54:0,side:THREE.DoubleSide});
    const mesh = new THREE.InstancedMesh(mergeGeometries(geos),m,vagas.length);
    vagas.forEach(([x,cor],i)=>{
      mesh.setMatrixAt(i,new THREE.Matrix4().makeScale(1+(i%2)*.06,1+(i%2)*.08,1).setPosition(x,.02,-6.74));
      if(tipo==='pintura') mesh.setColorAt(i,new THREE.Color(cor));
    });
    mesh.castShadow=true; mesh.receiveShadow=true; group.add(mesh);
    for (const g of geos) g.dispose();
  }
}

export function makeCity({ leve = false, alturaDuna = () => 0 } = {}) {
  const r = mulberry(11);
  const X = leve ? 760 : 1150, Z = leve ? 560 : 900;
  const casas = [], telhados = [], predios = [], arvores = [];
  const cor = (lista) => lista[Math.floor(r() * lista.length)];
  const { px, rx, ox, pz, rz, oz } = QUADRA;

  // percorre as quadras: x de rua a rua, z da 1ª quadra (calçada da avenida até a 1ª paralela) para trás
  for (let bx = -Math.ceil(X / px); bx * px - ox < X; bx++) {
    const x0 = bx * px - ox + rx, x1 = x0 + px - rx; // quadra de x0 a x1
    const faixasZ = [[0.6, oz]];
    for (let z = oz + rz; z < Z; z += pz) faixasZ.push([z, z + pz - rz]);
    faixasZ.forEach(([z0, z1], iz) => {
      const orla = iz === 0, longe = Math.hypot((x0 + x1) / 2, (z0 + z1) / 2);
      if (!leve && longe > 700 && r() < 0.35) return; // ao longe, quadras mais ralas
      // a quadra da torre fica livre (torre, lazer e vizinhos imediatos)
      if (orla && x1 > -55 && x0 < 55) return;
      const meio = (z0 + z1) / 2;
      for (const [za, zb] of [[z0, meio], [meio, z1]]) { // duas fileiras de lotes, de costas uma para a outra
        let x = x0 + 1;
        while (x < x1 - 8) {
          const predio = r() < (orla && za === z0 ? 0.3 : 0.06);
          const lw = predio ? 18 + r() * 10 : 11 + r() * 5;
          if (x + lw > x1) break;
          const cx = x + lw / 2, frente = za === z0; // fileira da frente olha para a rua de baixo (z menor)
          if (r() < 0.08) { x += lw; continue; } // terreno vazio
          if (predio) {
            const w = lw - 3, d = Math.min(zb - za - 4, 14 + r() * 8), h = (4 + Math.floor(r() * (orla ? 6 : 3))) * 3;
            const cz = frente ? za + 3 + d / 2 : zb - 3 - d / 2;
            predios.push({ x: cx, z: cz, w, d, h, c: cor(PREDIOS) });
          } else {
            const w = lw - 2.5 - r() * 2, d = 8 + r() * 5, h = r() < 0.45 ? 6.2 : 3.2;
            const cz = frente ? za + 4 + r() * 3 + d / 2 : zb - 4 - r() * 3 - d / 2;
            casas.push({ x: cx, z: cz, w, d, h, c: cor(PAREDES) });
            const sentido = r() < 0.5, th = 1.3 + r() * 1.1;
            telhados.push({ x: cx, z: cz, y: h, w: (sentido ? w : d) + 0.8, d: (sentido ? d : w) + 0.8, h: th, rot: sentido ? 0 : Math.PI / 2, c: cor(TELHAS) });
            if (r() < 0.55) { // árvore no quintal, do lado dos fundos
              const tz = frente ? Math.min(zb - 2, cz + d / 2 + 3) : Math.max(za + 2, cz - d / 2 - 3);
              arvores.push({ x: cx + (r() - 0.5) * w * 0.7, z: tz, s: 1.8 + r() * 1.8 });
            }
          }
          x += lw;
        }
      }
    });
  }

  // Vizinhos baixos e jardins nos lotes laterais da quadra, livres do acesso à torre.
  // Volumes ilustrativos; aproveitam as mesmas instâncias do restante do bairro.
  const jardim = mulberry(132);
  for (const lado of [-1,1]) {
    for (const [afastamento, recuo, largura] of [[22,10,10],[39,13,12],[26,35,11]]) {
      const cx = lado*afastamento;
      casas.push({x:cx,z:recuo,w:largura,d:8.6,h:3.2,c:0xc6bcb0});
      telhados.push({x:cx,z:recuo,y:3.19,w:largura+0.85,d:9.35,h:1.5,rot:0,c:0x70665c});
      arvores.push({x:cx+lado*(largura/2+1.3),z:recuo-3,s:2.9+jardim()});
    }
    for (let j=0;j<8;j++) arvores.push({x:lado*(13+jardim()*5),z:9+j*3.1,s:2.5+jardim()*2.1});
  }

  const group = new THREE.Group();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
  const uni = { uLights: { value: 0 } };

  // corpos das casas e dos prédios (mesma malha de caixa, mesmo material com janelas)
  const caixa = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const matParede = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 }); comJanelas(matParede, uni);
  const corpos = [...casas, ...predios];
  const corpo = new THREE.InstancedMesh(caixa, matParede, corpos.length);
  corpos.forEach((b, i) => { m4.compose(new THREE.Vector3(b.x, 0, b.z), q.identity(), new THREE.Vector3(b.w, b.h, b.d)); corpo.setMatrixAt(i, m4); corpo.setColorAt(i, c.set(b.c)); });
  corpo.castShadow = true; corpo.receiveShadow = true; group.add(corpo);

  // telhados
  const matTelha = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
  const telha = new THREE.InstancedMesh(prismaTelhado(), matTelha, telhados.length);
  telhados.forEach((t, i) => { q.setFromEuler(e.set(0, t.rot, 0)); m4.compose(new THREE.Vector3(t.x, t.y, t.z), q, new THREE.Vector3(t.w, t.h, t.d)); telha.setMatrixAt(i, m4); telha.setColorAt(i, c.set(t.c)); });
  telha.castShadow = true; telha.receiveShadow = true; group.add(telha);

  // platibanda e caixa d'água em cima dos prédios
  const topo = new THREE.InstancedMesh(caixa, new THREE.MeshStandardMaterial({ color: 0xbdb8ae, roughness: 0.9 }), predios.length);
  predios.forEach((p, i) => { m4.compose(new THREE.Vector3(p.x + p.w * 0.15, p.h, p.z), q.identity(), new THREE.Vector3(p.w * 0.35, 2.4, p.d * 0.4)); topo.setMatrixAt(i, m4); });
  topo.castShadow = true; group.add(topo);

  // restinga: moitas baixas na duna entre a ciclovia e a areia
  // em manchas, como cresce de verdade: um núcleo cheio e tufos soltos em volta, com claros de areia entre elas
  const moitas = [];
  for (let i = 0; i < (leve ? 160 : 380); i++) {
    const cx = (r() - 0.5) * X * 2, cz = -21 - r() * 22, raio = 1.5 + r() * 3.5, n = 3 + Math.floor(r() * 7);
    for (let k = 0; k < n; k++) {
      const a = r() * Math.PI * 2, d = raio * Math.sqrt(r()), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d * 0.7;
      if ((Math.abs(x) < 4 && z > -30) || z > -19.5) continue;
      moitas.push({ x, z, y: alturaDuna(x, z), s: (0.5 + r() * 0.8) * (1 - 0.45 * d / raio), seca: r() < 0.25 });
    }
  }
  // árvores de rua ao longo das paralelas
  for (let x = -X; x < X; x += 14 + r() * 10) if (r() < 0.5) arvores.push({ x, z: oz + 2 + r() * 2, s: 1.6 + r() * 1.4 });

  const folhaGeo = new THREE.IcosahedronGeometry(1, 1);
  const matFolha = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true });
  const pertoDaTorre = a => Math.abs(a.x)<55 && a.z<65;
  const quantidadeCopas = arvores.length + 6 * arvores.filter(pertoDaTorre).length;
  const copas = new THREE.InstancedMesh(folhaGeo, matFolha, quantidadeCopas);
  let indiceCopa = arvores.length;
  const troncoGeo = new THREE.CylinderGeometry(0.16, 0.24, 1, 5).translate(0, 0.5, 0);
  const tronco = new THREE.InstancedMesh(troncoGeo, new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 1 }), arvores.length);
  arvores.forEach((a, i) => {
    const ht = 1.6 + a.s * 0.5;
    m4.compose(new THREE.Vector3(a.x, 0, a.z), q.identity(), new THREE.Vector3(1, ht, 1)); tronco.setMatrixAt(i, m4);
    q.setFromEuler(e.set(0, r() * 6, 0));
    m4.compose(new THREE.Vector3(a.x, ht + a.s * 0.7, a.z), q, new THREE.Vector3(a.s, a.s * 0.85, a.s)); copas.setMatrixAt(i, m4);
    copas.setColorAt(i, c.set(cor(FOLHAS)).multiplyScalar(0.85 + r() * 0.3));
    if (pertoDaTorre(a)) {
      for (let ramo=0; ramo<6; ramo++) {
        const angulo = ramo*2.4 + jardim()*0.45, raio=a.s*(0.56+jardim()*0.2);
        const escala=a.s*(0.47+jardim()*0.22);
        m4.compose(new THREE.Vector3(a.x+Math.cos(angulo)*raio,ht+a.s*(0.61+jardim()*0.61),a.z+Math.sin(angulo)*raio),
          q,new THREE.Vector3(escala,escala*0.94,escala));
        copas.setMatrixAt(indiceCopa,m4);
        copas.setColorAt(indiceCopa++,c.set(FOLHAS[ramo%FOLHAS.length]).multiplyScalar(0.89+jardim()*0.26));
      }
    }
  });
  copas.castShadow = true; copas.receiveShadow = true; tronco.castShadow = true; group.add(copas, tronco);

  // Lâminas arqueadas: a areia continua visível nos intervalos do tufo.
  const laminas = [];
  for (let j=0; j<42; j++) {
    const angulo = j*2.4, dx=Math.cos(angulo), dz=Math.sin(angulo);
    const altura=0.26+jardim()*0.44, alcance=0.27+jardim()*0.52;
    const x=(jardim()-0.5)*0.5, z=(jardim()-0.5)*0.5, largura=0.025+jardim()*0.03;
    const base=[x,0,z], ladoA=[x+dx*alcance*.43-dz*largura,altura,z+dz*alcance*.43+dx*largura];
    const ladoB=[x+dx*alcance*.43+dz*largura,altura*.94,z+dz*alcance*.43-dx*largura];
    const ponta=[x+dx*alcance,altura*.66,z+dz*alcance];
    laminas.push(...base,...ladoA,...ladoB,...ladoB,...ladoA,...ponta);
  }
  const tufoGeo = new THREE.BufferGeometry();
  tufoGeo.setAttribute('position',new THREE.Float32BufferAttribute(laminas,3));
  tufoGeo.computeVertexNormals();
  const tufo = new THREE.InstancedMesh(tufoGeo, new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.92,side:THREE.DoubleSide}),moitas.length);
  moitas.forEach((m, i) => {
    q.setFromEuler(e.set(0, r() * 6.3, 0));
    m4.compose(new THREE.Vector3(m.x, m.y - 0.05, m.z), q, new THREE.Vector3(m.s * (1 + r() * 0.6), m.s * (0.7 + r() * 0.5), m.s * (1 + r() * 0.6))); tufo.setMatrixAt(i, m4);
    // verde-oliva da restinga; um quarto mais seco, palha
    if (m.seca) tufo.setColorAt(i, c.setRGB(0.52 + r() * 0.1, 0.47 + r() * 0.08, 0.28 + r() * 0.06));
    else tufo.setColorAt(i, c.setRGB(0.22 + r() * 0.12, 0.33 + r() * 0.1, 0.13 + r() * 0.06));
  });
  tufo.castShadow = true; tufo.receiveShadow = true; group.add(tufo);

  // coqueiros no calçadão da praia, entre os postes
  const nCoq = Math.floor((leve ? 1400 : 2100) / 30);
  const caule = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.22, 1, 6).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x8a7a64, roughness: 1 }), nCoq);
  // copa: oito folhas compridas saindo do topo e caindo nas pontas
  const folhas = [];
  for (let k = 0; k < 8; k++) {
    const f = new THREE.PlaneGeometry(3.2, 0.55, 4, 1).rotateX(-Math.PI / 2).translate(1.6, 0, 0);
    const pf = f.attributes.position, sobe = 0.5 + 0.15 * (k % 2);
    for (let i = 0; i < pf.count; i++) { const x = pf.getX(i); pf.setY(i, sobe * x - 0.32 * x * x); }
    f.rotateY((k / 8) * Math.PI * 2 + 0.2 * (k % 3));
    folhas.push(f);
  }
  const coroaGeo = mergeGeometries(folhas); coroaGeo.computeVertexNormals();
  const coroa = new THREE.InstancedMesh(coroaGeo, new THREE.MeshStandardMaterial({ color: 0x4f6e30, roughness: 0.9, side: THREE.DoubleSide }), nCoq);
  let usados = 0;
  for (let i = 0; i < nCoq; i++) {
    const x = -(leve ? 700 : 1050) + 15 + i * 30, h = 7 + r() * 3;
    if (Math.abs(x) < 32) continue;
    m4.compose(new THREE.Vector3(x, 0, -17.6), q.identity(), new THREE.Vector3(1, h, 1)); caule.setMatrixAt(usados, m4);
    q.setFromEuler(e.set(0, r() * 6, 0));
    m4.compose(new THREE.Vector3(x, h + 0.2, -17.6), q, new THREE.Vector3(1, 1, 1)); coroa.setMatrixAt(usados++, m4);
  }
  caule.count = coroa.count = usados;
  coqueirosDoAcesso(group);
  carrosNaAvenida(group);
  caule.castShadow = true; coroa.castShadow = true; group.add(caule, coroa);

  return {
    mesh: group,
    instalarOrla(bairro) {
      // A primeira quadra tem contornos próprios. O modelo leve segue visível até o GLB estar pronto.
      const oculto = new THREE.Matrix4().makeScale(0, 0, 0);
      for (const [malha, lotes] of [[corpo, corpos], [telha, telhados], [topo, predios]]) {
        lotes.forEach(({x,z}, i) => {
          if (Math.abs(x) < 171 && z > -10 && z < 78) malha.setMatrixAt(i, oculto);
        });
        malha.instanceMatrix.needsUpdate = true;
      }
      bairro.name = 'Entorno da avenida';
      // GLB em leste/cima/sul. O mar fica em -z na torre, rumo 137° no mapa de implantação.
      bairro.rotation.y = THREE.MathUtils.degToRad(137);
      bairro.traverse(o => { if (o.isMesh) { o.castShadow = !o.material.transparent; o.receiveShadow = true; } });
      group.add(bairro);
    },
    setNight(v) {
      uni.uLights.value = v;
      const k = 1 - v * 0.55;
      matParede.color.setScalar(k); matTelha.color.setScalar(k); matFolha.color.setScalar(k);
    },
    update() {},
  };
}
