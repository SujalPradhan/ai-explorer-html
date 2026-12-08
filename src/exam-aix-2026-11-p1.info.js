import { isAdmin } from "./admins.js";
import { instructions } from "./instructions.js";

const title = "P1: Project";

export default {
  title,
  start: "2026-11-25T00:00:00+05:30",
  end: "2026-11-27T23:59:59+05:30",
  admin: isAdmin,
  instructions: instructions({ title, day: "day-5", due: "Friday 27 November" }),
};
