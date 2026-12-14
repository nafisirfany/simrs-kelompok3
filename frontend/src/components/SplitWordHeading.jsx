import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

/**
 * Animates a heading word-by-word when scrolled into view using GSAP + ScrollTrigger.
 */
export default function SplitWordHeading({
  text,
  as: Tag = 'h2',
  className = '',
  stagger = 0.055,
  duration = 0.65,
  delay = 0,
  trailing = null,
}) {
  const containerRef = useRef(null);
  const words = String(text || '').split(/\s+/).filter(Boolean);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const ctx = gsap.context(() => {
      const wordEls = el.querySelectorAll('[data-split-word]');
      if (!wordEls.length) return;

      gsap.fromTo(
        wordEls,
        {
          yPercent: 115,
          opacity: 0,
        },
        {
          yPercent: 0,
          opacity: 1,
          duration,
          stagger,
          delay,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 92%',
            once: true,
          },
        }
      );
    }, containerRef);

    return () => ctx.revert();
  }, [text, stagger, duration, delay]);

  return (
    <Tag ref={containerRef} className={className}>
      {words.map((word, idx) => (
        <span
          key={`${word}-${idx}`}
          className="inline-block overflow-hidden align-bottom mr-[0.26em] last:mr-0"
        >
          <span data-split-word className="inline-block will-change-transform">
            {word}
          </span>
        </span>
      ))}
      {trailing && <span className="inline-block ml-1.5 align-middle">{trailing}</span>}
    </Tag>
  );
}
