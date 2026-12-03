export const classEmailTokens = {
  "class:title": "Class title",
  "class:startDate": "Class start date and time",
  "class:endDate": "Class end date and time",
  "class:timezone": "Class time zone",
  "class:location": "Class location",
  "class:url": "Class page link",
  "participant:firstName": "Participant first name",
  "participant:fullName": "Participant full name",
  "participant:email": "Participant email",
  "participant:bookingReference": "Booking reference",
  "participant:bookingsUrl": "My bookings link",
} as const;

type Token = keyof typeof classEmailTokens;
// Restrict placeholders to the two namespaces so CSS like {display:none} stays intact.
const tokenPattern = /\{((?:class|participant):[a-z][a-z\d]*)\}/gi;

export function unknownClassEmailToken(value: string) {
  return [...value.matchAll(tokenPattern)].find(match => !Object.hasOwn(classEmailTokens, match[1]))?.[0];
}

export function replaceClassEmailTokens(template: string, values: Partial<Record<Token, string>>, html = false) {
  const escapes: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return template.replace(tokenPattern, (token, key: Token) => {
    const value = Object.hasOwn(values, key) ? values[key] ?? "" : token;
    return html ? value.replace(/[&<>"']/g, character => escapes[character]) : value;
  });
}
