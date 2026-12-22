// Admin: read or set a course's LINE Open Chat link. PUT { url: "" } clears it.
import { courseLinkHandlers } from "@/lib/course-link-admin";
import { isOpenChatUrl } from "@/lib/community";

export const runtime = "nodejs";

export const { GET, PUT } = courseLinkHandlers({
  table: "course_community",
  column: "openchat_url",
  isValid: isOpenChatUrl,
  action: "community.update",
});
