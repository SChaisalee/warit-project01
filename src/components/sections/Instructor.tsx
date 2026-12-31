import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";

// Everything here comes from พี่ปลื้ม's own answers (Dec 2026). Keep it to facts
// he can back up: no student counts or years of teaching unless he confirms them,
// and no medical-school year, which goes out of date every August.
// Owner: one or two paragraphs that introduce him (third person), not his own story.

const results = [
  "สอวน. ชีววิทยา ค่าย 1 และค่าย 2 ศูนย์ มช.",
  "เหรียญทอง การทดสอบอัจฉริยภาพทางชีววิทยา ครั้งที่ 3 (Bioism)",
  "รองชนะเลิศอันดับ 1 MedQuiz KKU 2024",
  "ผู้เข้ารอบชิงชนะเลิศ Biocontest ครั้งที่ 24",
];

export function Instructor() {
  return (
    <section id="instructor" className="py-14 lg:py-24">
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-5 lg:gap-14 lg:px-8">
        <div className="flex justify-center lg:col-span-2">
          <div className="relative h-60 w-60 overflow-hidden rounded-full border-8 border-white bg-gradient-to-br from-brand-100 to-brand-200 shadow-2xl sm:h-72 sm:w-72 lg:h-80 lg:w-80">
            <Image
              src="/instructor-photo.webp"
              alt="พี่ปลื้ม วริศ ฤทธิ์มานะ"
              fill
              priority
              sizes="(min-width: 1024px) 320px, (min-width: 640px) 288px, 240px"
              className="object-cover"
            />
          </div>
        </div>

        {/* The soft shade is the sky's own colour, so it only shows where a cloud
            drifts behind the text: the cloud dims instead of washing it out. */}
        <div className="relative isolate before:absolute before:-inset-4 before:-z-10 before:rounded-[2.5rem] before:bg-[#151923]/85 before:blur-lg before:content-[''] lg:col-span-3">
          <h1 className="text-4xl font-bold leading-tight text-night-ink xl:text-5xl xl:leading-tight">
            <span className="whitespace-nowrap">วริศ ฤทธิ์มานะ</span>{" "}
            <span className="whitespace-nowrap">(พี่ปลื้ม)</span>
          </h1>
          <p className="mt-3 font-medium text-night-accent">
            นักศึกษาแพทย์ และติวเตอร์ชีววิทยา ม.ปลาย
          </p>

          <div className="mt-6 max-w-[65ch] space-y-4 font-medium leading-relaxed text-night-ink">
            <p>
              พี่ปลื้มเริ่มสอนจากติวเช้าที่โรงเรียนและติวโอลิมปิก
              และสอนชีววิทยาต่อเนื่องมาตั้งแต่ปี 2568 จุดเด่นคือการอธิบายเป็นเหตุเป็นผลทีละขั้น
              แกะรากศัพท์ให้เข้าใจที่มา และชี้ให้เห็นภาพรวมว่าแต่ละบทเชื่อมกันอย่างไร
            </p>
            <p>
              จากคนที่เคยอยากเรียนพิเศษแต่ราคาแพงเกินไป <span className="whitespace-nowrap">พี่ปลื้ม</span>จึงตั้งใจทำ BIO Atlas
              ให้เป็นคอร์สที่น้องๆ เข้าใจชีววิทยา ม.ปลาย ได้ทั้งวิชา ในราคาที่เข้าถึงได้
            </p>
          </div>

          <ul className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-x-6">
            {results.map((item) => (
              <li key={item} className="flex items-start gap-2 text-sm font-medium text-night-ink">
                <CheckCircle2
                  className="h-5 w-5 shrink-0 text-night-accent"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <Button
            render={<Link href="/courses/10" />}
            nativeButton={false}
            className="mt-8 h-12 w-full bg-brand-700 px-6 text-base text-white hover:bg-brand-800 sm:w-auto"
          >
            ดูคอร์ส BIO Atlas
            <ArrowRight className="ml-1 h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </section>
  );
}
