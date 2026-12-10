import { useRef, useState } from "react";
import { useScroll, useTransform, motion } from "motion/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import Media from "@/components/kit/Media";
import LazyVideo from "@/components/kit/LazyVideo";
import { useSiteForm } from "@/components/kit/submitForm";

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
  successText = "Sent, thank you",
  sendingText = "Sending...",
  errorText = "Not sent, please try again",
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
      ref={sectionRef}
      aria-label="Contact section"
      className="relative overflow-hidden h-[90svh] my-20"
    >
      <motion.div className="absolute inset-0" style={{ y: bgY }}>
        {videoSrc ? (
          <LazyVideo src={videoSrc} className="absolute inset-0 w-full h-[120%] object-cover rounded-none" />
        ) : (
          <Media src={imageSrc} alt="" loading="lazy" decoding="async" className="absolute inset-0 w-full h-[120%] object-cover rounded-none" />
        )}
        <div className="absolute inset-0 bg-black/30" />
      </motion.div>

      <div className="relative z-10 flex items-center h-full px-8 md:px-12">
        <div className="mx-auto w-full max-w-6xl px-6">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="w-full md:w-1/2 lg:w-5/12 rounded border border-white/10 bg-white/10 backdrop-blur-xl p-6 md:p-10"
          >
            <h2 className="mb-6 text-2xl md:text-3xl 2xl:text-4xl font-semibold text-white">
              {title}
            </h2>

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
                      "w-full h-13 rounded border border-white/15 bg-white/10 px-5 text-base text-white placeholder:text-white/40 focus:border-accent/50 focus:outline-none",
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
                  rows={textarea.rows || 5}
                  aria-label={textarea.placeholder}
                  className="w-full resize-none rounded border border-white/15 bg-white/10 px-5 py-3 text-base text-white placeholder:text-white/40 focus:border-accent/50 focus:outline-none"
                />
              )}

              <button
                type="submit"
                disabled={form.sent || form.sending}
                aria-live="polite"
                className="flex items-center justify-center w-full h-13 px-6 text-base font-medium rounded bg-background text-foreground cursor-pointer transition-colors hover:bg-background/90 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {form.sent ? successText : form.sending ? sendingText : form.failed ? errorText : buttonText}
              </button>
            </form>

            <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-6">
              <p className="text-base text-white/75">{footerText}</p>
              <a
                href={footerLink.href}
                className="flex items-center gap-2 rounded-full bg-white/15 backdrop-blur-sm p-1.5 pr-5 text-sm font-medium text-white whitespace-nowrap transition-colors hover:bg-white/25"
              >
                <Media src={footerLink.imageSrc} alt="" loading="lazy" decoding="async" className="h-8 w-8 rounded-full object-cover" />
                {footerLink.text}
              </a>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default ContactParallaxCard;
