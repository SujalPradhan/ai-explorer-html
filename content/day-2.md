# Module 2: NotebookLM

## You will

- Upload files in sources
- Generate Audio, Videos, PPTs, Reports and Infographics
- Create decks using "Straive" format by uploading template in source

## Introduction

What if your AI assistant didn't guess answers from the vast, unstructured internet, but instead became an expert exclusively on your uploaded documents, showing you the exact line, page, and quote for every claim it makes?

Welcome to Gemini Notebook (formerly known as NotebookLM). In this step-by-step lesson, you will learn how to turn stacks of static PDFs, meeting notes, web links, and videos into a dynamic, grounded knowledge workspace. By the end of this lesson, you will be able to:

- **Curate and ground** a tailored library of sources using file uploads, Google Drive integration, and targeted research tools.
- **Interrogate your data** using custom chat personas, citation verification, and contradiction analysis.
- **Transform research** into Studio artifacts, including AI podcast audio overviews, explainer videos, slide decks, mind maps, and text reports.
- **Leverage power workflows**, browser extensions, and enterprise security features for collaborative research.

## The Grounded AI Paradigm: Purpose, Setup, and Source Curation

Most general AI chatbots become less reliable as you feed them larger volumes of information because they attempt to synthesize their entire internet training set, leading to speculative "hallucinations." Gemini Notebook operates on an entirely different principle: **grounded retrieval-augmented generation (RAG)**. It knows nothing except the files you hand it. If a fact isn't in your uploaded sources, it explicitly tells you so rather than guessing.

### Setting Up Your Workspace

To start, navigate to [notebooklm.google.com](https://notebooklm.google.com) or [notebook.google.com](https://notebook.google.com) using any free Google account. When you create a new notebook, think of it as a focused project folder for one specific research job, such as analyzing a product launch, studying for an exam, or organizing meeting transcripts. Avoid dumping unrelated projects into a single notebook.

### Ingesting Multi-Format Sources

Gemini Notebook allows you to hand-select up to **50 sources per notebook** on the Standard (free) tier, with each source supporting up to **500,000 words or 200-500 MB**. Pro and Enterprise tiers expand these limits up to 300 sources per notebook. You can populate your source panel on the left using several methods:

- **Local Files**: Upload PDFs, text files (`.txt`), Markdown (`.md`), images (including photos of handwritten notes), and audio files (`.mp3`, `.wav`). Enterprise accounts also natively process Microsoft Word (`.docx`), PowerPoint (`.pptx`), and Excel (`.xlsx`) files.
- **Google Drive**: Connect directly to your drive to pull in Google Docs, Google Slides, and Google Sheets.
- **Web Links & YouTube**: Paste public website URLs (ingested as plain text, bypassing paywalls) or YouTube video links (which extract automatic or manual video captions).
- **Copy-Pasted Text**: Directly paste unformatted notes, raw email threads, or client feedback.
- **Built-in Web Search**: Use **Fast Research** to quickly surface ~10 relevant web or Drive documents in seconds, or **Deep Research** to perform an exhaustive multi-source web sweep.

### Precise Source Control

Every source in your left-hand panel features a checkbox. Toggling these check boxes dictates exactly which documents the AI is allowed to consult when answering your questions. If you want to compare two specific reports while ignoring forty others in the same notebook, simply uncheck the rest.

![The Sources panel in Gemini Notebook with Sources and Note buttons and a web search box](assets/day-2/01-sources-panel.png)

## The Studio Engine: Generating Podcasts, Videos, Mind Maps, and Reports

The right-hand panel of Gemini Notebook is the **Studio**, designed to transform your grounded research into visual, audio, and structured text artifacts with a single click.

### Audio & Video Overviews

- **Audio Overview (Podcast Mode)**: Generates a natural-sounding dialogue between two AI hosts discussing your material. Before pressing generate, customize the format:
  - **Deep Dive**: Long-form, detailed conversation.
  - **Brief**: Concise single-voice overview under two minutes.
  - **Critique**: AI hosts actively pick apart weaknesses and biases in your sources.
  - **Debate**: Two hosts argue contrasting perspectives on your topic.
  - **Focus Box**: Direct the hosts on what to prioritize (e.g., "Focus on the financial risks outlined in document B for an audience of non-technical stakeholders").
  - **Interactive Mode**: Click **Join** to interrupt the podcast hosts mid-conversation and ask live questions about your documents.
- **Video Overview**: Generates a narrated explainer video complete with visual slides, supporting over 60 languages.

### Visual and Text Artifacts

- **Mind Maps**: Draws an interactive branching diagram showing how concepts across your documents connect. Clicking any node automatically prompts the chat to explore that specific subtopic deeper.
- **Slide Decks**: Automatically creates structured visual slides (**Detailed Deck** for standalone reading or **Presentation Deck** for speaking companion slides) available for export to PowerPoint (`.pptx`) or PDF.
- **Infographics**: Produces visual summaries in landscape, portrait, or square formats, customizable via prompts to match target color palettes, visual styles (such as sketch-note), and data detail levels.
- **Reports & Data Tables**: Generates comprehensive 2,000 to 3,000-word written outputs including timelines, FAQs, briefing documents, study guides, and comparison tables, all easily exportable directly to Google Docs.

![The Studio panel with Audio Overview, Video Overview, Slide deck, Mind Map, Flashcards, Quiz, Infographic and Data table](assets/day-2/02-studio-panel.png)

## Power Workflows, Third-Party Tools, and Enterprise Security

To maximize productivity, Gemini Notebook integrates into broader tools and enterprise workflows.

### Advanced Integrations & Extensions

- **Gemini Chat & Canvas Integration**: You can connect existing notebooks directly into the main Gemini chatbot window. By importing a notebook into Gemini Canvas, you can generate functional code, full web pages, or custom graphics derived directly from your grounded notebook data.
- **Browser Extensions**: Tools like the NotebookLM Extension or Web Importer allow you to add web pages, browser tabs, screenshots, and RSS feeds directly to your notebooks with one click while browsing.
- **Developer & Third-Party Utilities**: Services like Git-to-Doc convert entire GitHub code repositories into single digestible documents for notebook ingestion. Extensions like FoldLM introduce custom folder organization to manage large libraries of individual notebooks.
- **Bypassing Chat Prompt Limits**: If you need to issue a massive, highly complex prompt that exceeds the chat text box limit, save the prompt as a Google Doc, add it as a notebook source, and type: "Please execute the task detailed in the document 'Task Prompt' using all other sources."

### Enterprise-Grade Capabilities

For organizations requiring strict security, **Gemini Notebook Enterprise** runs within a Cloud-compliant environment governed by Google Cloud Terms of Service:

- **Data Privacy & Encryption**: Documents stay strictly within your designated Google Cloud project (US or EU multi-region) and are never used to train public models. Supports Customer-Managed Encryption Keys (CMEK) and VPC Service Controls.
- **Native File Processing**: Native ingestion of Excel (`.xlsx` up to 150,000 active cells per sheet), Word (`.docx`), and PowerPoint (`.pptx`) without pre-converting to text.
- **Role-Based Sharing**: Enterprise Notebooks cannot be shared publicly. IAM roles (Admin, User, Owner, Editor, Viewer) restrict access strictly within the organization's Cloud project domain.

## Interrogating Your Data: Citations, Contradiction Detection, and Custom Chat

Once your sources are loaded in the left panel, the center panel acts as your chat interface. Interrogating your sources here is fundamentally different from chatting with a general AI model because every response includes clickable **inline citations** (numbered receipts).

### Following the Receipts

When Gemini Notebook answers a query, hovering over a numbered citation highlights the exact snippet inside your source document. Clicking the citation opens the original document viewer directly to that highlighted sentence.

This citation system uncovers human errors and paperwork discrepancies. For example, in a cold brew coffee product launch notebook containing both a PDF launch plan and informal meeting notes, asking "How many cans does the co-packer require as a minimum order?" might yield two different numbers: 15,000 cans cited from the early launch plan, and 20,000 cans cited from a later meeting transcript. Clicking the citations immediately reveals that the formal plan was never updated: a critical discrepancy you would miss with a traditional chatbot.

### Configuring the Chat Persona

Clicking **Configure Chat** (or Chat Options) allows you to customize how the AI responds:

- **Conversational Style**: Select **Default**, **Learning Guide** (which acts as a step-by-step tutor asking clarifying questions), or **Custom Prompt**.
- **Custom Prompts**: Instruct the AI to adopt specific roles (e.g., "Act as a critical auditor: highlight contradictions first in plain English with zero corporate jargon" or "Act as an RPG game master guiding me through this topic").
- **Response Length**: Choose between concise summary sentences or detailed long-form explanations.

![The "Let's start your notebook" chat screen with a box to ask a question or create something](assets/day-2/03-start-notebook.png)

### Building Persistent Notes

When an answer in the chat provides valuable research clarity, click **Save to Note**. This parks the insight in your right-hand panel as a plain-text note. Crucially, you can click **Convert Note to Source**, turning your own synthesized conclusions back into an active document that the notebook can reason over for future queries.

![Standard vs. Enterprise: Gemini Notebook comparison infographic showing the consumer tier on the left and the Enterprise cloud tier on the right](assets/day-2/04-standard-vs-enterprise.png)

## Summary

Gemini Notebook fundamentally redefines research by shifting AI from an open-ended chatbot into a grounded, verifiable workspace engine that eliminates hallucinations and backs every insight with clickable citations.

### Key Takeaways

- **Strict Grounding**: Gemini Notebook derives answers exclusively from your uploaded sources (up to 50 on Standard, 300 on Pro/Enterprise), providing explicit inline citations for every claim.
- **Discrepancy Detection**: Using target prompt engineering and source checkboxes allows you to isolate conflicting data across documents, meeting transcripts, and web links.
- **Multi-Modal Studio**: Transform static documents into tailored podcasts, explainer videos, mind maps, infographics, slide decks, and text reports with a single click.
- **Seamless Export & Security**: Studio outputs export directly to Google Docs, PowerPoint, or PDF, while Enterprise editions offer CMEK encryption, native Office file support, and strict cloud data residency.

## Resources

- Recording: Link coming soon
- Material: Link coming soon
- Notes: Link coming soon

[Take assessment AS2](as2/ ':ignore :class=button')
