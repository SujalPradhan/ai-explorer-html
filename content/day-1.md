# Module 1: Vibecoding

## You will

- Write prompts, create vids, images, etc.
- Create an application with no code writing
- Annotate and share

From chat to streaming, media generation, and no-code app building: a complete walkthrough of Google's free AI playground.

And there are four main areas:

- **Chat**, which is a standard chat interface, but with some really unique features.
- **Stream**, where you can interact in real time using your voice, your camera, or even by sharing your screen. Super useful.
- **Generate media**, which lets you create images, videos, and audio with prompts.
- **Build**, where you can create full apps using just natural language. Gemini writes the code in the background. You can make actual tools or, in my case, I built a full game in just a few prompts. No matter how many times I do that, it still blows my mind it's possible.

![Google AI Studio home screen with the Studio menu (Chat, Stream, Generate media, Build) highlighted](assets/day-1/01-studio-home.png)

## The standout: Video input (and why it's a cheat code)

If you want one reason to try AI Studio today, it's the video input. A lot of models are multimodal, they'll take images or short audio, but very few actually watch full video the way humans do: frame by frame + audio. AI Studio does. That lets you do things you can't easily do anywhere else.

Use cases that actually changed how I work:

- **Reverse-engineer viral videos.** Drop a clip in and ask for a generation prompt that recreates the look, camera style, actions, and audio cues. The model will watch the footage and output a usable video prompt. Paste that into a generator and iterate.
- **Prompt refinement by comparison.** Generate a video, drop it back in, and ask "compare this to the original: what's missing?" The model watches both and rewrites the prompt to get closer. Repeat until it's spot on.
- **Long content analysis.** Drop a YouTube link, it will watch the video and give you a breakdown: what happens on screen, who this is for, and why it matters. Super useful for creators who need quick analysis without slogging through every minute.
- **SOPs and feedback.** Record yourself doing a task, paste the screen recording, and ask for a step-by-step SOP or feedback on delivery.

A couple of practical notes from using it:

- The context window is massive, **around 1 million tokens**, which is roughly eight times more than the web version of ChatGPT. That's why it can handle long videos.
- But long videos hit limits. The demo mentioned around **55 minutes** as a comfortable upper bound for video watching before you hit token limits. If you don't need the model to "watch," copy the YouTube transcript and paste that instead. Token usage drops drastically (example: from over a million tokens down to ~19,000 when using a transcript vs raw video).

That tradeoff, watch vs transcript, is one of the smartest workflow tricks when you need speed and accuracy.

## Chat Settings

The sidebar has lots of customization options:

![The Run settings panel in Google AI Studio, showing token count, temperature and advanced settings](assets/day-1/02-run-settings.png)

- **Model selector**: Stick with Gemini 2.5 Pro or Flash.
- **Token count**: Tracks usage, context window is over a million tokens (~8x ChatGPT web).
- **Temperature**: Low = accurate, safe (math, code). High = creative, surprising (poetry, brainstorming).
- **Media resolution**: Default high; lower for very long videos to save tokens.
- **Thinking mode**: Improves reasoning; always on for Pro, toggle for Flash.
- **Thinking budget**: Caps how many tokens the model "thinks" with.
- **Tools**: Google search grounding, structured output (JSON), Python execution, function calling, URL context.
- **Safety settings**: Fewer guardrails by default; can adjust.

At the top:

- **System prompt**: Define tone, style, role globally.
- **Compare mode**: Two chats side by side, great for testing.

Also, there's a **prompt gallery** with preset use cases.

## Stream

The Stream tab lets you interact via:

![The Stream realtime screen in Google AI Studio with Talk, Webcam and Share Screen buttons](assets/day-1/03-stream.png)

- **Voice**: Full conversations with Gemini.
- **Webcam**: Show real-world objects.
- **Screen sharing**: Let Gemini see your screen in real time.

For example, in Premiere Pro, I asked how to animate a logo. It guided me with keyframes, easing, and even sound effect suggestions.

With a webcam, I repotted a peace lily. Gemini recognized the plant, confirmed the soil mix, and guided me step by step.

Screen share works for learning software, live coding help, UX critique, troubleshooting, and more. It's best as a companion while you work, not as a full teacher from scratch (too error-prone).

## Generate Media

### Images

Using Imagen 4 or Nano banana, results are solid with great prompt adherence. Example prompts:

- Vogue cover with a capybara (perfectly nailed text).
- Runway model in an octopus dress.
- Tiger eating at a restaurant with chopsticks.

Editing tools are powerful: make a professional passport photo for a dog, add tattoos, remove people, recolor outfits, or tweak generated art.

### Videos

Uses Veo 2. No audio yet, but the animations are solid. Four free generations per day.

> "A beautifully animated scene of gentle rain falling in a lush Japanese garden. Puddles ripple with raindrops, soft reflections of trees shimmer on the ground, and a quiet pathway lined with flowers stretches into the distance. The style should resemble a Makoto Shinkai anime film, with vibrant colors and cinematic detail."

![A video prompt example in Google AI Studio: a video attached to a prompt asking for a video prompt that recreates it](assets/day-1/04-video-prompt.png)

### Speech

High-quality text-to-speech with multiple voices and speakers. Natural, expressive, and customizable.

Example dialogue:

> "AI is getting out of hand. It just won't stop. There are way too many tools to keep track of. I need an AI to keep track of all the new AIs."

The results sound impressively real.

### Music

Lyria RealTime lets you tweak genres and sliders for live music creation. Adjust thrash, shoegaze, trip hop, dubstep, and generate tracks.

## Build

The Build tab lets you create apps with plain language.

![The Build apps with Gemini screen, with a generated Pac-Man style game open in the preview](assets/day-1/05-build.png)

Example: *"Create a game just like Pac-Man except the main character is a pixelized Ozzy Osbourne, and instead of ghosts, they're bats."*

Gemini refined the logic, wrote code, debugged, and produced a playable game in ~4 minutes.

I tested, made edits (added lives, fixed bat logic, adjusted sprites, added Ozzy-style 8-bit metal music). Iterations were quick. Final version worked and was fun to play.

Other examples:

- Co-drawing app.
- Flashcard maker.
- Logo creator.
- Interactive dashboards.

## The Tradeoff

Everything I did in Google AI Studio was free, including features that don't exist elsewhere. But the caveat: Google uses activity here to train its models. Same as most free AI tools.

## Final Thoughts

Google AI Studio barely scratches the surface of what's possible. But even at first glance, it's:

- A **Swiss Army knife** for creators, developers, and marketers.
- A platform with **unique powers** like video input, real-time streaming, and no-code app building.
- Completely **free**, for now.

## Resources

- Recording: Link coming soon
- Material: Link coming soon
- Notes: Link coming soon

If you can solve a pain, you can charge. AI Studio makes the build part unbelievably fast.

[Take assessment AS1](as1/ ':ignore :class=button')
