import { cn } from '../lib/utils';
import { type SVGProps } from 'react';

export function Logo({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('text-[var(--text-primary)]', className)}
      {...props}
    >
      <path
        d="M5 12.5C7.8 8.2 12.2 8.2 15.8 12.2C19.4 16.2 23.8 16.2 27 11.5"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5 20.5C7.8 16.2 12.2 16.2 15.8 20.2C19.4 24.2 23.8 24.2 27 19.5"
        stroke="var(--accent-teal)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
