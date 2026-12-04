import {useEffect, useRef, useState} from 'react';
import {Pause, Play} from 'lucide-react';
import {observeLandingVideo} from './landing-video';

const compactMedia = '(max-width: 900px), (max-height: 600px) and (pointer: coarse)';

export default function LandingVideo({kind, label}: {kind: 'hero' | 'product'; label: string}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [compact] = useState(() => window.matchMedia(compactMedia).matches);
  const [enabled, setEnabled] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const asset = `/assets/marketing/spatial-${kind}-${compact ? 'mobile-v5' : 'v5'}`;
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setEnabled(!preference.matches);
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    if (enabled && ref.current) return observeLandingVideo(ref.current, `${asset}.mp4`);
  }, [asset, enabled]);
  return <>
    <video ref={ref} muted loop playsInline preload="none" poster={asset+'-poster.webp'} aria-label={label} width="1920" height="1080" disablePictureInPicture disableRemotePlayback/>
    <button className="film-control" type="button" aria-label={enabled ? 'Pausar filme' : 'Reproduzir filme'} onClick={() => setEnabled(value => !value)}>
      {enabled ? <Pause size={17}/> : <Play size={17}/>}
    </button>
  </>;
}
