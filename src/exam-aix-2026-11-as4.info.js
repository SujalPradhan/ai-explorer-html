import { isAdmin } from "./admins.js";
import { instructions } from "./instructions.js";

const title = "AS4: GitHub workflow";

export default {
  title,
  start: "2026-11-23T00:00:00+05:30",
  end: "2026-11-24T23:59:59+05:30",
  admin: isAdmin,
  instructions: instructions({ title, day: "day-4", due: "Tuesday 24 November" }),
};
