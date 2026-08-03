"use client";
import { useState } from "react";
import type { ReportImage } from "@/lib/api";

/**
 * Report figures — real images the engine sourced (a Wikimedia lead image, source
 * photos). Any image that fails to load is removed, so a dead link never leaves a
 * broken frame in the report.
 */
function Figure({ img }: { img: ReportImage }) {
  const [ok, setOk] = useState(true);
  if (!ok) return null;
  return (
    <figure className="figure">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={img.url} alt={img.caption || "figure"} loading="lazy" onError={() => setOk(false)} />
      {(img.caption || img.credit) && (
        <figcaption>
          {img.caption}
          {img.credit ? <span className="figure-credit"> — {img.credit}</span> : null}
        </figcaption>
      )}
    </figure>
  );
}

export function Figures({ images }: { images: ReportImage[] }) {
  if (!images?.length) return null;
  return (
    <div className={`figures${images.length === 1 ? " one" : ""}`}>
      {images.map((img, i) => <Figure key={i} img={img} />)}
    </div>
  );
}
