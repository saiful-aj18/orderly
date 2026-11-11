'use client';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { preload } from 'react-dom';

const VIDEO = '/hero/hero.mp4';
const POSTER = '/hero/hero-poster.jpg';
//const STILL = 'https://images.unsplash.com/photo-1571091718767-18b5b1457add?auto=format&fit=crop&w=1200&q=85';
const STILL = '/hero/hero-burger-v2.jpg';

const frameClass = `
  relative z-10 block w-full
  aspect-[4/3] object-cover
  rounded-[1.25rem]
  shadow-2xl shadow-black/30
  sm:aspect-[4/3.4] sm:rounded-[1.75rem]
  md:aspect-[4/4.2] md:rounded-[2rem]
`;

export default function HeroMedia({ alt, loop = false }) {
  const videoRef = useRef(null);
  const [showStill, setShowStill] = useState(false);

  preload(POSTER, { as: 'image', fetchPriority: 'high' });

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;

    const connection = navigator.connection;
    const lowData =
      Boolean(connection?.saveData) ||
      ['slow-2g', '2g'].includes(connection?.effectiveType);
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (lowData || reduceMotion) {
      setShowStill(true);
      return undefined;
    }

    video.muted = true;
    let finished = false;
    const onEnded = () => { finished = true; };
    video.addEventListener('ended', onEnded);

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (finished && !loop) return;
          video.play().catch((error) => {
            if (error?.name === 'NotAllowedError') setShowStill(true);
          });
        } else {
          video.pause();
        }
      },
      { threshold: 0.25 }
    );
    observer.observe(video);

    return () => {
      observer.disconnect();
      video.removeEventListener('ended', onEnded);
    };
  }, [loop]);

  if (showStill) {
    return (
      <Image
        data-hero-image
        src={STILL}
        alt={alt}
        width={1200}
        height={900}
        decoding="async"
        className={frameClass}
      />
    );
  }

  return (
    <video
      ref={videoRef}
      data-hero-image
      poster={POSTER}
      width={800}
      height={600}
      muted
      playsInline
      loop={loop}
      preload="auto"
      disablePictureInPicture
      disableRemotePlayback
      aria-label={alt}
      onError={() => setShowStill(true)}
      className={frameClass}
    >
      <source src={VIDEO} type="video/mp4" />
    </video>
  );
}