import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { X, Phone, DollarSign } from "lucide-react";
import CashOfferMultistepForm from "./CashOfferMultistepForm";

export default function CashOfferModal() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const handleOpenModal = (e: MouseEvent) => {
      const target = (e.target as HTMLElement | null)?.closest?.("a[href='#cash-offer'], button[data-action='cash-offer'], a[href='#offer']");
      if (target) {
        e.preventDefault();
        setIsOpen(true);
      }
    };

    const handleCustomEvent = () => setIsOpen(true);

    window.addEventListener("click", handleOpenModal, true);
    window.addEventListener("open-cash-offer-modal", handleCustomEvent);

    return () => {
      window.removeEventListener("click", handleOpenModal, true);
      window.removeEventListener("open-cash-offer-modal", handleCustomEvent);
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  return (
    <>
      {/* Floating Call & Cash Offer Action Bar at bottom of screen */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-90 flex items-center gap-2 p-2 rounded-full bg-slate-900/95 text-white shadow-2xl backdrop-blur-lg border border-slate-700 max-w-[95vw]">
        <a
          href="tel:470-628-7800"
          className="flex items-center gap-2 px-4 py-2 rounded-full bg-blue-600 text-white font-bold text-xs sm:text-sm hover:bg-blue-700 transition-all whitespace-nowrap shadow-md"
        >
          <Phone className="w-4 h-4 text-white" />
          <span>CALL OR TEXT MEL: 470-628-7800</span>
        </a>

        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-800 text-white font-bold text-xs sm:text-sm hover:bg-slate-700 transition-all cursor-pointer whitespace-nowrap border border-slate-600"
        >
          <DollarSign className="w-4 h-4 text-blue-400" />
          <span>Get My Cash Offer</span>
        </button>
      </div>

      {/* Full-Screen Modal */}
      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-1002 flex items-center justify-center p-4 md:p-6 overflow-y-auto bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="relative w-full max-w-4xl my-auto max-h-[92vh] overflow-y-auto rounded-2xl scrollbar-thin"
            >
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="absolute top-4 right-4 z-20 p-2.5 rounded-full bg-background/80 text-foreground hover:bg-background transition-colors cursor-pointer border border-border shadow-md"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>

              <CashOfferMultistepForm onSubmitted={() => {}} compact={false} />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
