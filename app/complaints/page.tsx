import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "@/components/icon";
import { Container, LinkButton, Section } from "@/components/ui";

export const metadata: Metadata = { title: "Complaints and resolution", description: "How AU & NZ Migration Academy handles concerns and formal CPD complaints, including response timeframes and escalation." };

const milestones = [
  { number: "01", title: "Talk to us first", description: "Contact our CPD provider or administrative staff. Many issues can be resolved with a conversation." },
  { number: "02", title: "Make it formal", description: "If your concern remains unresolved, submit a written complaint with the relevant details and any supporting evidence." },
  { number: "03", title: "We investigate", description: "We acknowledge and investigate the complaint, then explain our response or the additional time needed." },
  { number: "04", title: "Work towards resolution", description: "We invite your feedback, agree actions where needed and can explore independent mediation if no consensus is reached." },
];

export default function ComplaintsPage() {
  return <>
    <section className="bg-[#e5eedc]"><Container className="grid items-center gap-12 py-10 md:py-16 lg:grid-cols-[1.1fr_.9fr]">
      <div><p className="eyebrow text-[var(--fern)]">Support & resolution</p><h1 className="mt-5 max-w-3xl text-5xl font-semibold leading-[1.04] tracking-[-.06em] text-[var(--forest)] sm:text-7xl">Your concerns deserve a clear response.</h1><p className="mt-7 max-w-xl text-lg leading-7 text-[#536b5c]">We aim to handle CPD complaints promptly, fairly and with as little disruption as possible. Here is how the process works and what to expect.</p><div className="mt-9 flex flex-wrap gap-3"><LinkButton href="/complaints/lodge" size="lg">How to make a complaint <ArrowUpRight size={17} className="ml-2" /></LinkButton><LinkButton href="/complaints/procedure" variant="quiet">Read the full procedure <ArrowRight size={17} className="ml-2" /></LinkButton></div></div>
      <aside className="soft-card rounded-[2rem] bg-white p-6">
        <h2 className="response-times">Response times</h2>
        <dl className="mt-4 divide-y divide-[var(--line)]">
          <div className="pb-4"><dt className="font-semibold">Heard and acknowledged</dt><dd className="text-[var(--muted)]">Within 3 business days</dd></div>
          <div className="pt-4"><dt className="font-semibold">An initial response</dt><dd className="text-[var(--muted)]">Within 5 business days of acknowledgement</dd></div>
        </dl>
      </aside>
    </Container></section>
    <Section><Container><div className="max-w-3xl"><h2 className="text-4xl font-semibold tracking-[-.05em] sm:text-5xl">A straightforward path to a resolution.</h2><p className="mt-5 text-[15px] leading-6 text-[var(--muted)]">Our internal procedure gives each concern a clear next step, with the opportunity to discuss the outcome.</p></div><div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-4">{milestones.map(step => <div key={step.number} className="soft-card rounded-[2rem] bg-white p-6"><div className="flex items-center justify-between"><span className="eyebrow text-[var(--fern)]">{step.number}</span></div><h3 className="mt-8 text-xl font-semibold tracking-[-.035em]">{step.title}</h3><p className="mt-3 text-[15px] leading-6 text-[var(--muted)]">{step.description}</p></div>)}</div></Container></Section>
    <Section className="bg-[#f0f3e9]"><Container className="grid gap-8 lg:grid-cols-3"><div><p className="eyebrow text-[var(--fern)]">Response commitments</p><h2 className="mt-4 text-4xl font-semibold tracking-[-.05em]">A timeline you can follow.</h2></div><div className="soft-card rounded-[2rem] bg-white p-6"><p className="feature-number" data-draw>3</p><h3 className="mt-4 text-lg font-semibold">Business days</h3><p className="mt-3 text-[15px] leading-6 text-[var(--muted)]">We acknowledge a formal written complaint within three business days.</p></div><div className="soft-card rounded-[2rem] bg-white p-6"><p className="feature-number" data-draw>5</p><h3 className="mt-4 text-lg font-semibold">Business days</h3><p className="mt-3 text-[15px] leading-6 text-[var(--muted)]">We provide an initial response within five business days of acknowledgement. We may explain if additional investigation time is needed.</p></div></Container></Section>
    <Section><Container className="grid gap-10 lg:grid-cols-[.85fr_1.15fr]"><div><h2 className="text-4xl font-semibold tracking-[-.05em] sm:text-5xl">What happens if we don’t agree?</h2><p className="mt-6 max-w-lg text-[15px] leading-6 text-[var(--muted)]">You can ask to meet with us, and we revisit an unsatisfactory response. If consensus cannot be reached, the procedure provides for external mediation and potentially VCAT.</p></div><div className="space-y-4"><div className="soft-card rounded-[2rem] bg-white p-6"><p className="text-lg font-semibold">Independent mediation</p><p className="mt-3 text-[15px] leading-6 text-[var(--muted)]">Mediation follows standard consumer practices in Victoria. Costs are shared equally between the academy and the client; another jurisdiction may be agreed by all parties.</p></div><div className="soft-card rounded-[2rem] bg-white p-6"><p className="text-lg font-semibold">Further determination</p><p className="mt-3 text-[15px] leading-6 text-[var(--muted)]">If mediation is unsuccessful 28 days after referral, or longer where agreed, the dispute may proceed to the Victorian Civil and Administrative Tribunal (VCAT).</p></div><Link href="/complaints/procedure" className="ink-link pt-4">See all steps and conditions <ArrowUpRight size={18} /></Link></div></Container></Section>
  </>;
}
