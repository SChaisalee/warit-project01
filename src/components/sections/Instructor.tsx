import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";

// Everything here comes from พี่ปลื้ม's own answers (Dec 2026). Keep it to facts
// he can back up: no student counts or years of teaching unless he confirms them,
// and no medical-school year, which goes out of date every August.

const facts = [
  "สอวน. ชีววิทยา ค่าย 1 และค่าย 2 ศูนย์ มช. (2567–2568)",
  "เหรียญทอง การทดสอบอัจฉริยภาพทางชีววิทยา ครั้งที่ 3 (Bioism)",
  "สอนชีวะต่อเนื่องตั้งแต่ปี 2568",
];

const methods = [
  { title: "ไล่เป็นลำดับ", text: "เพราะเกิดสิ่งนี้ สิ่งนั้นถึงเกิดตามมา" },
  { title: "แกะรากศัพท์", text: "ให้รู้ว่าศัพท์ยากๆ มาจากไหน" },
  { title: "เห็นภาพรวม", text: "รู้ตลอดว่ากำลังเรียนอยู่ตรงไหนของทั้งวิชา" },
];

const awards = [
  {
    title: "รองชนะเลิศอันดับ 1 MedQuiz KKU 2024",
    detail: "คณะแพทยศาสตร์ มหาวิทยาลัยขอนแก่น",
  },
  {
    title: "ผู้เข้ารอบชิงชนะเลิศ Biocontest ครั้งที่ 24",
    detail: "การแข่งขันตอบปัญหาชีววิทยาชิงถ้วยพระราชทาน",
  },
];

export function Instructor() {
  return (
    <section id="instructor" className="py-14 lg:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Who he is and what he does for you */}
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-5 lg:gap-14">
          <div className="flex justify-center lg:col-span-2">
            <div className="relative h-60 w-60 overflow-hidden rounded-full border-8 border-white bg-gradient-to-br from-brand-100 to-brand-200 shadow-2xl sm:h-72 sm:w-72 lg:h-80 lg:w-80">
              <Image
                src="/instructor.png"
                alt="พี่ปลื้ม วริศ ฤทธิ์มานะ"
                fill
                priority
                sizes="(min-width: 1024px) 320px, (min-width: 640px) 288px, 240px"
                className="object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-3">
            <h1 className="text-4xl font-bold text-night-ink sm:text-5xl">พี่ปลื้ม</h1>
            <p className="mt-3 text-night-accent">
              วริศ ฤทธิ์มานะ · นักศึกษาแพทย์ และติวเตอร์ชีววิทยา ม.ปลาย
            </p>
            <p className="mt-5 text-balance text-2xl font-semibold leading-snug text-night-ink sm:text-3xl sm:leading-snug">
              พาน้องเห็นชีวะ ม.ปลาย ทั้งวิชาเป็นแผนที่เดียว
            </p>
            <ul className="mt-6 space-y-3">
              {facts.map((fact) => (
                <li key={fact} className="flex items-start gap-2.5 text-night-body">
                  <CheckCircle2
                    className="mt-0.5 h-5 w-5 shrink-0 text-night-accent"
                    aria-hidden="true"
                  />
                  <span>{fact}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* His story */}
        <div className="mt-16 rounded-3xl border border-white/80 bg-white/95 px-6 py-9 shadow-xl shadow-slate-900/10 sm:px-10 lg:mt-20 lg:grid lg:grid-cols-5 lg:gap-14 lg:px-14 lg:py-14">
          <h2 className="text-balance text-2xl font-bold leading-snug text-brand-900 sm:text-3xl sm:leading-snug lg:col-span-2">
            จากคนที่หาคอร์สที่ใช่ไม่เจอ
          </h2>
          <div className="mt-5 max-w-[65ch] space-y-5 leading-relaxed text-slate-700 lg:col-span-3 lg:mt-0">
            <p>
              ตอน ม.ปลาย พี่อยากเรียนพิเศษ แต่ราคาแพงเกินไป พี่พอเรียนเองได้ระดับหนึ่ง
              ไม่ได้ต้องการเรียนตัวต่อตัว แค่อยากได้คอร์สที่เหมาะกับตัวเอง
            </p>
            <p>
              พี่ไม่ถูกกับฟิสิกส์ เคมี และเลขเลย แต่พอเป็นชีวะกลับว้าว
              เพราะได้เข้าใจร่างกายและชีวิตในแบบที่ไม่เคยรู้มาก่อน
            </p>
            <p>
              พี่เริ่มสอนจากติวเช้าที่โรงเรียนและติวโอลิมปิก เรื่องแรกๆ คือเรื่องพืช
              น้องๆ บอกว่าสอนดี เลยสอนมาเรื่อยๆ จนมาเป็น BIO Atlas
              คอร์สที่อยากให้น้องเข้าใจเนื้อหาได้มากที่สุด โดยไม่ต้องมานั่งคิดว่าเงินจะพอไหม
            </p>
          </div>
        </div>

        {/* Dark panel: keeps the drifting clouds from washing out the text */}
        <div className="mt-6 rounded-3xl border border-white/10 bg-slate-950/75 px-6 py-9 sm:px-10 lg:mt-8 lg:px-14 lg:py-14">
          {/* How he teaches */}
          <h2 className="text-2xl font-bold text-night-ink sm:text-3xl">พี่ปลื้มสอนยังไง</h2>
          <dl className="mt-6 grid grid-cols-1 border-t border-white/15 md:grid-cols-3 md:gap-10">
            {methods.map((m) => (
              <div
                key={m.title}
                className="border-b border-white/15 py-5 last:border-b-0 md:border-b-0 md:py-6"
              >
                <dt className="text-xl font-semibold text-night-ink">{m.title}</dt>
                <dd className="mt-1.5 leading-relaxed text-night-body">{m.text}</dd>
              </div>
            ))}
          </dl>

          {/* Results, then the course */}
          <h2 className="mt-12 text-2xl font-bold text-night-ink sm:text-3xl">ผลงาน</h2>
          <ul className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-10">
            {awards.map((a) => (
              <li key={a.title} className="flex items-start gap-3">
                <Trophy className="mt-1 h-5 w-5 shrink-0 text-gold-400" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-night-ink">{a.title}</p>
                  <p className="mt-0.5 text-sm text-night-muted">{a.detail}</p>
                </div>
              </li>
            ))}
          </ul>
          <Button
            render={<Link href="/courses/10" />}
            nativeButton={false}
            className="mt-10 h-12 w-full bg-brand-700 px-6 text-base text-white hover:bg-brand-800 sm:w-auto"
          >
            ดูคอร์ส BIO Atlas
            <ArrowRight className="ml-1 h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </section>
  );
}
