import React from 'react';
import { motion } from 'motion/react';

/**
 * Bauhaus-styled card wrapper powered by Motion (motion/react) with viewport entrance + tactile hover.
 */
export default function MotionCard({
  children,
  className = '',
  delay = 0,
  hoverLift = -3,
  onClick,
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      whileHover={
        hoverLift
          ? {
              x: -2,
              y: hoverLift,
              boxShadow: '6px 6px 0px #141414',
            }
          : undefined
      }
      transition={{
        duration: 0.38,
        delay,
        ease: [0.22, 1, 0.36, 1],
      }}
      onClick={onClick}
      className={className}
    >
      {children}
    </motion.div>
  );
}
