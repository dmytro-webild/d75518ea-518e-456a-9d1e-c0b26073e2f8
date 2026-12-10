import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type GradientBarsBackgroundProps = {
  className?: string;
  barClassName?: string;
  staggered?: boolean;
};

const BARS = [0, 1, 2, 3, 4, 5, 6, 7];

const GradientBarsBackground = ({ className = "", barClassName, staggered = false }: GradientBarsBackgroundProps) => {
  return (
    <div className={cn("inset-0 -z-10 overflow-hidden pointer-events-none select-none", className)} aria-hidden="true">
      <div className={cn("flex w-full justify-between", staggered ? "h-full" : "h-4/5 mask-[linear-gradient(0deg,transparent_0%,black_100%)]")}>
        <div className="flex h-full w-[35%] overflow-hidden mask-[linear-gradient(270deg,transparent_0%,black_100%)]">
          {BARS.map((bar) => (
            <div
              key={bar}
              style={staggered ? { height: `${96 - bar * 10}%` } : undefined}
              className={cn("h-full flex-1 min-w-7.5 max-w-20.5 opacity-[0.075] bg-[linear-gradient(90deg,var(--color-primary),transparent)]", staggered && "mask-[linear-gradient(black_35%,transparent)]", barClassName)}
            />
          ))}
        </div>

        <div className="flex h-full w-[35%] justify-end overflow-hidden mask-[linear-gradient(90deg,transparent_0%,black_100%)]">
          {BARS.map((bar) => (
            <div
              key={bar}
              style={staggered ? { height: `${26 + bar * 10}%` } : undefined}
              className={cn("h-full flex-1 min-w-7.5 max-w-20.5 opacity-[0.075] bg-[linear-gradient(270deg,var(--color-primary),transparent)]", staggered && "mask-[linear-gradient(black_35%,transparent)]", barClassName)}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default GradientBarsBackground;
