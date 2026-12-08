/*

Create a MINIMAL function `askai()` that modifies selected links into AI-powered query links.

```javascript
askai({
  // Any link that ends with #askai
  selector: '[href$="#askai"]',
  // and transformed into a link using this URL pattern
  href: ({text, href, el}) => `https://chatgpt.com/?q=${encodeURIComponent(text)}`,
  // Sets the target attribute: '_blank', 'window-name', or false-y (clears the attribute).
  target: '_blank',
  // Optional event payload (object or function). If object, it is URL-encoded and sent to eventUrl.
  event: ({text, href, el}) => ({ quiz, email, type: "askai", event: "q1#1" }),
  // Endpoint used when event is an object (required then).
  eventUrl: "/ping",
  // Internally, it uses this attribute to mark modified links.
  // The value contains a JSON string containing the origina { href, target }.
  attribute: 'data-askai',
})
```

Calling `askai()` with the above configuration will find all links on the page that start with
`#askai`, and modify them to point to a AI query URL based on the link text. The modified links
will open in a new tab, and the original link information will be stored in a `data-askai`
attribute as a JSON string.

When called again with different configurations, it will find all links matching the revised
selector OR the attribute used to mark modified links, and update them accordingly, using the
stored original link information as needed.

https://gemini.google.com/u/2/app/7654976d87d28119

*/

export default function(config) {
  // 1. Setup defaults
  const {
    selector = '[href$="#askai"]',
    // Google AI mode may be the most ubuquitous AI search
    href = ({ text }) => `https://www.google.com/search?udm=50&q=${encodeURIComponent(text)}`,
    target = "_blank",
    attribute = "data-askai",
    event,
    eventUrl,
  } = config || {};

  const buildPingValue = (eventValue) => {
    if (!eventValue) return "";
    if (typeof eventValue === "string") return eventValue;
    if (eventValue instanceof URLSearchParams) {
      return `${eventUrl}?${eventValue.toString()}`;
    }
    if (typeof eventValue === "object") {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(eventValue)) {
        if (value != null && value !== "") params.set(key, String(value));
      }
      if (!params.toString()) return "";
      return `${eventUrl}?${params.toString()}`;
    }
    return "";
  };

  // 2. Find new matches OR previously modified elements.
  // It's OK to construct the combined selector. It's faster and as safe as querying twice.
  const elements = document.querySelectorAll(`${selector}, [${attribute}]`);

  elements.forEach((el) => {
    // 3. Recover state from JSON if present, otherwise capture current DOM state
    const original = el.hasAttribute(attribute)
      ? JSON.parse(el.getAttribute(attribute))
      : { href: el.getAttribute("href"), text: el.textContent.trim(), target: el.getAttribute("target") };

    // 4. Apply transformation using the 'original' data (prevents double-encoding)
    el.setAttribute("href", href({ ...original, el }));

    // 5. Update target attribute
    if (target) el.setAttribute("target", target);
    else el.removeAttribute("target");

    // 6. Optional ping attribute for engagement logging (event can be a function or object).
    if (event !== undefined) {
      const eventValue = typeof event === "function" ? event({ ...original, el }) : event;
      const pingValue = buildPingValue(eventValue);
      if (pingValue) el.setAttribute("ping", pingValue);
      else el.removeAttribute("ping");
    }

    // 7. Save original state to the marker attribute
    el.setAttribute(attribute, JSON.stringify(original));
  });
}
