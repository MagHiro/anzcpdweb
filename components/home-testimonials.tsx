"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { ArrowRight } from "@/components/icon";
import { Button, Container, Section } from "@/components/ui";
import type { getPublishedTestimonials } from "@/server/feedback/testimonials";
import styles from "./home-testimonials.module.css";

type Testimonials = Awaited<ReturnType<typeof getPublishedTestimonials>>;

export function HomeTestimonials({ testimonials }: { testimonials: Testimonials }) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [navigation, setNavigation] = useState({ previous: false, next: false });

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    function updateNavigation() {
      if (!viewport) return;
      const previous = viewport.scrollLeft > 1;
      const next = viewport.scrollLeft + viewport.clientWidth < viewport.scrollWidth - 1;
      setNavigation(current => current.previous === previous && current.next === next ? current : { previous, next });
    }
    const observer = new ResizeObserver(updateNavigation);
    observer.observe(viewport);
    viewport.addEventListener("scroll", updateNavigation, { passive: true });
    return () => {
      observer.disconnect();
      viewport.removeEventListener("scroll", updateNavigation);
    };
  }, [testimonials.length]);

  if (!testimonials.length) return null;

  function move(direction: number) {
    const viewport = viewportRef.current;
    if (!viewport || (direction < 0 ? !navigation.previous : !navigation.next)) return;
    const [first, second] = Array.from(viewport.children) as HTMLElement[];
    if (!first || !second) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    viewport.scrollBy({ left: direction * (second.offsetLeft - first.offsetLeft), behavior: reducedMotion ? "instant" : "smooth" });
  }

  return <Section className={styles.section} aria-labelledby="home-testimonials-title">
    <Container>
      <div className={styles.header}>
        <h2 id="home-testimonials-title">What participants say</h2>
        <div className={styles.controls} hidden={!navigation.previous && !navigation.next}>
          <Button type="button" variant="secondary" size="sm" className={styles.control} aria-label="Previous testimonial" aria-controls="home-testimonial-cards" aria-disabled={!navigation.previous} onClick={() => move(-1)}><ArrowRight size={18} className={styles.previous} /></Button>
          <Button type="button" variant="secondary" size="sm" className={styles.control} aria-label="Next testimonial" aria-controls="home-testimonial-cards" aria-disabled={!navigation.next} onClick={() => move(1)}><ArrowRight size={18} /></Button>
        </div>
      </div>
      <div id="home-testimonial-cards" ref={viewportRef} className={styles.viewport} data-motion>
        {testimonials.map((testimonial, index) => <figure key={index} className={styles.card}>
          <div className={styles.stars} role="img" aria-label={`${testimonial.stars} out of 5 stars`}>
            {Array.from({ length: 5 }, (_, star) => <span aria-hidden="true" key={star}>{star < testimonial.stars ? "★" : "☆"}</span>)}
          </div>
          <blockquote>{testimonial.quote}</blockquote>
          <figcaption>
            <strong>{testimonial.participantName}</strong>
            <span>{testimonial.className}</span>
          </figcaption>
        </figure>)}
      </div>
    </Container>
  </Section>;
}
