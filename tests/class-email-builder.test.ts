import { expect, test } from "vitest";
import { unknownClassEmailToken } from "@/lib/class-email-tokens";
import { classEmailWidthPercentage, fluidClassEmail } from "@/lib/class-email-width";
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

test("makes Unlayer desktop rows and Outlook columns fluid without changing the mobile breakpoint or content", () => {
  const exported = `
<style>
  @media only screen and (min-width: 920px) {
    .u-row { width: 900px !important; }
    .u-row .u-col-66p67 { width: 600.03px !important; }
  }
  @media only screen and (max-width: 920px) { .u-row .u-col { width: 100% !important; min-width: 320px !important; } }
</style>
<table role="presentation" style="mso-table-lspace: 0pt;min-width: 320px;width:100%">
<!--[if (mso)|(IE)]><table width="100%"><tr><td align="center"><table width="900" align="center" style="border-collapse: collapse;"><tr><td><![endif]-->
<div class="u-row" style="margin: 0 auto;min-width: 320px;max-width: 900px;background-color: white;">
<!--[if (mso)|(IE)]><td align="center" width="600" style="width: 600px;border: 0;" valign="top"><table width="100%"><tr><td><![endif]-->
<div class="u-col u-col-66p67" style="max-width: 320px;min-width: 600px;display: table-cell;vertical-align: top;">
<p style="padding: 0 10px">Hello {participant:firstName}</p><img style="max-width: 900px;" width="600" src="image.png" />
</div></div></table>`;
  const fluid = fluidClassEmail(exported);
  expect(fluid).toContain(".u-row { width: 100% !important; }");
  expect(fluid).toContain(".u-row .u-col-66p67 { width: 66.67% !important; }");
  expect(fluid).toContain("@media only screen and (max-width: 920px) { .u-row .u-col { width: 100% !important; min-width: 0 !important; } }");
  expect(fluid).toContain('<table role="presentation" style="mso-table-lspace: 0pt;width:100%">');
  expect(fluid).toContain('<table width="100%" align="center"');
  expect(fluid).toContain('<td align="center" width="66.67%" style="width: 66.67%;');
  expect(fluid).toContain('class="u-row" style="margin: 0 auto;width: 100%;max-width: 100%;');
  expect(fluid).toContain('class="u-col u-col-66p67" style="width: 66.67%;display: table-cell;');
  expect(fluid).toContain('<p style="padding: 0 10px">Hello {participant:firstName}</p><img style="max-width: 900px;" width="600"');
  expect(fluidClassEmail(fluid)).toBe(fluid);
});

test("uses Unlayer's selected percentage and restores column stacking on mobile", () => {
  expect(classEmailWidthPercentage("900px")).toBeUndefined();
  expect(classEmailWidthPercentage("100%")).toBe(100);
  expect(classEmailWidthPercentage("75.5%")).toBe(75.5);
  const html = `<style>
    @media only screen and (min-width: 95px) { .u-row { width: 75px !important; } }
    @media only screen and (max-width: 95px) { .u-row-container { max-width: 100% !important; } .u-row { width: 100% !important; } }
  </style><div class="u-row" style="min-width: 320px;max-width: 75%;">Paragraph</div>`;
  const fluid = fluidClassEmail(html, 75);
  expect(fluid).toContain("(min-width: 621px)");
  expect(fluid).toContain("(max-width: 620px)");
  expect(fluid.match(/\.u-row \{ width: 75% !important; \}/g)).toHaveLength(2);
  expect(fluid).toContain('style="width: 75%;max-width: 100%;">Paragraph');
});
