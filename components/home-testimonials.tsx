"use client";

import { useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ArrowRight } from "@/components/icon";
import { Container } from "@/components/ui";
import type { getPublishedTestimonials } from "@/server/feedback/testimonials";
import styles from "./home-testimonials.module.css";

type Testimonials = Awaited<ReturnType<typeof getPublishedTestimonials>>;

export function HomeTestimonials({ testimonials }: { testimonials: Testimonials }) {
  const [selection, setSelection] = useState({ index: 0, direction: 0 });
  const figure = useRef<HTMLElement>(null);
  const total = testimonials.length;
  const index = Math.min(selection.index, total - 1);
  const testimonial = testimonials[index];

  useLayoutEffect(() => {
    if (!figure.current || !selection.direction) return;
    const motion = gsap.matchMedia();
    const element = figure.current;
    motion.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.fromTo(element, { x: selection.direction * 18, opacity: 0 }, {
        x: 0, opacity: 1, duration: .42, ease: "power3.out", clearProps: "opacity,transform",
      });
    });
    return () => motion.revert();
  }, [index, selection.direction]);

  if (!testimonial) return null;

  function move(direction: number) {
    setSelection({ index: (index + direction + total) % total, direction });
  }

  return <section className={styles.section} aria-labelledby="home-testimonials-title">
    <Container className={styles.layout}>
      <div className={styles.heading}>
        <p className={styles.eyebrow}>Class feedback</p>
        <h2 id="home-testimonials-title">What participants say</h2>
        {total > 1 && <div className={styles.controls}>
          <span className={styles.counter} aria-hidden="true">{String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}</span>
          <button type="button" className="focus-ring" aria-label="Previous testimonial" onClick={() => move(-1)}><ArrowRight size={18} className={styles.previous} /></button>
          <button type="button" className="focus-ring" aria-label="Next testimonial" onClick={() => move(1)}><ArrowRight size={18} /></button>
        </div>}
      </div>
      <div className={styles.paper} aria-live="polite" aria-atomic="true" data-motion>
        <span className={styles.quoteMark} aria-hidden="true">“</span>
        <figure key={index} ref={figure} className={styles.figure}>
          {total > 1 && <span className={styles.srOnly}>Testimonial {index + 1} of {total}</span>}
          <div className={styles.stars} role="img" aria-label={`${testimonial.stars} out of 5 stars`}>
            {Array.from({ length: 5 }, (_, star) => <span aria-hidden="true" key={star}>{star < testimonial.stars ? "★" : "☆"}</span>)}
          </div>
          <blockquote>{testimonial.quote}</blockquote>
          <figcaption>
            <strong>{testimonial.participantName}</strong>
            <span>{testimonial.className}</span>
          </figcaption>
        </figure>
      </div>
    </Container>
  </section>;
}
