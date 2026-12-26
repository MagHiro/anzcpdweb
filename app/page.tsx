import Image from "next/image";
import Link from "next/link";
import { HomeTestimonials } from "@/components/home-testimonials";
import { ArrowRight, ArrowUpRight } from "@/components/icon";
import { ClassCard, Container, EmptyState, LinkButton, Section } from "@/components/ui";
import { getCategories, getPublishedClasses } from "@/server/catalogue/queries";
import { getPublishedTestimonials } from "@/server/feedback/testimonials";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let classes: Awaited<ReturnType<typeof getPublishedClasses>> = [];
  let categories: Awaited<ReturnType<typeof getCategories>> = [];
  let unavailable = false;
  const [catalogue, testimonials] = await Promise.all([
    Promise.all([getPublishedClasses({ time: "upcoming", pageSize: 4 }), getCategories()]).catch(() => null),
    getPublishedTestimonials().catch(() => []),
  ]);
  if (catalogue) [classes, categories] = catalogue;
  else unavailable = true;
  const topics = categories;
  const jurisdictions = [{ code: "AU", name: "Australia" }, { code: "NZ", name: "New Zealand" }] as const;
  return <>
    <section className="home-hero"><Container className="home-hero-layout">
      <div className="home-intro">
        <span className="eyebrow">Australia &amp; New Zealand</span>
        <h1>CPD for migration professionals</h1>
        <p>Explore classes for registered migration agents, licensed immigration advisers and legal practitioners.</p>
        <div className="home-hero-actions">
          <Link href="/classes" className="home-hero-primary focus-ring">Browse classes <ArrowUpRight size={18} /></Link>
          <Link href="/cpd-requirements" className="home-hero-secondary focus-ring">CPD requirements <ArrowRight size={16} /></Link>
        </div>
      </div>
      <nav aria-label="Explore by country" className="home-destinations">
        {jurisdictions.map(({ code, name }) => {
          const path = code === "AU" ? "/australia" : "/new-zealand";
          return <Link key={code} href={path} className="focus-ring">
            <Image src={path + ".jpg"} alt="" fill sizes="(max-width: 767px) 46vw, (max-width: 1280px) 25vw, 320px" preload />
            <span>{name} <ArrowUpRight size={16} /></span>
          </Link>;
        })}
      </nav>
    </Container></section>
    <section className="home-classes" aria-labelledby="home-classes-title">
      <Container>
        <div className="home-classes-header">
          <h2 id="home-classes-title">Upcoming classes</h2>
          <Link href="/classes" className="home-classes-link focus-ring">View all classes <ArrowUpRight size={18} /></Link>
        </div>
        {classes.length ? <div className="class-schedule-grid">
          {classes.map(item => <ClassCard key={item.id} item={item} variant="schedule" />)}
        </div> : <EmptyState title={unavailable ? "Classes are temporarily unavailable" : "No upcoming classes"} description={unavailable ? "Try again shortly." : "Check back for new dates, or see the CPD guide."} action={<LinkButton href={unavailable ? "/classes" : "/cpd-requirements"} variant="secondary">{unavailable ? "Open the catalogue" : "Read the CPD guide"}</LinkButton>} />}
      </Container>
    </section>
    <Section aria-labelledby="home-topics-title"><Container>
      <div className="home-topics">
        <div className="home-topics-intro">
          <h2 id="home-topics-title">Browse by topic</h2>
          <Link href="/cpd-requirements" className="ink-link focus-ring">CPD guide <ArrowUpRight size={17} /></Link>
        </div>
        <div className="home-topics-directory">
          {topics.length ? jurisdictions.map(({ code, name }) => {
            const entries = topics.filter(topic => topic.country === code);
            return entries.length > 0 && <div key={code}>
              <h3>{name}</h3>
              <ul>{entries.map(topic => <li key={topic.id}>
                <Link href={{ pathname: "/classes", query: { country: code, category: topic.slug } }} className="home-topic-link focus-ring">
                  <span>{topic.name}</span><span className="home-topic-arrow"><ArrowUpRight size={16} /></span>
                </Link>
              </li>)}</ul>
            </div>;
          }) : <p>{unavailable ? "Topics are temporarily unavailable." : "No topics listed yet."}</p>}
        </div>
      </div>
    </Container></Section>
    {testimonials.length > 0 && <HomeTestimonials testimonials={testimonials} />}
    <Section aria-labelledby="home-account-title"><Container>
      <div className="home-account-panel">
        <div>
          <h2 id="home-account-title">Already booked?</h2>
          <p>Sign in to see your bookings, download receipts and access class materials and recordings when they’re available.</p>
        </div>
        <Link href="/account" className="site-signin focus-ring">My account <span className="site-signin-arrow"><ArrowUpRight size={16} /></span></Link>
      </div>
    </Container></Section>
  </>;
}
