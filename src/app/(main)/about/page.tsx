import type { Metadata } from "next";
import { Instructor } from "@/components/sections/Instructor";
import { Reviews } from "@/components/sections/Reviews";

export const metadata: Metadata = {
  title: "ผู้สอน | Warit Biology",
  description:
    "รู้จักพี่ปลื้ม วริศ ฤทธิ์มานะ นักศึกษาแพทย์และติวเตอร์ชีววิทยา ม.ปลาย ผ่านค่าย สอวน. ชีววิทยา ค่าย 1 และค่าย 2 ศูนย์ มช.",
};

export default function AboutPage() {
  return (
    <>
      <Instructor />
      {/* Renders nothing until real reviews exist. */}
      <Reviews />
    </>
  );
}
