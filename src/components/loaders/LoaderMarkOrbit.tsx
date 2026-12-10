"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useHeadphonesLoaded } from "@/components/kit/headphoneStore";

type LoaderMarkOrbitProps = { logoPath: string; brand?: string; longest?: number };

const LoaderMarkOrbit = ({ logoPath, brand = "Brand", longest = 12 }: LoaderMarkOrbitProps) => {
  const loaded = useHeadphonesLoaded();
  const reduce = useReducedMotion() ?? false;
  const [late, setLate] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setLate(true), longest * 1000);
    return () => window.clearTimeout(id);
  }, [longest]);

  return (
    <AnimatePresence>
      {!loaded && !late && (
        <motion.div
          role="status"
          aria-label={`Loading ${brand}`}
          exit={{ opacity: 0, transition: { duration: 0.35, delay: 0.15, ease: "easeOut" } }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-background text-foreground"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.4 } }}
            exit={{ opacity: 0, scale: reduce ? 1 : 0.85, transition: { duration: 0.25, ease: "easeIn" } }}
            className="relative flex size-60 items-center justify-center lg:size-96"
          >
            <svg aria-hidden="true" viewBox="0 0 363 363" fill="none" className="absolute inset-0 size-full animate-spin [animation-duration:4s] motion-reduce:animate-none">
              <defs>
                <linearGradient id="loader-orbit" x1="209.456" y1="333.472" x2="48.035" y2="333.472" gradientUnits="userSpaceOnUse">
                  <stop stopColor="currentColor" stopOpacity="0" />
                  <stop offset="1" stopColor="currentColor" />
                </linearGradient>
              </defs>
              <circle cx="181.5" cy="181.5" r="181" stroke="currentColor" strokeOpacity="0.12" />
              <path d="M209.456 360.864C179.949 365.44 149.771 362.637 121.608 352.706C93.4442 342.775 68.1699 326.024 48.0352 303.944" stroke="url(#loader-orbit)" strokeWidth="1.5" />
            </svg>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="size-20 -translate-y-[10%] lg:size-28">
              <path d={logoPath} />
            </svg>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default LoaderMarkOrbit;
