import Link from "next/link";
import { AdminPageHeading } from "@/components/admin-page-heading";
import { ArrowRight, ArrowUpRight } from "@/components/icon";
import { LinkButton, MetricCard } from "@/components/ui";
import { formatDateTime } from "@/lib/utils";
import { getAdminStats } from "@/server/catalogue/queries";

export default async function AdminDashboardPage() {
  const { classes, bookings, schedule } = await getAdminStats();
  return <div className="admin-overview">
    <AdminPageHeading title="Academy overview" actions={<LinkButton href="/admin/classes/new" className="gap-2">Create class <ArrowUpRight size={16} /></LinkButton>} />
    <div className="overview-metrics">
      <MetricCard label="Upcoming classes" value={classes.upcoming} detail="Published or sold out" href="/admin/classes" />
      <MetricCard label="Active bookings" value={bookings.confirmed} detail="Confirmed or partially refunded" href="/admin/bookings?status=participants" />
      <MetricCard label="Sold out" value={classes.soldOut} detail="All class dates" href="/admin/classes?status=SOLD_OUT" />
    </div>
    <div className="overview-panels">
      <section>
        <h2>Next classes</h2>
        {schedule.length ? <ul>{schedule.map(item => <li key={item.id}>
          <Link className="overview-row focus-ring" href={`/admin/classes/${item.id}/participants`}>
            <span><time dateTime={item.startAt.toISOString()}>{formatDateTime(item.startAt, item.timezone)} · {item.timezone}</time>
              {item.title}</span>
            <span className="overview-action">Participants <ArrowRight size={16} /></span>
          </Link>
        </li>)}</ul> : <p className="text-[var(--muted)]">No upcoming classes are published.</p>}
        <Link href="/admin/classes" className="ink-link mt-4">All classes <ArrowUpRight size={16} /></Link>
      </section>
      <section>
        <h2>Booking activity</h2>
        <Link className="overview-row focus-ring" href="/admin/bookings?status=PENDING_PAYMENT">Pending payments <span>{bookings.pending}</span></Link>
        <Link className="overview-row focus-ring" href="/admin/refunds">Refunded bookings <span>{bookings.refunded}</span></Link>
        <h2>Quick links</h2>
        <Link className="overview-row focus-ring" href="/admin/bookings">Search bookings <ArrowUpRight size={16} /></Link>
        <Link className="overview-row focus-ring" href="/admin/categories">Manage categories <ArrowUpRight size={16} /></Link>
        <Link className="overview-row focus-ring" href="/admin/operations">Review queues <ArrowUpRight size={16} /></Link>
      </section>
    </div>
  </div>;
}
