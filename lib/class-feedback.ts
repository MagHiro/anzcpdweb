import { z } from "zod";

export const feedbackRatings = [
  { name: "satisfaction", label: "Overall, how satisfied were you with the class?", options: ["Very satisfied", "Satisfied", "Neutral", "Dissatisfied", "Very dissatisfied"], required: true },
  { name: "usefulness", label: "How useful was the content?", options: ["Extremely useful", "Very useful", "Somewhat useful", "Not so useful", "Not at all useful"], required: true },
  { name: "presenter", label: "How would you rate the presenter(s)?", options: ["Excellent", "Good", "Average", "Poor"], required: true },
  { name: "length", label: "Was the length of the session appropriate?", options: ["Too long", "Just right", "Too short"], required: false },
  { name: "attendAgain", label: "Would you attend another session with us?", options: ["Yes", "No", "Maybe"], required: true },
] as const;

export const feedbackComments = [
  { name: "likedMost", label: "What did you like most about the class?" },
  { name: "improvements", label: "What could be improved?" },
  { name: "otherComments", label: "Any other comments?" },
] as const;

export const feedbackCommentLimit = 2000;

export const classFeedbackSchema = z.object({
  satisfaction: z.enum(feedbackRatings[0].options),
  usefulness: z.enum(feedbackRatings[1].options),
  presenter: z.enum(feedbackRatings[2].options),
  length: z.enum(feedbackRatings[3].options).or(z.literal("")).default(""),
  attendAgain: z.enum(feedbackRatings[4].options),
  likedMost: z.string().trim().max(feedbackCommentLimit).default(""),
  improvements: z.string().trim().max(feedbackCommentLimit).default(""),
  otherComments: z.string().trim().max(feedbackCommentLimit).default(""),
});

export type ClassFeedbackAnswers = z.infer<typeof classFeedbackSchema>;

export function getTestimonialContent(answers: ClassFeedbackAnswers) {
  const quote = answers.otherComments?.trim();
  const satisfactionIndex = feedbackRatings[0].options.indexOf(answers.satisfaction);
  return quote && satisfactionIndex >= 0 ? { quote, stars: 5 - satisfactionIndex } : null;
}

export function classFeedbackPath(classId: string) {
  return `/feedback/${classId}`;
}
