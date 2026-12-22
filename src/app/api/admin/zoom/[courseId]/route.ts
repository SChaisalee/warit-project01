// Admin: read or set a course's live-class Zoom link. PUT { url: "" } clears it.
import { courseLinkHandlers } from "@/lib/course-link-admin";
import { isZoomJoinUrl } from "@/lib/community";

export const runtime = "nodejs";

export const { GET, PUT } = courseLinkHandlers({
  table: "course_zoom",
  column: "zoom_url",
  isValid: isZoomJoinUrl,
  action: "zoom.update",
});
