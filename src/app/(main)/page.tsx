import { AtlasHero } from "@/components/sections/AtlasHero";
import { PopularCourses } from "@/components/sections/PopularCourses";

// Sky gradient, clouds and closing hills come from the (main) layout.
export default function Home() {
  return (
    <>
      <AtlasHero />
      <PopularCourses />
    </>
  );
}
