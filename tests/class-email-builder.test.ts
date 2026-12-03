import { expect, test } from "vitest";
import { unknownClassEmailToken } from "@/lib/class-email-tokens";
import { renderClassBuilderEmail } from "@/server/email/render";

test("renders the current recipient’s tokens in the subject, text, HTML and links", () => {
  const rendered = renderClassBuilderEmail({
    subject: "{participant:firstName}, welcome to {class:title}",
    html: '<p>Hello {participant:firstName}.</p><a href="{participant:bookingsUrl}">My bookings</a>',
  }, {
    "participant:firstName": 'A&B <Alex> "test"',
    "class:title": "Migration\r\nAcademy",
    "participant:bookingsUrl": "https://example.com/bookings?a=1&b=2",
  });
  expect(rendered.subject).toBe('A&B <Alex> "test", welcome to Migration  Academy');
  expect(rendered.html).toContain("A&amp;B &lt;Alex&gt; &quot;test&quot;");
  expect(rendered.html).toContain('href="https://example.com/bookings?a=1&amp;b=2"');
  expect(rendered.text).toContain('Hello A&B <Alex> "test".');
});

test("validates token names without interpreting email CSS as a token", () => {
  expect(unknownClassEmailToken("<style>.hidden{display:none}</style>{class:title}")).toBeUndefined();
  expect(unknownClassEmailToken("{class:title} {participant:firstNam}")).toBe("{participant:firstNam}");
});
