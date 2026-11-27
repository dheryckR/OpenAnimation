import { uid } from '../../shared/lib/id.js';

function loadImage(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = dataUrl;
  });
}

function canvasFromImage(img, w = img.width, h = img.height) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, w, h);
  return { canvas: c, ctx };
}

function getPixels(ctx, w, h) { return ctx.getImageData(0, 0, w, h); }
function luminance(r,g,b){ return 0.2126*r + 0.7152*g + 0.0722*b; }
function clamp(v,min,max){ return Math.max(min, Math.min(max,v)); }

export async function analyzeSketch(dataUrl) {
  if (!dataUrl) return { empty: true, coverage: 0, bounds: null, center: null, aspect: 1 };
  const img = await loadImage(dataUrl);
  const w = 320, h = Math.max(1, Math.round(img.height * (w / img.width)));
  const { ctx } = canvasFromImage(img, w, h);
  const { data } = getPixels(ctx, w, h);
  let minX=w, minY=h, maxX=0, maxY=0, count=0, sumX=0, sumY=0;
  for (let y=0; y<h; y++) for (let x=0; x<w; x++) {
    const i=(y*w+x)*4; const a=data[i+3]; const l=luminance(data[i],data[i+1],data[i+2]);
    if (a>20 && l < 245) { count++; sumX+=x; sumY+=y; if(x<minX)minX=x; if(y<minY)minY=y; if(x>maxX)maxX=x; if(y>maxY)maxY=y; }
  }
  if (!count) return { empty: true, coverage: 0, bounds: null, center: null, aspect: w/h };
  return { empty:false, coverage: count/(w*h), bounds:{x:minX/w,y:minY/h,w:(maxX-minX+1)/w,h:(maxY-minY+1)/h}, center:{x:sumX/count/w,y:sumY/count/h}, aspect:w/h, source:{w:img.width,h:img.height} };
}

export async function enhanceCharacter(dataUrl, options = {}) {
  const { lineDarken = 0.35, fillSoftness = 0.18, detailBoost = 0.25, preserveStyle = true } = options;
  if (!dataUrl) return null;
  const img = await loadImage(dataUrl);
  const w = img.width, h = img.height;
  const src = canvasFromImage(img, w, h);
  const srcData = getPixels(src.ctx, w, h);
  const out = src.ctx.createImageData(w, h);
  const d = srcData.data, o = out.data, copy = new Uint8ClampedArray(d);
  const at = (x,y,c)=> copy[((clamp(y,0,h-1)*w)+clamp(x,0,w-1))*4+c];
  for (let y=0; y<h; y++) for (let x=0; x<w; x++) {
    const i = (y*w+x)*4;
    const r=d[i], g=d[i+1], b=d[i+2], a=d[i+3];
    const l = luminance(r,g,b);
    const lx = luminance(at(x+1,y,0),at(x+1,y,1),at(x+1,y,2)) - luminance(at(x-1,y,0),at(x-1,y,1),at(x-1,y,2));
    const ly = luminance(at(x,y+1,0),at(x,y+1,1),at(x,y+1,2)) - luminance(at(x,y-1,0),at(x,y-1,1),at(x,y-1,2));
    const edge = Math.min(1, Math.sqrt(lx*lx+ly*ly)/80);
    const isLine = a>10 && (l < 210 || edge > 0.18);
    const inside = a>10 && l < 250;
    if (isLine) {
      const dark = 1 - lineDarken * (0.6 + edge*0.7);
      const sat = preserveStyle ? 1 : 1.05;
      o[i]=clamp(r*dark*sat,0,255); o[i+1]=clamp(g*dark,0,255); o[i+2]=clamp(b*dark,0,255); o[i+3]=Math.max(a,220);
    } else if (inside) {
      const shade = 1 - fillSoftness * ((y/h)*0.25);
      const detail = 1 + detailBoost * (edge*0.12);
      o[i]=clamp(r*shade*detail,0,255); o[i+1]=clamp(g*shade*detail,0,255); o[i+2]=clamp(b*shade*detail,0,255); o[i+3]=a;
    } else { o[i]=255; o[i+1]=255; o[i+2]=255; o[i+3]=255; }
  }
  src.ctx.putImageData(out,0,0);
  src.ctx.save(); src.ctx.globalAlpha=0.12; src.ctx.filter='blur(0.4px)'; src.ctx.drawImage(src.canvas,0,0); src.ctx.restore();
  return src.canvas.toDataURL('image/png');
}

function makeBone(name,parentId,x,y,length,rotation=0,group='body'){
  return { id:uid('bone'), name, parentId, x, y, length, rotation, group };
}

export async function generateRigFromSketch(dataUrl, { styleName='Original', turnAngle=0 } = {}) {
  const analysis = await analyzeSketch(dataUrl);
  const b = analysis.bounds || { x:0.25,y:0.1,w:0.5,h:0.8 };
  const cx = (b.x + b.w/2), top=b.y, h=b.h, w=b.w;
  const sx=(v)=>clamp(v,0.05,0.95), sy=(v)=>clamp(v,0.05,0.95);
  const sway = Math.sin((turnAngle*Math.PI)/180) * w * 0.08;
  const depthScale = 1 - Math.abs(Math.sin((turnAngle*Math.PI)/180))*0.08;
  const bones=[];
  const root=makeBone('Root',null,sx(cx),sy(top+h*0.95),h*0.1,0,'core'); bones.push(root);
  const hips=makeBone('Hips',root.id,sx(cx+sway*0.2),sy(top+h*0.62),h*0.12,0,'core'); bones.push(hips);
  const spine=makeBone('Spine',hips.id,sx(cx+sway*0.15),sy(top+h*0.50),h*0.12,0,'core'); bones.push(spine);
  const chest=makeBone('Chest',spine.id,sx(cx+sway*0.1),sy(top+h*0.38),h*0.12,0,'core'); bones.push(chest);
  const neck=makeBone('Neck',chest.id,sx(cx),sy(top+h*0.28),h*0.06,0,'head'); bones.push(neck);
  const head=makeBone('Head',neck.id,sx(cx-sway*0.05),sy(top+h*0.18),h*0.12,0,'head'); bones.push(head);
  const shoulderL=makeBone('Shoulder.L',chest.id,sx(cx-w*0.18*depthScale),sy(top+h*0.36),w*0.1,0,'armL'); bones.push(shoulderL);
  const armL=makeBone('Arm.L',shoulderL.id,sx(cx-w*0.30*depthScale),sy(top+h*0.44),h*0.14,0,'armL'); bones.push(armL);
  const handL=makeBone('Hand.L',armL.id,sx(cx-w*0.34*depthScale),sy(top+h*0.56),h*0.08,0,'armL'); bones.push(handL);
  const shoulderR=makeBone('Shoulder.R',chest.id,sx(cx+w*0.18*depthScale),sy(top+h*0.36),w*0.1,0,'armR'); bones.push(shoulderR);
  const armR=makeBone('Arm.R',shoulderR.id,sx(cx+w*0.30*depthScale),sy(top+h*0.44),h*0.14,0,'armR'); bones.push(armR);
  const handR=makeBone('Hand.R',armR.id,sx(cx+w*0.34*depthScale),sy(top+h*0.56),h*0.08,0,'armR'); bones.push(handR);
  const legL=makeBone('Leg.L',hips.id,sx(cx-w*0.10*depthScale),sy(top+h*0.74),h*0.16,0,'legL'); bones.push(legL);
  const footL=makeBone('Foot.L',legL.id,sx(cx-w*0.12*depthScale),sy(top+h*0.90),h*0.08,0,'legL'); bones.push(footL);
  const legR=makeBone('Leg.R',hips.id,sx(cx+w*0.10*depthScale),sy(top+h*0.74),h*0.16,0,'legR'); bones.push(legR);
  const footR=makeBone('Foot.R',legR.id,sx(cx+w*0.12*depthScale),sy(top+h*0.90),h*0.08,0,'legR'); bones.push(footR);
  return { id:uid('rig'), styleName, turnAngle, analysis, bones, controls: bones.map(b=>({boneId:b.id,name:b.name,type:b.name.includes('Hand')||b.name.includes('Foot')?'ik':'fk'})), meta:{generatedAt:new Date().toISOString(),version:1} };
}

function rotatePoint(x,y,cx,cy,deg){ const r=deg*Math.PI/180, cos=Math.cos(r), sin=Math.sin(r), dx=x-cx, dy=y-cy; return { x:cx + dx*cos - dy*0.35*sin, y:cy + dx*sin*0.15 + dy }; }

export async function renderRigOverlay(dataUrl, rig, { width=960, height=540 } = {}) {
  const canvas=document.createElement('canvas'); canvas.width=width; canvas.height=height;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#ffffff'; ctx.fillRect(0,0,width,height);
  if (dataUrl) { try { const img=await loadImage(dataUrl); ctx.drawImage(img,0,0,width,height); } catch {} }
  const byId=Object.fromEntries(rig.bones.map(b=>[b.id,b]));
  ctx.strokeStyle='rgba(56,132,255,0.95)'; ctx.lineWidth=3;
  for (const b of rig.bones) {
    if (!b.parentId || !byId[b.parentId]) continue;
    const p=byId[b.parentId];
    const a=rotatePoint(b.x*width,b.y*height,width/2,height/2,rig.turnAngle||0);
    const c=rotatePoint(p.x*width,p.y*height,width/2,height/2,rig.turnAngle||0);
    ctx.beginPath(); ctx.moveTo(c.x,c.y); ctx.lineTo(a.x,a.y); ctx.stroke();
  }
  for (const b of rig.bones) {
    const pt=rotatePoint(b.x*width,b.y*height,width/2,height/2,rig.turnAngle||0);
    ctx.fillStyle=b.group.startsWith('arm')||b.group.startsWith('leg') ? '#ff9f43' : '#35c759';
    ctx.beginPath(); ctx.arc(pt.x,pt.y,5,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle='#112'; ctx.lineWidth=1; ctx.stroke();
  }
  ctx.fillStyle='rgba(17,24,39,0.75)'; ctx.fillRect(12,12,280,28);
  ctx.fillStyle='#fff'; ctx.font='14px sans-serif';
  ctx.fillText(`Rig overlay • ${rig.styleName} • ${rig.turnAngle}°`, 20, 31);
  return canvas.toDataURL('image/png');
}

export async function generateTurnaround(dataUrl, rig, angles=[0,45,90,135,180,225,270,315]) {
  const frames=[];
  for (const angle of angles) {
    const r={ ...rig, turnAngle: angle, id: uid('rig'), bones: rig.bones.map(b=>({...b})) };
    frames.push({ angle, imageData: await renderRigOverlay(dataUrl, r), rig: r });
  }
  return { angles, frames, generatedAt: new Date().toISOString() };
}

export async function applyAnimationAssist(frames, { motionBoost=0.2 } = {}) {
  if (!frames?.length) return [];
  return frames.map((f,i)=>({ ...f, assist:{ smoothed:true, motionBoost, suggestedInbetween: i < frames.length-1 } }));
}
