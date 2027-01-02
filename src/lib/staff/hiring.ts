export const STAFF_OPENINGS = [
  {
    title: "Trial Helper",
    description: "Help community members, flag rule violations, and learn moderation with a mentor.",
    questions: ["Why would you like to help the community?", "How would you respond to a new user asking for help?", "When are you available?"],
  },
  {
    title: "Junior Moderator",
    description: "Review reports and handle minor content issues with guidance from experienced moderators.",
    questions: ["Why are you interested in junior moderation?", "How would you handle a reported comment?", "When are you available?"],
  },
  {
    title: "Moderator",
    description: "Review reports, document decisions, and help keep community discussions on topic.",
    questions: ["What moderation experience do you have?", "How would you handle a disagreement over a moderation decision?", "When are you available?"],
  },
  {
    title: "Senior Moderator",
    description: "Review complex cases, mentor junior staff, and support consistent decisions.",
    questions: ["Describe your moderation experience.", "How would you coach a new moderator after a difficult case?", "When are you available?"],
  },
  {
    title: "Head Moderator",
    description: "Coordinate difficult cases, review appeals, and guide moderation quality.",
    questions: ["Describe a team you have led.", "How would you review a contested moderation decision?", "When are you available?"],
  },
  {
    title: "Staff Lead",
    description: "Coordinate staff development, hiring reviews, and team feedback.",
    questions: ["Describe your team leadership experience.", "How would you support staff training and resolve team concerns?", "When are you available?"],
  },
] as const;

export function matchesStaffSearch(query: string, ...values: (string | null | undefined)[]): boolean {
  const term = query.trim().toLocaleLowerCase();
  return !term || values.some((value) => value?.toLocaleLowerCase().includes(term));
}
