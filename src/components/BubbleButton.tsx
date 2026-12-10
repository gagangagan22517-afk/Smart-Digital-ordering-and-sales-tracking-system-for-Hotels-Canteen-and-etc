import { motion, type HTMLMotionProps } from 'motion/react';
import { forwardRef } from 'react';

export interface BubbleButtonProps extends HTMLMotionProps<'button'> {
  asChild?: boolean;
}

export const BubbleButton = forwardRef<HTMLButtonElement, BubbleButtonProps>(
  (
    {
      children,
      className = '',
      whileHover = { scale: 1.03, y: -1 },
      whileTap = { scale: 0.88, rotate: [-1, 1, 0] },
      transition = { type: 'spring', stiffness: 520, damping: 22 },
      ...props
    },
    ref
  ) => {
    return (
      <motion.button
        ref={ref}
        whileHover={whileHover}
        whileTap={whileTap}
        transition={transition}
        className={`bubble-btn cursor-pointer select-none ${className}`}
        {...props}
      >
        {children}
      </motion.button>
    );
  }
);

BubbleButton.displayName = 'BubbleButton';
