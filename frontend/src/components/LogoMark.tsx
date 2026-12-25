/*
 * Libre WebUI
 * Copyright (C) 2025 Kroonen AI, Inc.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at:
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import React from 'react';
import { cn } from '@/utils';

interface LogoMarkProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /**
   * Accessible name. Pass null where the mark sits beside text that already
   * names the product, so it is not announced twice.
   */
  label?: string | null;
  /** Subtle ambient arc beneath the crown, used in the hero centerpiece. */
  showGlowArc?: boolean;
}

const MARK_SIZE: Record<NonNullable<LogoMarkProps['size']>, string> = {
  sm: 'h-6 w-6',
  md: 'h-8 w-8',
  lg: 'h-12 w-12',
  xl: 'h-24 w-24',
};

/**
 * Geometric crown brand emblem rendered in inline SVG with crisp indigo-violet
 * gradients and a luminous center facet. Scales cleanly across sidebar, tab
 * controls, auth screens, and hero displays.
 */
export const LogoMark: React.FC<LogoMarkProps> = ({
  className,
  size = 'md',
  label = 'KING AGENT',
  showGlowArc = false,
}) => {
  const uid = React.useId().replace(/:/g, '');
  const wingLeftId = `ka-wing-l-${uid}`;
  const wingRightId = `ka-wing-r-${uid}`;
  const centerId = `ka-center-${uid}`;
  const innerId = `ka-inner-${uid}`;
  const arcId = `ka-arc-${uid}`;
  const starId = `ka-star-${uid}`;

  return (
    <svg
      viewBox='0 0 120 96'
      className={cn('shrink-0 overflow-visible', MARK_SIZE[size], className)}
      role={label ? 'img' : 'presentation'}
      aria-label={label ?? undefined}
      aria-hidden={label ? undefined : true}
      focusable='false'
    >
      <defs>
        <linearGradient id={wingLeftId} x1='0%' y1='0%' x2='100%' y2='100%'>
          <stop offset='0%' stopColor='#818CF8' />
          <stop offset='55%' stopColor='#6366F1' />
          <stop offset='100%' stopColor='#4F46E5' />
        </linearGradient>
        <linearGradient id={wingRightId} x1='100%' y1='0%' x2='0%' y2='100%'>
          <stop offset='0%' stopColor='#A78BFA' />
          <stop offset='55%' stopColor='#7C3AED' />
          <stop offset='100%' stopColor='#5B21B6' />
        </linearGradient>
        <linearGradient id={centerId} x1='50%' y1='0%' x2='50%' y2='100%'>
          <stop offset='0%' stopColor='#93C5FD' />
          <stop offset='38%' stopColor='#7C3AED' />
          <stop offset='100%' stopColor='#4F46E5' />
        </linearGradient>
        <linearGradient id={innerId} x1='50%' y1='0%' x2='50%' y2='100%'>
          <stop offset='0%' stopColor='#67E8F9' />
          <stop offset='50%' stopColor='#6366F1' />
          <stop offset='100%' stopColor='#4338CA' />
        </linearGradient>
        <linearGradient id={arcId} x1='0%' y1='50%' x2='100%' y2='50%'>
          <stop offset='0%' stopColor='#6366F1' stopOpacity='0' />
          <stop offset='50%' stopColor='#8B5CF6' stopOpacity='0.95' />
          <stop offset='100%' stopColor='#6366F1' stopOpacity='0' />
        </linearGradient>
        <radialGradient id={starId} cx='50%' cy='50%' r='50%'>
          <stop offset='0%' stopColor='#E0F2FE' />
          <stop offset='55%' stopColor='#67E8F9' />
          <stop offset='100%' stopColor='#6366F1' stopOpacity='0' />
        </radialGradient>
      </defs>

      {showGlowArc && (
        <ellipse
          cx='60'
          cy='80'
          rx='50'
          ry='12'
          fill={`url(#${starId})`}
          opacity='0.22'
        />
      )}

      {/* Outer left crown wing */}
      <path
        d='M16 32 L40 50 L36 74 L26 68 Z'
        fill={`url(#${wingLeftId})`}
        opacity='0.95'
      />
      {/* Outer right crown wing */}
      <path
        d='M104 32 L80 50 L84 74 L94 68 Z'
        fill={`url(#${wingRightId})`}
        opacity='0.95'
      />

      {/* Inner left facet */}
      <path
        d='M35 30 L60 56 L47 75 L34 74 Z'
        fill={`url(#${wingLeftId})`}
      />
      {/* Inner right facet */}
      <path
        d='M85 30 L60 56 L73 75 L86 74 Z'
        fill={`url(#${wingRightId})`}
      />

      {/* Center spire */}
      <path
        d='M60 22 L73 58 L60 76 L47 58 Z'
        fill={`url(#${centerId})`}
      />
      {/* Center luminous diamond highlight */}
      <path
        d='M60 32 L66 56 L60 66 L54 56 Z'
        fill={`url(#${innerId})`}
        opacity='0.75'
      />

      {/* Crown base swoop arc */}
      <path
        d={
          showGlowArc
            ? 'M12 83 Q60 67 108 83 Q60 73 12 83 Z'
            : 'M18 79 Q60 68 102 79 Q60 74 18 79 Z'
        }
        fill={`url(#${arcId})`}
      />

      {/* Crisp four-point top accent star */}
      <path
        d='M60 4 L62.6 12.2 L71 15 L62.6 17.8 L60 26 L57.4 17.8 L49 15 L57.4 12.2 Z'
        fill='#7DD3FC'
      />
      <circle cx='60' cy='15' r='2.6' fill='#F0F9FF' />
    </svg>
  );
};
