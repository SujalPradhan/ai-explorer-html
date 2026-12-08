import { displayQuestions } from "./utils/display.js";

export async function questions(user, elementMap) {
  const results = [
    await import("./q-aix-as1-prompt.js").then((m) => m.default({ user, weight: 1 })),
    await import("./q-aix-as1-link.js").then((m) => m.default({ user, weight: 1 })),
    await import("./q-aix-as1-image.js").then((m) => m.default({ user, weight: 1 })),
  ];

  displayQuestions(results, elementMap);
  return Object.fromEntries(results.map(({ id, ...rest }) => [id, rest]));
}
