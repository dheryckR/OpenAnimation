import { useEffect, useMemo, useRef, useState } from 'react';
import { createInitialStoryboard, createPanel, createScene } from '../modules/storyboard/model.js';
import { createInitialAnimation, createFrame, createLayer } from '../modules/animation/model.js';
import { createInitialRig, createBone } from '../modules/rigging/model.js';
import { createInitialCompositing } from '../modules/compositing/model.js';
import { createInitialPipeline } from '../modules/pipeline/model.js';
import { analyzeSketch, enhanceCharacter, generateRigFromSketch, generateTurnaround, renderRigOverlay, applyAnimationAssist } from '../modules/ai/engine.js';
import { uid } from '../shared/lib/id.js';

const MODES = ['Storyboard', 'Animation', 'Rigging', 'Compositing', 'Pipeline'];
const TOOLS = [{id:'brush',label:'Brush'},{id:'eraser',label:'Eraser'},{id:'line',label:'Line'},{id:'rect',label:'Rect'},{id:'ellipse',label:'Ellipse'}];
const W = 960, H = 540;

const dataSize = (d) => d ? `${Math.round((d.length*3)/4/1024)} KB` : 'empty';

export default function App() {
  const canvasRef = useRef(null), ctxRef = useRef(null), drawRef = useRef(false), lastRef = useRef(null), shapeStartRef = useRef(null), snapRef = useRef(null), playRef = useRef(null), stateRef = useRef();
  const [mode, setMode] = useState('Storyboard');
  const [tool, setTool] = useState('brush');
  const [brushSize, setBrushSize] = useState(5);
  const [color, setColor] = useState('#1b2430');
  const [onionSkin, setOnionSkin] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [storyboard, setStoryboard] = useState(createInitialStoryboard);
  const [animation, setAnimation] = useState(createInitialAnimation);
  const [rig, setRig] = useState(createInitialRig);
  const [comp, setComp] = useState(createInitialCompositing);
  const [pipeline, setPipeline] = useState(createInitialPipeline);
  const [ai, setAi] = useState({ busy:false, status:'Ready', report:null, styleName:'Original style', showOverlay:true, turnAngle:0, selectedTurnaround:0 });
  const [chatMessages, setChatMessages] = useState([{ id: uid('msg'), role: 'assistant', text: 'Hi! I can analyze sketches, enhance characters, generate rigs, create 360° turnarounds, and assist animation. Type a request or use "help".' }]);
  const [chatInput, setChatInput] = useState('');
  const chatEndRef = useRef(null);

  stateRef.current = { mode, storyboard, animation, rig, isPlaying, ai, onionSkin };

  const activeScene = storyboard.scenes.find(s => s.id === storyboard.activeSceneId) || storyboard.scenes[0];
  const activePanel = activeScene?.panels.find(p => p.id === activeScene.activePanelId) || activeScene?.panels[0];
  const activeLayer = animation.layers.find(l => l.id === animation.activeLayerId) || animation.layers[0];
  const activeFrame = activeLayer?.frames.find(f => f.index === animation.currentFrame) || null;
  const activeImage = useMemo(() => mode === 'Animation' ? (activeFrame?.imageData || null) : (activePanel?.imageData || null), [mode, activeFrame, activePanel]);

  const getCtx = () => ctxRef.current;
  const getCanvas = () => canvasRef.current;
  const clearCanvas = (ctx=getCtx()) => { if(!ctx) return; ctx.save(); ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height); ctx.restore(); ctx.fillStyle='#fff'; ctx.fillRect(0,0,W,H); };
  const drawImage = (dataUrl, alpha=1) => new Promise(resolve => { const ctx=getCtx(); if(!ctx||!dataUrl) return resolve(); const img=new Image(); img.onload=()=>{ctx.save(); ctx.globalAlpha=alpha; ctx.drawImage(img,0,0,W,H); ctx.restore(); resolve();}; img.onerror=()=>resolve(); img.src=dataUrl; });

  const getActiveImageData = (s=stateRef.current) => {
    if (s.mode === 'Animation') { const l=s.animation.layers.find(x=>x.id===s.animation.activeLayerId); return l?.frames.find(f=>f.index===s.animation.currentFrame)?.imageData || null; }
    const sc=s.storyboard.scenes.find(x=>x.id===s.storyboard.activeSceneId); return sc?.panels.find(p=>p.id===sc.activePanelId)?.imageData || null;
  };

  const renderCanvas = async ({ includeOnion=true, sourceState=stateRef.current, imageOverride } = {}) => {
    const ctx=getCtx(); if(!ctx) return; clearCanvas(ctx); const s=sourceState;
    if (s.mode==='Animation' && includeOnion && s.onionSkin) {
      const l=s.animation.layers.find(x=>x.id===s.animation.activeLayerId);
      const prev=l?.frames.find(f=>f.index===s.animation.currentFrame-1);
      const next=l?.frames.find(f=>f.index===s.animation.currentFrame+1);
      if(prev?.imageData) await drawImage(prev.imageData,0.18);
      if(next?.imageData) await drawImage(next.imageData,0.12);
    }
    const img = imageOverride !== undefined ? imageOverride : getActiveImageData(s);
    if (img) await drawImage(img,1);
    if (s.mode==='Rigging' && s.ai.showOverlay && s.rig?.generated) {
      try { const overlay = await renderRigOverlay(img, { ...s.rig.generated, turnAngle: s.ai.turnAngle }, { width:W, height:H }); clearCanvas(ctx); await drawImage(overlay, 1); } catch {}
    }
  };

  const captureCleanDataUrl = async () => {
    const s=stateRef.current; const overlayed = s.mode==='Rigging' && s.ai.showOverlay && s.rig?.generated;
    const hadOnion = s.mode==='Animation' && s.onionSkin;
    if (hadOnion || overlayed) await renderCanvas({ includeOnion:false, sourceState:{...s, ai:{...s.ai, showOverlay:false}} });
    const dataUrl = getCanvas()?.toDataURL('image/png') || null;
    if (hadOnion || overlayed) await renderCanvas({ includeOnion:true, sourceState:s });
    return dataUrl;
  };

  const saveDrawing = async () => {
    const s=stateRef.current; if(!getCanvas()) return null;
    const dataUrl = await captureCleanDataUrl();
    if (s.mode === 'Animation') {
      setAnimation(prev => ({...prev, layers: prev.layers.map(l => {
        if (l.id !== prev.activeLayerId) return l;
        const has = l.frames.some(f => f.index === prev.currentFrame);
        const frames = has ? l.frames.map(f => f.index===prev.currentFrame ? {...f, imageData:dataUrl} : f) : [...l.frames, {...createFrame(prev.currentFrame), imageData:dataUrl}].sort((a,b)=>a.index-b.index);
        return {...l, frames};
      })}));
    } else {
      setStoryboard(prev => ({...prev, scenes: prev.scenes.map(sc => sc.id!==prev.activeSceneId ? sc : ({...sc, panels: sc.panels.map(p => p.id===sc.activePanelId ? {...p, imageData:dataUrl} : p)}))}));
    }
    return dataUrl;
  };

  useEffect(() => {
    const canvas=getCanvas(); if(!canvas) return;
    const dpr=Math.max(window.devicePixelRatio||1,1);
    canvas.width=Math.floor(W*dpr); canvas.height=Math.floor(H*dpr);
    canvas.style.width=`${W}px`; canvas.style.height=`${H}px`;
    const ctx=canvas.getContext('2d'); ctx.scale(dpr,dpr); ctx.lineCap='round'; ctx.lineJoin='round'; ctxRef.current=ctx;
    clearCanvas(ctx); renderCanvas();
    return () => { if (playRef.current) clearInterval(playRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { if(!isPlaying) renderCanvas(); /* eslint-disable-next-line */ }, [mode, storyboard.activeSceneId, activeScene?.activePanelId, animation.activeLayerId, animation.currentFrame, onionSkin, ai.showOverlay, ai.turnAngle, rig.generated]);

  const pointFromEvent = (e) => { const c=getCanvas(); const r=c.getBoundingClientRect(); return { x:(e.clientX-r.left)*(W/r.width), y:(e.clientY-r.top)*(H/r.height), pressure:e.pressure>0?e.pressure:1 }; };
  const strokeStyle = () => tool==='eraser' ? 'rgba(0,0,0,1)' : color;
  const widthFor = (p) => Math.max(0.5, brushSize * (tool==='eraser'?1.8:(tool==='brush'?p:1)));
  const drawFreehand = (a,b) => { const ctx=getCtx(); ctx.save(); ctx.globalCompositeOperation=tool==='eraser'?'destination-out':'source-over'; ctx.strokeStyle=strokeStyle(); ctx.lineWidth=widthFor(b.pressure||1); ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke(); ctx.restore(); };
  const drawShape = (start,end,preview=false) => { const ctx=getCtx(); if(preview && snapRef.current) ctx.putImageData(snapRef.current,0,0); ctx.save(); ctx.globalCompositeOperation='source-over'; ctx.strokeStyle=color; ctx.lineWidth=Math.max(0.5,brushSize); ctx.beginPath(); if(tool==='line'){ctx.moveTo(start.x,start.y); ctx.lineTo(end.x,end.y);} else if(tool==='rect'){ctx.rect(start.x,start.y,end.x-start.x,end.y-start.y);} else if(tool==='ellipse'){const rx=Math.abs(end.x-start.x)/2, ry=Math.abs(end.y-start.y)/2; ctx.ellipse(start.x+(end.x-start.x)/2,start.y+(end.y-start.y)/2,Math.max(.1,rx),Math.max(.1,ry),0,0,Math.PI*2);} ctx.stroke(); ctx.restore(); };

  const onPointerDown = (e) => { if(isPlaying) return; const pt=pointFromEvent(e); drawRef.current=true; getCanvas()?.setPointerCapture?.(e.pointerId); if(tool==='brush'||tool==='eraser'){ lastRef.current=pt; drawFreehand(pt,pt);} else { shapeStartRef.current=pt; snapRef.current=getCtx().getImageData(0,0,getCtx().canvas.width,getCtx().canvas.height);} };
  const onPointerMove = (e) => { if(!drawRef.current||isPlaying) return; const evs = typeof e.getCoalescedEvents==='function' ? e.getCoalescedEvents() : [e]; for(const ev of (evs.length?evs:[e])){ const pt=pointFromEvent(ev); if(tool==='brush'||tool==='eraser'){ if(lastRef.current) drawFreehand(lastRef.current,pt); lastRef.current=pt; } else if(shapeStartRef.current){ drawShape(shapeStartRef.current,pt,true); } } };
  const onPointerUp = async (e) => { if(!drawRef.current) return; if(['line','rect','ellipse'].includes(tool) && shapeStartRef.current) drawShape(shapeStartRef.current,pointFromEvent(e),true); drawRef.current=false; lastRef.current=null; shapeStartRef.current=null; snapRef.current=null; try{getCanvas()?.releasePointerCapture?.(e.pointerId);}catch{} await saveDrawing(); };

  const clearActive = async () => { if(isPlaying) return; clearCanvas(); await saveDrawing(); };

  // storyboard
  const addScene = async () => { if(isPlaying) return; await saveDrawing(); setStoryboard(prev=>{ const sc=createScene(prev.scenes.length+1); return {...prev, scenes:[...prev.scenes,sc], activeSceneId:sc.id};}); };
  const selectScene = async (id) => { if(isPlaying) return; await saveDrawing(); setStoryboard(p=>({...p, activeSceneId:id})); };
  const addPanel = async () => { if(isPlaying) return; await saveDrawing(); setStoryboard(prev=>({...prev, scenes:prev.scenes.map(s=>{ if(s.id!==prev.activeSceneId) return s; const p=createPanel(s.panels.length+1); return {...s, panels:[...s.panels,p], activePanelId:p.id}; })})); };
  const selectPanel = async (id) => { if(isPlaying||id===activeScene?.activePanelId) return; await saveDrawing(); setStoryboard(p=>({...p, scenes:p.scenes.map(s=>s.id===p.activeSceneId?{...s,activePanelId:id}:s)})); };
  const deletePanel = async (id) => { if(isPlaying) return; await saveDrawing(); setStoryboard(prev=>({...prev, scenes:prev.scenes.map(s=>{ if(s.id!==prev.activeSceneId) return s; if(s.panels.length<=1){ const p=createPanel(1); return {...s, panels:[p], activePanelId:p.id}; } const idx=s.panels.findIndex(p=>p.id===id); const panels=s.panels.filter(p=>p.id!==id); return {...s, panels, activePanelId:id===s.activePanelId?(panels[Math.max(0,idx-1)]?.id||panels[0].id):s.activePanelId}; })})); };

  // animation
  const addLayer = () => setAnimation(p=>{ const l=createLayer(`Layer ${p.layers.length+1}`); return {...p,layers:[...p.layers,l],activeLayerId:l.id}; });
  const setFrame = async (idx) => { if(isPlaying) return; await saveDrawing(); setAnimation(p=>({...p,currentFrame:Math.max(0,idx)})); };
  const addFrame = async () => { await saveDrawing(); setAnimation(p=>({...p,currentFrame:p.currentFrame+1})); };
  const toggleLayerVis = (id) => setAnimation(p=>({...p,layers:p.layers.map(l=>l.id===id?{...l,visible:!l.visible}:l)}));

  // playback
  const stopPlay = () => { if(playRef.current) clearInterval(playRef.current); playRef.current=null; setIsPlaying(false); setTimeout(()=>renderCanvas(),0); };
  const play = async () => {
    if(isPlaying) return stopPlay();
    await saveDrawing(); setIsPlaying(true); const s=stateRef.current;
    if (s.mode==='Animation') {
      const maxFrame=Math.max(0,...s.animation.layers.flatMap(l=>l.frames.map(f=>f.index))); let f=0;
      const tick=async()=>{ setAnimation(p=>({...p,currentFrame:f})); await new Promise(r=>setTimeout(r,30)); const snap=stateRef.current; const layer=snap.animation.layers.find(l=>l.id===snap.animation.activeLayerId); const img=layer?.frames.find(fr=>fr.index===f)?.imageData||null; await renderCanvas({includeOnion:false, sourceState:{...snap, animation:{...snap.animation,currentFrame:f}}, imageOverride:img}); f = f>=maxFrame?0:f+1; };
      await tick(); playRef.current=setInterval(tick, Math.round(1000/Math.max(1,s.animation.fps)));
    } else {
      const sc=s.storyboard.scenes.find(x=>x.id===s.storyboard.activeSceneId)||s.storyboard.scenes[0]; const panels=sc?.panels||[]; let i=0;
      const tick=async()=>{ const p=panels[i%panels.length]; if(!p) return; setStoryboard(prev=>({...prev, scenes:prev.scenes.map(x=>x.id===sc.id?{...x,activePanelId:p.id}:x)})); await renderCanvas({includeOnion:false, imageOverride:p.imageData||null}); i++; };
      await tick(); playRef.current=setInterval(tick,700);
    }
  };
  useEffect(()=>()=>{ if(playRef.current) clearInterval(playRef.current); },[]);
  useEffect(() => { chatEndRef.current?.scrollIntoView?.({ behavior: 'smooth' }); }, [chatMessages]);

  // AI actions
  const setAIStatus = (status, patch={}) => setAi(p=>({...p, status, ...patch}));
  const pushChat = (role, text) => setChatMessages(p => [...p, { id: uid('msg'), role, text, at: new Date().toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}) }]);
  const runAI = async (name, fn) => {
    setAIStatus(`${name}...`, {busy:true});
    try { const result = await fn(); setAIStatus(`${name} complete`, {busy:false}); return { ok:true, result }; }
    catch(e){ console.error(e); const msg = `${name} failed: ${e.message||e}`; setAIStatus(msg, {busy:false}); return { ok:false, error: msg }; }
  };

  const aiAnalyze = (quiet=false) => runAI('Analyze sketch', async () => {
    await saveDrawing();
    const report = await analyzeSketch(getActiveImageData(stateRef.current));
    setAi(p=>({...p, report}));
    if(!quiet) pushChat('assistant', report?.empty ? 'I analyzed the canvas but found no sketch strokes yet.' : `Sketch analyzed: coverage ${(report.coverage*100).toFixed(2)}%, bounds ${Math.round(report.bounds.w*100)}% x ${Math.round(report.bounds.h*100)}%.`);
    return report;
  });
  const aiEnhance = (quiet=false) => runAI('Enhance character', async () => {
    const src = await saveDrawing(); if(!src) { if(!quiet) pushChat('assistant','There is no drawing to enhance.'); return null; }
    const enhanced = await enhanceCharacter(src, { preserveStyle:true, lineDarken:0.35, fillSoftness:0.18, detailBoost:0.25 });
    if (enhanced) { await renderCanvas({imageOverride:enhanced, includeOnion:false, sourceState:{...stateRef.current, ai:{...stateRef.current.ai, showOverlay:false}}}); await saveDrawing(); if(!quiet) pushChat('assistant','Character enhanced while preserving your current style. You can undo by redrawing or reloading a saved project.'); }
    return enhanced;
  });
  const aiGenerateRig = (quiet=false) => runAI('Generate rig', async () => {
    const src = await saveDrawing(); const report = await analyzeSketch(src);
    const generated = await generateRigFromSketch(src, { styleName: stateRef.current.ai.styleName || 'Original style', turnAngle: stateRef.current.ai.turnAngle || 0 });
    setRig(p=>({...p, generated, selectedBoneId: generated.bones[0]?.id || p.selectedBoneId }));
    setAi(p=>({...p, report, status:'Rig generated'}));
    if(!quiet) pushChat('assistant', `Rig generated with ${generated.bones.length} bones in "${generated.styleName}" style. Switch to Rigging mode to inspect overlay and turn angle.`);
    return generated;
  });
  const aiTurnaround = (quiet=false) => runAI('Generate 360 turnaround', async () => {
    const src = await saveDrawing();
    let baseRig = stateRef.current.rig.generated;
    if (!baseRig) baseRig = await generateRigFromSketch(src, { styleName: stateRef.current.ai.styleName || 'Original style' });
    const turnaround = await generateTurnaround(src, baseRig, [0,45,90,135,180,225,270,315]);
    setRig(p=>({...p, generated: baseRig, turnarounds: turnaround.frames }));
    setAi(p=>({...p, selectedTurnaround:0, turnAngle:0, status:'360 turnaround generated'}));
    if(!quiet) pushChat('assistant', `360° turnaround generated (${turnaround.frames.length} views). Select a view in the inspector and apply it to the canvas if needed.`);
    return turnaround;
  });
  const aiAssistAnimation = (quiet=false) => runAI('Animation assist', async () => {
    const s=stateRef.current;
    if (s.mode==='Animation') {
      const layer = s.animation.layers.find(l=>l.id===s.animation.activeLayerId);
      const frames = [...(layer?.frames||[])].sort((a,b)=>a.index-b.index);
      const assisted = await applyAnimationAssist(frames);
      setAi(p=>({...p, report:{...(p.report||{}), assistedFrames: assisted.length, note:'Inbetween suggestions marked; vector interpolation hook ready.'}}));
      if(!quiet) pushChat('assistant', `Animation assist reviewed ${assisted.length} frame(s) on "${layer?.name||'layer'}". Inbetween suggestions are ready.`);
      return assisted;
    } else {
      const sc = s.storyboard.scenes.find(x=>x.id===s.storyboard.activeSceneId);
      const assisted = await applyAnimationAssist(sc?.panels||[]);
      setAi(p=>({...p, report:{...(p.report||{}), assistedPanels: assisted.length, note:'Panel timing/flow assist suggestions prepared.'}}));
      if(!quiet) pushChat('assistant', `Storyboard assist reviewed ${assisted.length} panel(s) for timing and flow.`);
      return assisted;
    }
  });
  const loadTurnaroundFrame = async (idx) => {
    const fr = rig.turnarounds[idx]; if(!fr) return;
    setAi(p=>({...p, selectedTurnaround:idx, turnAngle:fr.angle}));
    setRig(p=>({...p, generated: fr.rig }));
  };
  const applyTurnaroundToCanvas = async () => {
    const fr = rig.turnarounds[ai.selectedTurnaround]; if(!fr) return;
    await renderCanvas({ imageOverride: fr.imageData, includeOnion:false, sourceState:{...stateRef.current, ai:{...stateRef.current.ai, showOverlay:false}} });
    await saveDrawing();
    pushChat('assistant', `Applied ${fr.angle}° turnaround frame to the canvas.`);
  };

  const handleChatSubmit = async (e) => {
    e?.preventDefault?.();
    const text = chatInput.trim();
    if (!text || ai.busy) return;
    pushChat('user', text);
    setChatInput('');
    const lower = text.toLowerCase();
    const has = (...keys) => keys.some(k => lower.includes(k));
    try {
      if (has('help', 'what can you do', 'commands')) {
        pushChat('assistant', 'I can: analyze sketch, enhance character, generate rig, generate 360° turnaround, assist animation, switch modes (storyboard/animation/rigging), and set style (e.g., "style anime ink").');
        return;
      }
      if (lower.startsWith('style ')) {
        const styleName = text.slice(6).trim() || 'Original style';
        setAi(p=>({...p, styleName}));
        pushChat('assistant', `Style set to "${styleName}". I'll use it for rig generation.`);
        return;
      }
      if (has('storyboard mode', 'go to storyboard')) { await saveDrawing(); setMode('Storyboard'); pushChat('assistant','Switched to Storyboard mode.'); return; }
      if (has('animation mode', 'go to animation')) { await saveDrawing(); setMode('Animation'); pushChat('assistant','Switched to Animation mode.'); return; }
      if (has('rigging mode', 'go to rigging', 'rig mode')) { await saveDrawing(); setMode('Rigging'); pushChat('assistant','Switched to Rigging mode.'); return; }

      if (has('360', 'turnaround', 'turn around')) { await aiTurnaround(true); return; }
      if (has('enhance', 'improve', 'clean up', 'refine', 'detail')) { await aiEnhance(true); return; }
      if (has('rig', 'skeleton', 'bones')) { await aiGenerateRig(true); return; }
      if (has('analyz', 'inspect', 'scan')) { await aiAnalyze(true); return; }
      if (has('animate', 'animation assist', 'inbetween', 'motion')) { await aiAssistAnimation(true); return; }
      if (has('play')) { await play(); pushChat('assistant', isPlaying ? 'Stopped playback.' : 'Started playback.'); return; }

      pushChat('assistant', 'I can help with: "analyze sketch", "enhance character", "generate rig", "generate 360 turnaround", or "assist animation". You can also set style: "style my comic style".');
    } catch (err) {
      pushChat('assistant', `AI action failed: ${err.message||err}`);
    }
  };

  const exportPNG = async () => { await saveDrawing(); await renderCanvas({includeOnion:false, sourceState:{...stateRef.current, ai:{...stateRef.current.ai, showOverlay:false}}}); const a=document.createElement('a'); a.href=getCanvas().toDataURL('image/png'); a.download=`${pipeline.projectName.replace(/\s+/g,'_').toLowerCase()}-${mode.toLowerCase()}.png`; a.click(); await renderCanvas(); };
  const exportJSON = async () => { await saveDrawing(); const s=stateRef.current; const data={version:2, storyboard:s.storyboard, animation:s.animation, rig:s.rig, comp, pipeline, ai:{styleName:s.ai.styleName}}; const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=`${pipeline.projectName.replace(/\s+/g,'_').toLowerCase()}.oas.json`; a.click(); URL.revokeObjectURL(a.href); };

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand"><strong>OpenAnimation Studio</strong><span>Original open-source suite + AI assist</span></div>
        <nav className="modes">{MODES.map(m => <button key={m} className={`tab ${mode===m?'active':''}`} onClick={async()=>{ if(isPlaying) return; await saveDrawing(); setMode(m); }}>{m}</button>)}</nav>
        <div className="actions"><button className="btn" onClick={exportPNG}>Export PNG</button><button className="btn" onClick={exportJSON}>Save Project</button><button className={`btn ${isPlaying?'btn-danger':'btn-primary'}`} onClick={play}>{isPlaying?'Stop':'Play'}</button></div>
      </header>

      <div className="workspace">
        <aside className="sidebar">
          <div className="panel-block"><h3>Tools</h3><div className="tool-grid">{TOOLS.map(t=><button key={t.id} className={`btn ${tool===t.id?'active':''}`} onClick={()=>setTool(t.id)}>{t.label}</button>)}</div></div>
          <div className="panel-block"><label>Size: {brushSize}px</label><input type="range" min="1" max="60" value={brushSize} onChange={e=>setBrushSize(Number(e.target.value))} /><label>Color</label><input type="color" value={color} onChange={e=>setColor(e.target.value)} disabled={tool==='eraser'} /><button className="btn btn-danger" onClick={clearActive} disabled={isPlaying}>Clear</button></div>

          <div className="panel-block ai-block"><h3>AI Assistant</h3>
            <label>Style name</label><input value={ai.styleName} onChange={e=>setAi(p=>({...p,styleName:e.target.value}))} placeholder="Original style" />
            <button className="btn" onClick={()=>aiAnalyze()} disabled={ai.busy}>Analyze Sketch</button>
            <button className="btn" onClick={()=>aiEnhance()} disabled={ai.busy}>Enhance Character</button>
            <button className="btn" onClick={()=>aiGenerateRig()} disabled={ai.busy}>Generate Rig</button>
            <button className="btn" onClick={()=>aiTurnaround()} disabled={ai.busy}>Generate 360° Turnaround</button>
            <button className="btn" onClick={()=>aiAssistAnimation()} disabled={ai.busy}>Animation Assist</button>
            <div className="muted">Status: {ai.status}</div>
          </div>

          <div className="panel-block chat-block"><h3>AI Chat</h3>
            <div className="chat-log" aria-live="polite">
              {chatMessages.map(m => (
                <div key={m.id} className={`chat-msg ${m.role}`}>
                  <div className="chat-meta"><span>{m.role === 'user' ? 'You' : 'AI'}</span><span>{m.at || ''}</span></div>
                  <div className="chat-text">{m.text}</div>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
            <form className="chat-input-row" onSubmit={handleChatSubmit}>
              <input value={chatInput} onChange={e=>setChatInput(e.target.value)} placeholder="Ask AI to enhance, rig, 360°, assist..." disabled={ai.busy} />
              <button className="btn btn-primary" type="submit" disabled={ai.busy || !chatInput.trim()}>Send</button>
            </form>
          </div>

          {mode==='Storyboard' && <div className="panel-block"><h3>Scenes</h3><button className="btn" onClick={addScene}>Add Scene</button><div className="list">{storyboard.scenes.map(s=><button key={s.id} className={`list-item ${s.id===storyboard.activeSceneId?'active':''}`} onClick={()=>selectScene(s.id)}>{s.name}</button>)}</div></div>}
          {mode==='Animation' && <div className="panel-block"><h3>Animation</h3><label>FPS</label><input type="number" min="1" max="60" value={animation.fps} onChange={e=>setAnimation(p=>({...p,fps:Math.max(1,Number(e.target.value)||1)}))} /><label><input type="checkbox" checked={onionSkin} onChange={e=>setOnionSkin(e.target.checked)} /> Onion skin</label><button className="btn" onClick={addLayer}>Add Layer</button><div className="list">{animation.layers.map(l=><div key={l.id} className={`list-row ${l.id===animation.activeLayerId?'active':''}`}><button className="mini" onClick={()=>toggleLayerVis(l.id)}>{l.visible?'👁':'—'}</button><button className="list-item" onClick={()=>setAnimation(p=>({...p,activeLayerId:l.id}))}>{l.name}</button></div>)}</div></div>}
          {mode==='Rigging' && <div className="panel-block"><h3>Rig</h3><label><input type="checkbox" checked={ai.showOverlay} onChange={e=>setAi(p=>({...p,showOverlay:e.target.checked}))} /> Show rig overlay</label><label>Turn angle: {ai.turnAngle}°</label><input type="range" min="0" max="315" step="45" value={ai.turnAngle} onChange={e=>setAi(p=>({...p,turnAngle:Number(e.target.value)}))} /><button className="btn" onClick={()=>setRig(p=>{const b=createBone(`Bone ${p.bones.length+1}`, p.selectedBoneId||null,0.5,0.5,0.1,'custom'); return {...p,bones:[...p.bones,b],selectedBoneId:b.id};})}>Add Bone</button><div className="list">{(rig.generated?.bones||rig.bones).map(b=><button key={b.id} className={`list-item ${b.id===rig.selectedBoneId?'active':''}`} onClick={()=>setRig(p=>({...p,selectedBoneId:b.id}))}>{b.name}</button>)}</div></div>}
          {mode==='Compositing' && <div className="panel-block"><h3>Effects</h3>{comp.effects.map(fx=><div key={fx.id} className="fx-row"><label><input type="checkbox" checked={fx.enabled} onChange={e=>setComp(p=>({...p,effects:p.effects.map(x=>x.id===fx.id?{...x,enabled:e.target.checked}:x)}))} /> {fx.name}</label><input type="range" min="0" max="200" value={fx.value} onChange={e=>setComp(p=>({...p,effects:p.effects.map(x=>x.id===fx.id?{...x,value:Number(e.target.value)}:x)}))} /></div>)}</div>}
          {mode==='Pipeline' && <div className="panel-block"><h3>Project</h3><label>Name</label><input value={pipeline.projectName} onChange={e=>setPipeline(p=>({...p,projectName:e.target.value}))} /><label>Author</label><input value={pipeline.author} onChange={e=>setPipeline(p=>({...p,author:e.target.value}))} /><label>Export</label><select value={pipeline.exportFormat} onChange={e=>setPipeline(p=>({...p,exportFormat:e.target.value}))}><option value="png-sequence">PNG Sequence</option><option value="mp4">MP4 (hook)</option><option value="json">Project JSON</option></select></div>}
        </aside>

        <main className="stage">
          <div className="stage-top"><span>{mode} / {mode==='Animation'?`Frame ${animation.currentFrame+1}`:(activePanel?.name||'Panel')}</span><span>{dataSize(activeImage)}</span></div>
          <div className="canvas-wrap">
            <canvas ref={canvasRef} className="draw-canvas" style={{filter:`brightness(${comp.effects.find(e=>e.id==='fx-bright')?.enabled?comp.effects.find(e=>e.id==='fx-bright').value:100}%) contrast(${comp.effects.find(e=>e.id==='fx-contrast')?.enabled?comp.effects.find(e=>e.id==='fx-contrast').value:100}%) blur(${comp.effects.find(e=>e.id==='fx-blur')?.enabled?comp.effects.find(e=>e.id==='fx-blur').value/20:0}px)`}}
              onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onPointerLeave={onPointerUp} />
          </div>
          <div className="stage-bottom">{isPlaying?'Playing…':'Ready'} | Tool: {tool} | {W}x{H} | AI: {ai.status}</div>
        </main>

        <aside className="inspector">
          <div className="panel-block"><h3>Inspector</h3>
            {mode==='Storyboard' && activePanel && <><label>Panel name</label><input value={activePanel.name} onChange={e=>setStoryboard(p=>({...p,scenes:p.scenes.map(s=>s.id===p.activeSceneId?{...s,panels:s.panels.map(pl=>pl.id===activePanel.id?{...pl,name:e.target.value}:pl)}:s)}))} /><label>Duration (frames)</label><input type="number" min="1" value={activePanel.duration} onChange={e=>setStoryboard(p=>({...p,scenes:p.scenes.map(s=>s.id===p.activeSceneId?{...s,panels:s.panels.map(pl=>pl.id===activePanel.id?{...pl,duration:Math.max(1,Number(e.target.value)||1)}:pl)}:s)}))} /><label>Notes</label><textarea value={activePanel.notes} onChange={e=>setStoryboard(p=>({...p,scenes:p.scenes.map(s=>s.id===p.activeSceneId?{...s,panels:s.panels.map(pl=>pl.id===activePanel.id?{...pl,notes:e.target.value}:pl)}:s)}))} /></>}
            {mode==='Animation' && <><div>Active layer: {activeLayer?.name}</div><div>Frame: {animation.currentFrame+1}</div><div>FPS: {animation.fps}</div></>}
            {mode==='Rigging' && <><div>Selected: {(rig.generated?.bones||rig.bones).find(b=>b.id===rig.selectedBoneId)?.name || 'None'}</div><div>Bones: {(rig.generated?.bones||rig.bones).length}</div><div>Turnarounds: {rig.turnarounds.length}</div><p className="muted">AI generates a rig overlay from the sketch and a 360° turnaround preview. Apply a turnaround frame to commit it to the canvas.</p></>}
            {mode==='Compositing' && <p className="muted">Preview filters on canvas output. Render graph hooks are ready for extension.</p>}
            {mode==='Pipeline' && <p className="muted">Project JSON includes storyboard, animation, rig, compositing, pipeline, and AI style metadata.</p>}
          </div>
          <div className="panel-block"><h3>AI Report</h3>
            {!ai.report ? <div className="muted">No analysis yet.</div> : <div className="report">
              {'empty' in ai.report && <div>Empty: {String(ai.report.empty)}</div>}
              {ai.report.coverage!==undefined && <div>Coverage: {(ai.report.coverage*100).toFixed(2)}%</div>}
              {ai.report.bounds && <div>Bounds: {Math.round(ai.report.bounds.w*100)}% x {Math.round(ai.report.bounds.h*100)}%</div>}
              {ai.report.assistedFrames!==undefined && <div>Assisted frames: {ai.report.assistedFrames}</div>}
              {ai.report.assistedPanels!==undefined && <div>Assisted panels: {ai.report.assistedPanels}</div>}
              {ai.report.note && <div className="muted">{ai.report.note}</div>}
            </div>}
          </div>
          {rig.turnarounds.length>0 && <div className="panel-block"><h3>360° Turnaround</h3>
            <div className="turn-grid">{rig.turnarounds.map((fr,idx)=><button key={fr.angle} className={`turn-item ${idx===ai.selectedTurnaround?'active':''}`} onClick={()=>loadTurnaroundFrame(idx)}><img src={fr.imageData} alt={`${fr.angle} degrees`} /><span>{fr.angle}°</span></button>)}</div>
            <button className="btn" onClick={applyTurnaroundToCanvas} disabled={ai.busy}>Apply Selected to Canvas</button>
          </div>}
        </aside>
      </div>

      <section className="timeline">
        <div className="timeline-head"><h3>{mode==='Animation'?'Animation Timeline':'Storyboard Timeline'}</h3><div className="row">{mode==='Animation' ? <><button className="btn" onClick={()=>setFrame(animation.currentFrame-1)} disabled={isPlaying||animation.currentFrame<=0}>Prev</button><button className="btn" onClick={addFrame} disabled={isPlaying}>Add Frame</button><button className="btn" onClick={()=>setFrame(animation.currentFrame+1)} disabled={isPlaying}>Next</button></> : <button className="btn" onClick={addPanel} disabled={isPlaying}>Add Panel</button>}</div></div>
        <div className="timeline-strip">
          {mode==='Animation' ? Array.from({length:Math.max(24, animation.currentFrame+8)},(_,i)=>i).map(i=>{ const has=activeLayer?.frames.some(f=>f.index===i&&f.imageData); return <button key={i} className={`frame-cell ${i===animation.currentFrame?'selected':''} ${has?'has':''}`} onClick={()=>setFrame(i)} disabled={isPlaying}>{i+1}</button>; })
          : activeScene?.panels.map((p,idx)=>(<div key={p.id} className={`panel-card ${p.id===activeScene.activePanelId?'selected':''}`}><button className="panel-main" onClick={()=>selectPanel(p.id)} disabled={isPlaying}><div className="thumb">{p.imageData?<img src={p.imageData} alt={p.name}/>:<span>Empty</span>}</div><div className="meta"><strong>{idx+1}. {p.name}</strong><span>{p.duration}f</span></div></button><button className="del" onClick={()=>deletePanel(p.id)} disabled={isPlaying}>×</button></div>))}
        </div>
      </section>
    </div>
  );
}
