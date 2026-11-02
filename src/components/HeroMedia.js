'use client';

import { useEffect, useRef, useState } from 'react';
import { preload } from 'react-dom';

/**
 * Hero picture: a short muted video with a light still image as fallback.
 *
 * Files (in /public/hero):
 *   hero.mp4          the video, about 170 KB (no sound, 800x600)
 *   hero-poster.jpg   first frame: shown while the video loads (also the LCP image)
 *   hero-burger.jpg   last frame: shown instead of the video when it should not play (replaced with Unsplash URL)
 *
 * Behaviour:
 *   - plays once and stays on the finished burger (set loop={true} to repeat)
 *   - no video for people who asked for reduced motion, have Data Saver on, or a 2G connection
 *   - pauses when scrolled out of view
 *   - falls back to the still image if the browser blocks autoplay (e.g. iOS Low Power Mode) or the file fails
 *
 * The `data-hero-image` attribute stays on the element so the existing GSAP float animation keeps working.
 */
const VIDEO = '/hero/hero.mp4';
const POSTER = '/hero/hero-poster.jpg';
const STILL = 'https://images.unsplash.com/photo-1571091718767-18b5b1457add?auto=format&fit=max&w=1200&q=100';

const frameClass = `
  relative z-10 block w-full
  aspect-[4/3] object-contain
  rounded-[1.25rem]
  shadow-2xl shadow-black/30
  sm:aspect-[4/3.4] sm:rounded-[1.75rem]
  md:aspect-[4/4.2] md:rounded-[2rem]
`;

export default function HeroMedia({ alt, loop = false }) {
  const videoRef = useRef(null);
  const [showStill, setShowStill] = useState(false);

  // Ask the browser to fetch the first frame right away (it is the largest thing on screen).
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

    video.muted = true; // iOS only allows autoplay when muted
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
      <img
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