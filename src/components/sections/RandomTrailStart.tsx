"use client";

import { useLayoutEffect } from "react";

// The home trail starts at a random point of its lap (the --trail-start
// animation delay on <html>). A full page load sets it with the inline script
// in AtlasHero, before the first paint. Coming back to the home page inside
// the site doesn't run that script again, so later visits pick a new start
// here, before the browser paints.
let firstMount = true;

export function RandomTrailStart({ lapSeconds }: { lapSeconds: number }) {
  useLayoutEffect(() => {
    const style = document.documentElement.style;
    if (firstMount && style.getPropertyValue("--trail-start")) {
      firstMount = false;
      return;
    }
    firstMount = false;
    style.setProperty("--trail-start", `-${(Math.random() * lapSeconds).toFixed(1)}s`);
  }, [lapSeconds]);
  return null;
}
