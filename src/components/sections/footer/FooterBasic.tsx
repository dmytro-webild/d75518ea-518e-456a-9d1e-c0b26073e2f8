import AppearOnScroll from "@/components/animation/AppearOnScroll";

type FooterLink = {
  label: string;
  href?: string;
  onClick?: () => void;
};

type FooterColumn = {
  title: string;
  items: FooterLink[];
};

const FooterLinkItem = ({ label, href, onClick }: FooterLink) => {
  return (
    <a
      href={href}
      onClick={onClick}
      className="text-base hover:opacity-75 transition-opacity cursor-pointer"
    >
      {label}
    </a>
  );
};

const FooterBasic = ({
  columns,
  leftText,
  rightText,
}: {
  columns: FooterColumn[];
  leftText: string;
  rightText: string;
}) => {
  return (
    <footer
      data-section="footer"
      aria-label="Site footer"
      className="w-full pt-20 pb-10"
    >
      <div className="w-full max-w-6xl px-6 mx-auto">
        <div className="pt-10 border-t border-foreground/15">
          <div className="w-full flex flex-wrap justify-between gap-y-10 mb-10">
            {columns.map((column, index) => (
              <AppearOnScroll key={column.title} variant="slide-up" delay={index * 0.08} className="w-1/2 md:w-auto">
                <div className="flex flex-col items-start gap-3">
                  <h3 className="text-sm opacity-50 truncate">{column.title}</h3>
                  {column.items.map((item) => (
                    <FooterLinkItem key={item.label} label={item.label} href={item.href} onClick={item.onClick} />
                  ))}
                </div>
              </AppearOnScroll>
            ))}
          </div>

          <div className="w-full h-px bg-foreground/20" />

          <div className="w-full flex items-center justify-between pt-5">
            <span className="text-sm opacity-50">{leftText}</span>
            <span className="text-sm opacity-50">{rightText}</span>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default FooterBasic;
