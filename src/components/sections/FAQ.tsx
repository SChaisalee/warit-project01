"use client";

import { motion } from "motion/react";
import { HelpCircle } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { faqs } from "@/lib/data";

export function FAQ() {
  return (
    <section id="faq" className="pt-[4.75rem] pb-20 lg:pt-[5.25rem] lg:pb-28">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.5 }}
          className="text-center mb-8"
        >
          <Badge className="bg-white/70 text-brand-800 border border-white/80 backdrop-blur-md hover:bg-white/70 mb-3">
            <HelpCircle className="h-3.5 w-3.5 mr-1.5" />
            คำถามที่พบบ่อย
          </Badge>
          <h2 className="text-3xl sm:text-4xl font-bold text-night-ink mb-2">
            มีคำถาม? เรามีคำตอบ
          </h2>
          <p className="text-night-body">
            รวบรวมคำถามที่ผู้เรียนสอบถามเข้ามาบ่อยที่สุด
            หากไม่พบคำตอบที่ต้องการ ติดต่อเราได้ทางช่องทางด้านล่างของหน้า
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-50px" }}
          transition={{ duration: 0.5, delay: 0.1 }}
        >
          <Accordion className="space-y-3">
            {faqs.map((faq, i) => (
              <AccordionItem
                key={i}
                value={`item-${i}`}
                className="border border-slate-200 rounded-xl px-5 bg-white hover:border-brand-200 transition-colors data-open:border-brand-300 data-open:shadow-sm"
              >
                <AccordionTrigger className="text-left text-slate-900 font-medium py-5 hover:no-underline hover:text-brand-700">
                  {faq.q}
                </AccordionTrigger>
                <AccordionContent className="text-slate-600 leading-relaxed pb-5 whitespace-pre-line">
                  {faq.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </motion.div>
      </div>
    </section>
  );
}
