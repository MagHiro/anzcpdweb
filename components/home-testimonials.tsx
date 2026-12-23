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
      <div className={styles.panel}>
        <div className={styles.header}>
          <div>
            <p className={styles.eyebrow}>Class feedback</p>
            <h2 id="home-testimonials-title">What participants say</h2>
            <p className={styles.intro}>What attendees took away from our CPD classes.</p>
          </div>
          <div className={styles.controls} hidden={!navigation.previous && !navigation.next}>
            <Button type="button" variant="secondary" size="sm" className={styles.control} aria-label="Previous testimonial" aria-controls="home-testimonial-cards" aria-disabled={!navigation.previous} onClick={() => move(-1)}><ArrowRight size={18} className={styles.previous} /></Button>
            <Button type="button" variant="secondary" size="sm" className={styles.control} aria-label="Next testimonial" aria-controls="home-testimonial-cards" aria-disabled={!navigation.next} onClick={() => move(1)}><ArrowRight size={18} /></Button>
          </div>
        </div>
        <div id="home-testimonial-cards" ref={viewportRef} className={styles.viewport} data-motion>
          {testimonials.map((testimonial, index) => {
            const initials = testimonial.participantName.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join("");
            return <figure key={index} className={styles.card}>
              <div className={styles.rating} role="img" aria-label={`${testimonial.stars} out of 5 stars`}>
                <span className={styles.stars} aria-hidden="true">{"★".repeat(testimonial.stars)}{"☆".repeat(5 - testimonial.stars)}</span>
                <span className={styles.score} aria-hidden="true">{testimonial.stars}/5</span>
              </div>
              <blockquote>{testimonial.quote}</blockquote>
              <figcaption>
                <span className={styles.initials} aria-hidden="true">{initials}</span>
                <div className={styles.attribution}>
                  <strong>{testimonial.participantName}</strong>
                  <span>{testimonial.className}</span>
                </div>
              </figcaption>
            </figure>;
          })}
        </div>
      </div>
    </Container>
  </Section>;
}
