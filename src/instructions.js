export const instructions = ({ title, day, due }) => /* html */ `
  <h1 class="display-3 my-5">${title}</h1>
  <h2 class="h4">What to do</h2>
  <p>Answer each question below. Sign in with your Google account first.</p>
  <p>TODO: content from Akshay</p>
  <h2 class="h4">Check and Save</h2>
  <ul>
    <li><strong>Check</strong> tells you straight away whether an answer looks right. Nothing is stored.</li>
    <li><strong>Save</strong> stores your answers. You can Save as many times as you like.</li>
    <li>The last Save before the deadline counts.</li>
  </ul>
  <h2 class="h4">Stuck?</h2>
  <p>Use the <strong>Ask AI</strong> button on a question to get help from the AI you pick in the ... menu at the top right.</p>
  <h2 class="h4">Deadline</h2>
  <p>Save before 11:59 pm IST on <strong>${due}</strong>.</p>
  <p>Need to revise first? Go back to the <a href="../#/${day}">course page</a>.</p>
`;
