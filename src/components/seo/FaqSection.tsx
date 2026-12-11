import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { safeJsonLd } from "@contracts/cottage-seo";

export function FaqSection({
  title = "Частые вопросы",
  items,
}: {
  title?: string;
  items: { question: string; answer: string }[];
}) {
  if (items.length === 0) return null;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  return (
    <section className="mt-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />
      <h2 className="font-display text-2xl font-bold text-[#1f1f1f] sm:text-3xl">{title}</h2>
      <Accordion type="single" collapsible className="mt-6 divide-y divide-[#e3e7e4] border-y border-[#e3e7e4]">
        {items.map((item, i) => (
          <AccordionItem key={item.question} value={`faq-${i}`} className="border-none px-1">
            <AccordionTrigger className="py-5 text-left text-base font-medium text-[#1f1f1f] hover:text-[#1f7567] hover:no-underline">
              {item.question}
            </AccordionTrigger>
            <AccordionContent className="pb-5 text-sm leading-relaxed text-[#1f1f1f]/65">
              {item.answer}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}
