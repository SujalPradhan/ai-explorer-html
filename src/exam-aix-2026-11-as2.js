import { displayQuestions } from "./utils/display.js";

export async function questions(user, elementMap) {
  const results = [
    await import("./q-aix-as2-prompt.js").then((m) => m.default({ user, weight: 1 })),
    await import("./q-aix-as2-link.js").then((m) => m.default({ user, weight: 1 })),
    await import("./q-aix-as2-deck.js").then((m) => m.default({ user, weight: 1 })),
  ];

  displayQuestions(results, elementMap);
  return Object.fromEntries(results.map(({ id, ...rest }) => [id, rest]));
}
