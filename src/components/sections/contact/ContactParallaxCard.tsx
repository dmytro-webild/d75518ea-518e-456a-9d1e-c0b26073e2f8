import { useRef, useState } from "react";
import { useScroll, useTransform, motion } from "motion/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import Media from "@/components/kit/Media";
import LazyVideo from "@/components/kit/LazyVideo";
import { useSiteForm } from "@/components/kit/submitForm";
import { Phone, DollarSign, ShieldCheck } from "lucide-react";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type ContactParallaxCardProps = {
  title: string;
  inputs: { name: string; type: string; placeholder: string; required?: boolean }[];
  textarea?: { name: string; placeholder: string; rows?: number; required?: boolean };
  buttonText: string;
  footerText: string;
  footerLink: { text: string; href: string; imageSrc: string };
  onSubmit?: (data: Record<string, string>) => void;
  successText?: string;
  sendingText?: string;
  errorText?: string;
} & ({ imageSrc: string; videoSrc?: never } | { videoSrc: string; imageSrc?: never });

const ContactParallaxCard = ({
  title,
  imageSrc,
  videoSrc,
  inputs,
  textarea,
  buttonText,
  footerText,
  footerLink,
  onSubmit,
  successText = "Thank you! Mel will review your information and call/text you shortly.",
  sendingText = "Sending message to Mel...",
  errorText = "Not sent, please try again or call 470-628-7800",
}: ContactParallaxCardProps) => {
  const sectionRef = useRef<HTMLDivElement>(null);

  const [formData, setFormData] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    inputs.forEach((input) => {
      initial[input.name] = "";
    });
    if (textarea) {
      initial[textarea.name] = "";
    }
    return initial;
  });

  const form = useSiteForm(() => {
    onSubmit?.(formData);
    const reset: Record<string, string> = {};
    inputs.forEach((input) => {
      reset[input.name] = "";
    });
    if (textarea) {
      reset[textarea.name] = "";
    }
    setFormData(reset);
  });

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "end start"],
  });
  const bgY = useTransform(scrollYProgress, [0, 1], ["-10%", "10%"]);

  return (
    <section
      id="contact"
      ref={sectionRef}
      aria-label="Contact section"
      className="relative overflow-hidden min-h-[90svh] py-16 my-20 flex items-center"
    >
      <motion.div className="absolute inset-0" style={{ y: bgY }}>
        {videoSrc ? (
          <LazyVideo src={videoSrc} className="absolute inset-0 w-full h-[120%] object-cover rounded-none" />
        ) : (
          <Media src={imageSrc} alt="" loading="lazy" decoding="async" className="absolute inset-0 w-full h-[120%] object-cover rounded-none" />
        )}
        <div className="absolute inset-0 bg-black/60" />
      </motion.div>

      <div className="relative z-10 flex items-center w-full px-6 md:px-12 py-8">
        <div className="mx-auto w-full max-w-6xl">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="w-full md:w-8/12 lg:w-6/12 rounded-2xl border border-white/20 bg-black/60 backdrop-blur-2xl p-6 md:p-10 shadow-2xl text-white"
          >
            <div className="mb-6 space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-accent flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" /> North Georgia Residential Property Acquisition
              </span>
              <h2 className="text-3xl md:text-4xl font-serif font-bold text-white">
                {title}
              </h2>
              <p className="text-sm text-white/80 leading-relaxed">
                Have questions or prefer to talk directly? Reach out to Mel anytime or submit a quick inquiry below.
              </p>
            </div>

            {/* CALL OR TEXT MEL Banner */}
            <div className="mb-6 p-4 rounded-xl bg-accent text-accent-foreground flex items-center justify-between gap-3 shadow-lg">
              <div className="space-y-0.5">
                <span className="text-xs font-bold uppercase tracking-wider block opacity-90">Direct Contact Line</span>
                <a
                  href="tel:470-628-7800"
                  className="text-lg md:text-xl font-extrabold hover:underline flex items-center gap-2"
                >
                  <Phone className="w-5 h-5" />
                  CALL OR TEXT MEL: 470-628-7800
                </a>
              </div>
              <a
                href="#cash-offer"
                className="hidden sm:flex items-center gap-1 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-bold whitespace-nowrap shadow hover:opacity-90"
              >
                <DollarSign className="w-3.5 h-3.5 text-accent" /> Cash Offer
              </a>
            </div>

            <form onSubmit={form.onSubmit} className="flex flex-col gap-4">
              {form.honeypot}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {inputs.map((input, index) => (
                  <input
                    key={input.name}
                    name={input.name}
                    type={input.type}
                    placeholder={input.placeholder}
                    value={formData[input.name] || ""}
                    onChange={(e) => setFormData({ ...formData, [input.name]: e.target.value })}
                    required={input.required}
                    aria-label={input.placeholder}
                    className={cn(
                      "w-full h-12 rounded-lg border border-white/20 bg-white/10 px-4 text-sm text-white placeholder:text-white/50 focus:border-accent focus:outline-none",
                      inputs.length % 2 === 1 && index === inputs.length - 1 && "md:col-span-2"
                    )}
                  />
                ))}
              </div>

              {textarea && (
                <textarea
                  name={textarea.name}
                  placeholder={textarea.placeholder}
                  value={formData[textarea.name] || ""}
                  onChange={(e) => setFormData({ ...formData, [textarea.name]: e.target.value })}
                  required={textarea.required}
                  rows={textarea.rows || 4}
                  aria-label={textarea.placeholder}
                  className="w-full resize-none rounded-lg border border-white/20 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-white/50 focus:border-accent focus:outline-none"
                />
              )}

              <button
                type="submit"
                disabled={form.sent || form.sending}
                aria-live="polite"
                className="flex items-center justify-center w-full h-12 px-6 text-base font-bold rounded-xl bg-accent text-accent-foreground cursor-pointer transition-all hover:opacity-95 disabled:opacity-50 shadow-lg"
              >
                {form.sent ? successText : form.sending ? sendingText : form.failed ? errorText : buttonText}
              </button>
            </form>

            <div className="mt-6 flex flex-col sm:flex-row items-center justify-between border-t border-white/15 pt-5 gap-3">
              <p className="text-xs text-white/80">{footerText}</p>
              <a
                href={footerLink.href}
                className="flex items-center gap-2 rounded-full bg-white/15 border border-white/20 p-1.5 pr-4 text-xs font-bold text-white whitespace-nowrap transition-colors hover:bg-white/25"
              >
                <Media src={footerLink.imageSrc} alt="" loading="lazy" decoding="async" className="h-7 w-7 rounded-full object-cover" />
                {footerLink.text}
              </a>
            </div>

            <p className="text-[11px] text-white/50 mt-4 leading-tight">
              We Buy Homes Cash is a residential property acquisition company serving North Georgia, not a real estate listing company. Disclosures provided upon offer request.
            </p>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default ContactParallaxCard;
