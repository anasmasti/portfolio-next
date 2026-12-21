import { projects } from "../../../lib/catalog/projects";
import { capabilities } from "../../../lib/catalog/skills";
import type { World } from "../../../lib/catalog/world";

/** What a reply leads to: another line, or something that happens. */
type Reply = { say: string; to: string } | { say: string; act: Act };
/** Through the door, on to the next village, or simply goodbye. */
export type Act = "enter" | "next" | "bye";
export type Line = { say: string; replies: Reply[] };

/** Every conversation is written down here. Each starts at "hello". */
export const talks: Record<World, Record<string, Record<string, Line>>> = {
  anas: {
    about: {
      hello: {
        say: "Salam! You fell out of a hole in the sky and landed on your feet. Most people land on my tea.",
        replies: [
          { say: "Who lives here?", to: "who" },
          { say: "Sorry about the tea", to: "tea" },
          { say: "Can I go in?", act: "enter" },
        ],
      },
      who: {
        say: "Anas. Full-stack JavaScript engineer from Casablanca, Angular contributor. He says “five more minutes” and then it is morning.",
        replies: [
          { say: "What is inside?", to: "inside" },
          { say: "Heard anything strange here?", to: "rumour" },
        ],
      },
      tea: {
        say: "It had eleven sugars. Honestly, you saved my life.",
        replies: [
          { say: "Eleven?", to: "inside" },
          { say: "So who lives here?", to: "who" },
        ],
      },
      inside: {
        say: "His whole story, in frames. My portrait is not among them. I have asked. Twice.",
        replies: [
          { say: "I will go and look", act: "enter" },
          { say: "Any secrets around here?", to: "rumour" },
        ],
      },
      rumour: {
        say: "Behind this wall it smells of flowers. In a desert. I walked all around the wall once, but I am afraid of gardening.",
        replies: [
          { say: "I am not afraid of gardening", act: "bye" },
          { say: "Open the door instead", act: "enter" },
        ],
      },
    },
    projects: {
      hello: {
        say: `${projects.length} towers, one for every project. No lift. Anas said he would add one “in the next release”.`,
        replies: [
          { say: "What did he build?", to: "what" },
          { say: "When is the next release?", to: "release" },
          { say: "Let me see them", act: "enter" },
        ],
      },
      what: {
        say: "Libraries, apps, tools, even a racing map in Tokyo. Every door opens. I checked them all, that is why my knees hurt.",
        replies: [
          { say: "Take me to the gallery", act: "enter" },
          { say: "What is that knocking?", to: "knock" },
        ],
      },
      release: {
        say: "Friday. Nobody has ever told me which Friday.",
        replies: [
          { say: "Classic. So what did he build?", to: "what" },
          { say: "I will walk on", act: "next" },
        ],
      },
      knock: {
        say: "What knocking? There is no knocking. Do not look behind the towers on the left. I sleep very well, thank you.",
        replies: [
          { say: "I am definitely looking", act: "bye" },
          { say: "Fine, show me the gallery", act: "enter" },
        ],
      },
    },
    skills: {
      hello: {
        say: `${capabilities.length} houses, ${capabilities.length} crafts, ${capabilities.length} chests. And one me, guarding all of it with a lantern and good vibes.`,
        replies: [
          { say: "May I open the chests?", to: "open" },
          { say: "What if I were a thief?", to: "thief" },
        ],
      },
      thief: {
        say: "Then you would steal TypeScript. And bring it back after one week of compiler errors.",
        replies: [
          { say: "Fair. Can I look?", to: "open" },
          { say: "I prefer JavaScript", to: "js" },
        ],
      },
      js: {
        say: "Brave. Yesterday I added one and one and got eleven. I still use it for the sugar in my tea.",
        replies: [
          { say: "Show me the chests", act: "enter" },
          { say: "I need to sit down", act: "bye" },
        ],
      },
      open: {
        say: "Please. None is locked. The AI one opens by itself and then explains why that was a great idea.",
        replies: [
          { say: "Let me in", act: "enter" },
          { say: "Where to next?", act: "next" },
        ],
      },
    },
    writing: {
      hello: {
        say: "Shh. People are reading. Well, one person. Well, it is me, and I was asleep.",
        replies: [
          { say: "What does Anas write about?", to: "what" },
          { say: "Is that house made of books?", to: "books" },
        ],
      },
      what: {
        say: "Code, mostly. He fixes a bug for six hours, then writes “A quick tip”.",
        replies: [
          { say: "I want to read one", act: "enter" },
          { say: "I will walk on", act: "next" },
        ],
      },
      books: {
        say: "Yes. When it rains we call it a soft cover.",
        replies: [
          { say: "I am leaving", act: "next" },
          { say: "That was good. Let me in", act: "enter" },
          { say: "And what does he write?", to: "what" },
        ],
      },
    },
    contact: {
      hello: {
        say: "You walked the whole desert to send a message? They invented email for exactly this.",
        replies: [
          { say: "I like walking", to: "walk" },
          { say: "How does the dish work?", to: "how" },
          { say: "I want to write to him", act: "enter" },
        ],
      },
      walk: {
        say: "I respect that. My last visitor used the wormhole to skip a puddle.",
        replies: [
          { say: "So how do I write to him?", to: "how" },
          { say: "I will enjoy the view", act: "bye" },
        ],
      },
      how: {
        say: "You write, the letter flies through the roof, it lands in his inbox. The roof is fine. We stopped asking.",
        replies: [
          { say: "Take me to the desk", act: "enter" },
          { say: "Maybe later", act: "bye" },
        ],
      },
    },
  },
  muzvn00: {
    gameplay: {
      hello: {
        say: "Konbanwa! Lovely weather. It has been raining since the loading screen.",
        replies: [
          { say: "What is on TV?", to: "what" },
          { say: "Do you ever get dry?", to: "dry" },
          { say: "I am coming in", act: "enter" },
        ],
      },
      what: {
        say: "STRAY and LIMBO, played by Muzvn00. No talking. In one of them he is a cat, and it is his best work.",
        replies: [
          { say: "Let me watch", act: "enter" },
          { say: "Why is the pagoda laughing?", to: "pagoda" },
        ],
      },
      dry: {
        say: "Once, in 2019. I did not care for it.",
        replies: [
          { say: "And what is on TV?", to: "what" },
          { say: "Anything strange around here?", to: "pagoda" },
        ],
      },
      pagoda: {
        say: "The foxes lost a mask past the end of this house. And the pagoda has a door, only not where a polite person would look.",
        replies: [
          { say: "I am not polite", act: "bye" },
          { say: "I am cold, let me in", act: "enter" },
        ],
      },
    },
    contact: {
      hello: {
        say: "That phone rings every night at three. It is always somebody asking if Muzvn00 is online.",
        replies: [
          { say: "Is he?", to: "online" },
          { say: "What should I say?", to: "what" },
          { say: "I will call him", act: "enter" },
        ],
      },
      online: {
        say: "It is three in the morning. Of course he is.",
        replies: [
          { say: "Then I am calling", act: "enter" },
          { say: "What should I say?", to: "what" },
        ],
      },
      what: {
        say: "A game, a collab, or just hi. Do not ask for his sensitivity settings. He gets emotional.",
        replies: [
          { say: "Lift the receiver", act: "enter" },
          { say: "Not tonight", act: "bye" },
        ],
      },
    },
  },
};
