import { isAdmin } from "./admins.js";

const title = "AS3: AI Agents (Make.com)";

export default {
  title,
  start: "2026-11-20T00:00:00+05:30",
  end: "2026-11-20T23:59:59+05:30",
  admin: isAdmin,
  singleSubmission: true,
  discuss: "https://github.com/sanand0/tools-in-data-science-public/discussions",
  instructions: /* html */ `
    <h1 class="display-3 my-5">${title}</h1>
    <h2 class="h4">Instructions</h2>
    <ol>
      <li><strong>Discuss.</strong> Click on the Discuss button to work with others.</li>
      <li><strong>Add Agent screenshot.</strong> Upload your Agent image and give viewer access for
        <a href="mailto:chanda.akshayratna@straive.com">chanda.akshayratna@straive.com</a>.</li>
      <li><strong>Submit.</strong> To mark as AS3 complete, click on the Submit button below to submit.</li>
    </ol>
    <p>Note: Once you submit your AS3, you can't resubmit again.</p>
  `,
};
