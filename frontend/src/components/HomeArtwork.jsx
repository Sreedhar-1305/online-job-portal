import { useState, useEffect, useRef } from 'react';
import { Landscape } from './Landscape.jsx';

const scene = import.meta.env.VITE_SPLINE_SCENE;
export function HomeArtwork(){
  const [active,setActive] = useState(false);
  const [status,setStatus] = useState('');
  const canvas = useRef(null);
  useEffect(()=>{
    if(!active) return;
    let app, cancelled = false;
    async function start(){
      const {Application} = await import('@splinetool/runtime');
      if(cancelled) return;
      app = new Application(canvas.current);
      await app.load(scene);
      if(!cancelled) setStatus('');
    }
    start().catch(()=>{
      if(!cancelled){
        setStatus('3D unavailable on this device.');
        setActive(false);
      }
    });
    return ()=>{ cancelled=true; app?.dispose(); };
  },[active]);
  if(!scene) return <Landscape/>;
  return <div className="artwork">
    {active ? <canvas aria-label="Interactive Spline example" ref={canvas}/> : <Landscape/>}
    <div className="art-actions">
      {status && <span role="status">{status}</span>}
      <button onClick={()=>{setStatus(active?'':'Loading 3D…');setActive(!active)}}>
        {active?'Show landscape':'Try 3D'}
      </button>
    </div>
  </div>;
}
