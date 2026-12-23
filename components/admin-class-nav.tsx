import Link from "next/link";

export function AdminClassNav({ classId, current }: { classId: string; current: "details" | "participants" | "resources" | "promos" | "email" | "feedback" }) {
  return <nav aria-label="Class workspace" className="admin-record-tabs">
    {([
      ["details", "Class details", `/admin/classes/${classId}`],
      ["participants", "Participants", `/admin/classes/${classId}/participants`],
      ["resources", "Materials & recordings", `/admin/classes/${classId}/resources`],
      ["promos", "Promo codes", `/admin/classes/${classId}/promos`],
      ["email", "Email", `/admin/classes/${classId}/email`],
      ["feedback", "Feedback", `/admin/classes/${classId}/feedback`],
    ] as const).map(([key, label, href]) => {
      // The editor needs a document with its own CSP, including after client-side navigation.
      const Tab = key === "email" || current === "email" ? "a" : Link;
      return <Tab key={key} href={href} aria-current={current === key ? "page" : undefined} className="focus-ring">{label}</Tab>;
    })}
  </nav>;
}
