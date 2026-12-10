import { useRef, useState } from "react";
import { motion } from "motion/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { useSiteForm } from "@/components/kit/submitForm";
import { Phone, DollarSign, ShieldCheck, Send } from "lucide-react";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type ContactParallaxCardProps = {
  title: string;
  inputs: { name: string; type: string; placeholder: string; required?: boolean }[];
  textarea?: { name: string; placeholder: string; rows?: number; required?: boolean };
  buttonText: string;
  footerText: string;
  footerLink: { text: string; href: string; imageSrc?: string };
  onSubmit?: (data: Record<string, string>) => void;
  successText?: string;
  sendingText?: string;
  errorText?: string;
  imageSrc?: string;
  videoSrc?: string;
};

const ContactParallaxCard = ({
  title,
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

  return (
    <section
      id="contact"
      ref={sectionRef}
      aria-label="Contact section"
      className="relative overflow-hidden bg-slate-50/60 py-20 border-t border-slate-200"
    >
      <div className="relative z-10 w-full max-w-6xl px-6 mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="w-full rounded-2xl border border-slate-200 bg-white p-6 md:p-10 shadow-xl text-slate-900"
        >
          {/* Header Row */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-8 pb-8 border-b border-slate-200">
            <div className="space-y-3">
              <div className="px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider card rounded-full w-fit bg-blue-100 text-blue-800 border border-blue-300 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-blue-600" />
                <span>North Georgia Residential Property Acquisition</span>
              </div>
              <h2 className="text-3xl md:text-5xl font-serif font-bold text-slate-900">
                {title}
              </h2>
              <p className="text-base text-slate-600 font-medium max-w-xl">
                Have questions or prefer to talk directly? Reach out to Mel anytime or submit a quick inquiry below.
              </p>
            </div>

            {/* Direct Contact Call Banner */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <a
                href="tel:470-628-7800"
                className="px-5 py-3 rounded-xl bg-blue-600 text-white text-sm md:text-base font-extrabold hover:bg-blue-700 transition-all flex items-center justify-center gap-2.5 shadow-lg border border-blue-500/20"
              >
                <Phone className="w-4 h-4 text-white" />
                <span>CALL OR TEXT MEL: 470-628-7800</span>
              </a>
              <a
                href="#cash-offer"
                className="px-4 py-3 rounded-xl bg-slate-100 text-slate-800 text-xs md:text-sm font-bold hover:bg-slate-200 transition-all flex items-center justify-center gap-1.5 border border-slate-300"
              >
                <DollarSign className="w-4 h-4 text-blue-600" /> Cash Offer
              </a>
            </div>
          </div>

          {/* Horizontal Contact Form */}
          <form onSubmit={form.onSubmit} className="w-full space-y-4">
            {form.honeypot}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-end">
              {inputs.map((input, idx) => (
                <div key={input.name} className={cn("lg:col-span-3", idx === 0 ? "lg:col-span-3" : "lg:col-span-3")}>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                    {input.placeholder}
                  </label>
                  <input
                    name={input.name}
                    type={input.type}
                    placeholder={input.placeholder}
                    value={formData[input.name] || ""}
                    onChange={(e) => setFormData({ ...formData, [input.name]: e.target.value })}
                    required={input.required}
                    aria-label={input.placeholder}
                    className="w-full h-12 rounded-xl border border-slate-300 bg-slate-50/60 px-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 font-medium transition-all"
                  />
                </div>
              ))}

              {textarea && (
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                    Message / Situation
                  </label>
                  <input
                    name={textarea.name}
                    type="text"
                    placeholder={textarea.placeholder}
                    value={formData[textarea.name] || ""}
                    onChange={(e) => setFormData({ ...formData, [textarea.name]: e.target.value })}
                    required={textarea.required}
                    aria-label={textarea.placeholder}
                    className="w-full h-12 rounded-xl border border-slate-300 bg-slate-50/60 px-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 font-medium transition-all"
                  />
                </div>
              )}

              <div className="sm:col-span-2 lg:col-span-3">
                <button
                  type="submit"
                  disabled={form.sent || form.sending}
                  aria-live="polite"
                  className="w-full h-12 px-5 text-sm md:text-base font-bold rounded-xl bg-blue-600 text-white cursor-pointer transition-all hover:bg-blue-700 disabled:opacity-50 shadow-lg border border-blue-500/20 flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4 text-white" />
                  <span>{form.sent ? successText : form.sending ? sendingText : form.failed ? errorText : buttonText}</span>
                </button>
              </div>
            </div>
          </form>

          {/* Form Footer */}
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-between border-t border-slate-200 pt-5 gap-3">
            <p className="text-xs md:text-sm text-slate-600 font-medium">{footerText}</p>
            <a
              href={footerLink.href}
              className="flex items-center gap-2 rounded-xl bg-blue-50 border border-blue-200 px-4 py-2 text-xs md:text-sm font-bold text-blue-700 hover:text-blue-900 hover:bg-blue-100 transition-colors"
            >
              <Phone className="w-4 h-4 text-blue-600" />
              {footerLink.text}
            </a>
          </div>

          <p className="text-xs text-slate-500 mt-4 leading-relaxed font-medium">
            We Buy Homes Cash is a residential property acquisition company serving North Georgia, not a real estate listing company. Disclosures provided upon offer request.
          </p>
        </motion.div>
      </div>
    </section>
  );
};

export default ContactParallaxCard;
