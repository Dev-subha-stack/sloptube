import { STAFF_OPENINGS } from "./hiring";

/** Suggested duties for training and hiring. Actual assignments remain in the database. */
export const STAFF_DUTIES: Record<(typeof STAFF_OPENINGS)[number]["title"], readonly string[]> = {
  "Trial Helper": ["Welcome new members and answer routine questions.", "Flag questionable content for a mentor.", "Discuss sample cases and record training feedback."],
  "Junior Moderator": ["Review straightforward reports with a mentor.", "Document the reason for each decision.", "Escalate repeat or unclear cases."],
  Moderator: ["Triage reports and review reported content.", "Record warnings and follow up on open cases.", "Refer appeals and serious cases for review."],
  "Senior Moderator": ["Review complex cases and earlier decisions.", "Coach junior moderators on consistent decisions.", "Summarize recurring issues for the team."],
  "Head Moderator": ["Coordinate the moderation queue and difficult cases.", "Review appeals and disputed decisions.", "Maintain moderation guidance and training."],
  "Staff Lead": ["Coordinate hiring and staff development.", "Review staff complaints and team feedback.", "Plan promotions and review team workload."],
};
