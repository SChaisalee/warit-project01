import { CONTACT } from "@/lib/site";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

export const metadata = {
  title: "เงื่อนไขการใช้งาน | Warit Biology",
};

export default function TermsPage() {
  return (
    <div className="min-h-[calc(100vh-4rem)]">
      <div className="border-b border-white/60">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-4">
          <nav className="flex items-center gap-1.5 text-sm text-slate-500">
            <Link href="/" className="hover:text-brand-700 transition-colors">
              หน้าแรก
            </Link>
            <ChevronRight className="h-4 w-4" />
            <span className="text-slate-900 font-medium">เงื่อนไขการใช้งาน</span>
          </nav>
        </div>
      </div>

      <article className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
        <h1 className="text-3xl font-bold text-slate-900 mb-2">
          เงื่อนไขการใช้งาน
        </h1>
        <p className="text-sm text-slate-500 mb-8">
          ปรับปรุงล่าสุด: พฤศจิกายน 2569 (ฉบับร่าง — ควรให้ผู้เชี่ยวชาญด้านกฎหมายตรวจสอบก่อนเผยแพร่จริง)
        </p>

        <div className="space-y-6 text-slate-600 leading-relaxed">
          <section>
            <h2 className="text-xl font-semibold text-slate-900 mb-2">
              1. การยอมรับเงื่อนไข
            </h2>
            <p>
              การสมัครสมาชิกหรือใช้งาน Warit Biology ถือว่าท่านยอมรับเงื่อนไขการใช้งานฉบับนี้
              หากท่านไม่เห็นด้วย โปรดงดใช้บริการ
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-slate-900 mb-2">
              2. บัญชีผู้ใช้
            </h2>
            <p>
              ท่านต้องให้ข้อมูลที่ถูกต้องในการสมัคร และรับผิดชอบในการรักษาความลับของรหัสผ่าน
              ห้ามแบ่งปันบัญชีหรือสิทธิ์เข้าถึงคอร์สแก่ผู้อื่น
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-slate-900 mb-2">
              3. การซื้อคอร์สและสิทธิ์การเข้าถึง
            </h2>
            <p>
              เมื่อชำระเงินสำเร็จ ท่านจะได้รับสิทธิ์เข้าถึงคอร์สนั้นแบบตลอดชีพสำหรับการใช้งานส่วนบุคคล
              เนื้อหาทั้งหมดได้รับการคุ้มครองลิขสิทธิ์ ห้ามทำซ้ำ เผยแพร่ บันทึก หรือจำหน่ายต่อ
              ไม่ว่าด้วยวิธีใด
            </p>
            <p className="mt-2">
              <strong className="font-semibold text-slate-800">คอร์สพรีออเดอร์</strong> — คอร์สที่ระบุว่า “พรีออเดอร์”
              เป็นการสั่งจองล่วงหน้าในราคาพิเศษ ท่านจะเข้าเรียนได้เมื่อคอร์สเปิด โดยเราจะแจ้งวันเปิดให้ทราบอีกครั้ง
            </p>
          </section>

          <section id="shipping" className="scroll-mt-24">
            <h2 className="text-xl font-semibold text-slate-900 mb-2">
              4. หนังสือประกอบการเรียนและการจัดส่ง
            </h2>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>จัดส่งเฉพาะที่อยู่ในประเทศไทย ราคาหนังสือที่แสดงรวมค่าจัดส่งแล้ว</li>
              <li>
                จัดส่งผ่าน Flash Express เป็นหลัก และอาจใช้บริษัทขนส่งอื่นตามความเหมาะสมของสถานการณ์
              </li>
              <li>
                เราจะส่งพัสดุให้บริษัทขนส่งภายใน 3–5 วันทำการหลังชำระเงินสำเร็จ
                ระยะเวลาที่พัสดุไปถึงขึ้นอยู่กับบริษัทขนส่งและพื้นที่ปลายทาง
              </li>
              <li>
                หนังสือที่สั่งในรอบพรีออเดอร์จะจัดส่งเมื่อพิมพ์เสร็จ ตามรอบที่เราแจ้ง (ไม่ใช่ภายใน 3–5 วันทำการ)
              </li>
              <li>
                เมื่อจัดส่งแล้ว ท่านดูเลขพัสดุและสถานะได้ที่ “คอร์สของฉัน” หัวข้อ “หนังสือของฉัน”
                และเมื่อได้รับหนังสือแล้ว โปรดถ่ายรูปยืนยันการรับของในหน้าเดียวกัน
              </li>
              <li>
                โปรดตรวจสอบชื่อ เบอร์โทรศัพท์ และที่อยู่ให้ถูกต้องก่อนชำระเงิน หากต้องการแก้ไขที่อยู่
                โปรดติดต่อทีมงานก่อนที่พัสดุจะถูกจัดส่ง
              </li>
              <li>
                หากพัสดุถูกตีกลับเนื่องจากที่อยู่ไม่ถูกต้องหรือไม่มีผู้รับ ผู้ซื้อเป็นผู้รับผิดชอบค่าจัดส่งใหม่
              </li>
              <li>
                หากหนังสือชำรุดเสียหายระหว่างขนส่งหรือสูญหาย โปรดแจ้งทีมงานภายใน 7 วันหลังได้รับพัสดุ
                พร้อมรูปถ่าย เราจะจัดส่งเล่มใหม่ให้โดยไม่มีค่าใช้จ่าย
              </li>
            </ul>
          </section>

          <section id="refund" className="scroll-mt-24">
            <h2 className="text-xl font-semibold text-slate-900 mb-2">
              5. นโยบายการคืนเงิน
            </h2>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong className="font-semibold text-slate-800">คอร์สออนไลน์</strong> —
                เนื่องจากเป็นสินค้าดิจิทัลที่เข้าถึงเนื้อหาได้ทันทีหลังชำระเงิน โดยทั่วไปจึงไม่สามารถ
                ขอคืนเงินได้ เว้นแต่กรณีที่ระบบมีข้อผิดพลาดทำให้ท่านไม่สามารถเข้าถึงคอร์สที่ซื้อได้
                โปรดติดต่อทีมงานภายใน 7 วันนับจากวันที่ชำระเงิน
              </li>
              <li>
                <strong className="font-semibold text-slate-800">หนังสือ</strong> —
                ยกเลิกและขอคืนเงินค่าหนังสือได้ หากหนังสือยังไม่ถูกจัดส่ง เมื่อจัดส่งแล้วไม่สามารถ
                ยกเลิกได้ ยกเว้นกรณีชำรุดหรือสูญหายตามข้อ 4 ซึ่งเราจะจัดส่งเล่มใหม่ให้
              </li>
              <li>
                <strong className="font-semibold text-slate-800">พรีออเดอร์</strong> —
                ยกเลิกและรับเงินคืนเต็มจำนวนได้ก่อนวันเปิดให้เรียน สำหรับหนังสือ ก่อนจัดส่ง
                หลังจากนั้นใช้เงื่อนไขเดียวกับคอร์สออนไลน์และหนังสือด้านบน
              </li>
              <li>ทีมงานจะติดต่อกลับเพื่อดำเนินการคืนเงินเมื่อได้รับคำขอและตรวจสอบแล้ว</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-slate-900 mb-2">
              6. ข้อจำกัดความรับผิด
            </h2>
            <p>
              เราพยายามให้บริการอย่างต่อเนื่องและถูกต้องที่สุด แต่ไม่รับประกันว่าบริการจะปราศจาก
              การหยุดชะงักหรือข้อผิดพลาดโดยสิ้นเชิง
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-slate-900 mb-2">
              7. การติดต่อ
            </h2>
            <p>
              คำถามเกี่ยวกับเงื่อนไขนี้ ติดต่อ{" "}
              {CONTACT.email ? (
                <a href={`mailto:${CONTACT.email}`} className="text-brand-700 hover:underline">
                  {CONTACT.email}
                </a>
              ) : (
                "ผ่านช่องทางติดต่อที่ระบุไว้ด้านล่างของเว็บไซต์"
              )}
            </p>
          </section>
        </div>
      </article>
    </div>
  );
}
