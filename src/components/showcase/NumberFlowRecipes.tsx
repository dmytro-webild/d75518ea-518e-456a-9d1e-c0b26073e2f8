"use client";

import { useEffect, useRef, useState } from "react";
import NumberFlow from "@/components/vendor/NumberFlow";

interface NumberFlowRecipesProps {
  monthlyPrice?: number;
  yearlyPrice?: number;
  currency?: string;
  monthlyLabel?: string;
  yearlyLabel?: string;
  statFrom?: number;
  statTo?: number;
  statLabel?: string;
  className?: string;
  ariaLabel?: string;
}

const NumberFlowRecipes = ({
  monthlyPrice = 29,
  yearlyPrice = 240,
  currency = "USD",
  monthlyLabel = "Monthly",
  yearlyLabel = "Yearly",
  statFrom = 104238,
  statTo = 128476,
  statLabel = "Projects shipped",
  className = "",
  ariaLabel = "Animated numbers",
}: NumberFlowRecipesProps) => {
  const [yearly, setYearly] = useState(false);
  const [statValue, setStatValue] = useState(statFrom);
  const statRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setStatValue(statFrom);
    const node = statRef.current;
    if (!node) return;
    if (!("IntersectionObserver" in window)) {
      setStatValue(statTo);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setStatValue(statTo);
        observer.disconnect();
      },
      { threshold: 0.5 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [statFrom, statTo]);

  return (
    <div aria-label={ariaLabel} className={`w-full bg-background text-foreground ${className}`}>
      <section className="flex h-svh w-full flex-col items-center justify-center gap-[2rem]">
        <NumberFlow
          value={yearly ? yearlyPrice : monthlyPrice}
          format={{ style: "currency", currency, maximumFractionDigits: 0 }}
          suffix={yearly ? "/yr" : "/mo"}
          className="font-heading text-[clamp(3.5rem,12vw,9rem)] leading-[0.9] [font-variant-numeric:tabular-nums] [--number-flow-mask-height:0.12em] [--number-flow-mask-width:0.18em]"
        />
        <div role="group" aria-label="Billing period" className="flex gap-[0.25rem] rounded-full bg-card p-[0.25rem]">
          <button
            type="button"
            aria-pressed={!yearly}
            onClick={() => setYearly(false)}
            className="cursor-pointer rounded-full px-[1.25rem] py-[0.625rem] text-[1rem] leading-none text-muted-foreground transition-colors duration-300 aria-pressed:bg-foreground aria-pressed:text-background"
          >
            {monthlyLabel}
          </button>
          <button
            type="button"
            aria-pressed={yearly}
            onClick={() => setYearly(true)}
            className="cursor-pointer rounded-full px-[1.25rem] py-[0.625rem] text-[1rem] leading-none text-muted-foreground transition-colors duration-300 aria-pressed:bg-foreground aria-pressed:text-background"
          >
            {yearlyLabel}
          </button>
        </div>
      </section>
      <section className="flex h-svh w-full items-center justify-center">
        <div ref={statRef} className="flex flex-col items-center gap-[1rem]">
          <NumberFlow
            value={statValue}
            format={{ maximumFractionDigits: 0 }}
            className="font-heading text-[clamp(3.5rem,12vw,9rem)] leading-[0.9] [font-variant-numeric:tabular-nums] [--number-flow-mask-height:0.12em] [--number-flow-mask-width:0.18em]"
          />
          <p className="m-0 text-[1rem] text-muted-foreground">{statLabel}</p>
        </div>
      </section>
    </div>
  );
};

export default NumberFlowRecipes;
