import { links } from "./links";
import type { InstitutionalPages } from "./types";

export const pages: InstitutionalPages = {
  about: {
    title: "About",
    description: "What Underplot Society is, who writes it and why.",
    draft: false,
    updated: "2026-12-01",
    intro: [
      "Every game has two stories. The one on the screen, and the one that happened for it to get there. Underplot Society exists to tell the second.",
    ],
    sections: [
      {
        heading: "The name",
        blocks: [
          "An underplot is the secondary plot, the one running beneath the main story. It is what this site looks for in games: the decisions, mistakes and successes nobody sees from the outside. Hence the motto, Beneath the Surface.",
        ],
      },
      {
        heading: "What you'll find here",
        blocks: [
          "Articles on how games are made and sold, across video games, card games and tabletop RPGs, area by area:",
          {
            list: [
              "development, design and quality assurance (QA);",
              "product, marketing and sales;",
              "team and project management.",
            ],
          },
          "Everything in Portuguese, English and Spanish.",
        ],
      },
      {
        heading: "Who writes",
        blocks: ["T.T.Ravenstone."],
      },
      {
        heading: "Manifesto",
        aside: true,
        blocks: [
          "Video games go beyond what we see on the screen while we play. Every decision in a game's development has a reason, whether in art direction, mechanics, scope limits, or budget. The process resembles that of a painter, who reflects, plans, manages their time, and tries different approaches before finishing the work, with one difference: in a game, that work is collective. It is a complex and fascinating composition.",
          "We started from the belief that it is worth learning what happens behind the scenes of this spectacle. Our purpose is to learn about games from the inside: what happened during production and which outside events may have affected it.",
          "The decisions and events of a game connect like threads linking the scenes of a single story, and those threads are what produce unique experiences. That is why no game is too small to investigate: even a technically weak game has almost always left a mark on someone somewhere in the world. There is deep reverence here for old games. Many stories have been forgotten or lost over the years and deserve to come back to the surface, like fossils that, even after so much time, still teach us how we got here.",
          "This outlook goes beyond video games. The industry and hardware, the game design of card games and tabletop RPGs, and the films, TV series, cartoons, and anime about games all belong here. Game design and the reverse engineering of systems and decisions are far from depending only on digital technology.",
          "We are a society of curious people, and we write for curious people. We are passionate about this art, and we express that passion through a constant desire to learn more, which celebrates the good moments we have had with a controller in our hands and, at the same time, sharpens our critical eye.",
          "We translate the concepts of this complex universe so that anyone can understand them. To join, all it takes is curiosity. We take care of the jargon.",
          "We do not accept plagiarism, false information, or showing off to get attention. When we do not know something, we say so instead of inventing a narrative. Every word we publish demands responsibility, because what we write can be repeated and taken as truth. We work with seriousness and great care on every project, from fan to fan.",
        ],
      },
    ],
  },

  privacy: {
    title: "Privacy",
    description: "What data this site handles, why and with whom, under Brazil's data protection law (LGPD).",
    draft: false,
    updated: "2026-12-20",
    intro: [
      "In short: this site does not ask for, collect or sell personal data. There are no accounts, forms, comments, ads or tracking. Below is, in detail, everything that happens when you visit.",
    ],
    sections: [
      {
        heading: "Who is responsible",
        blocks: [
          [
            "T.T.Ravenstone, the site's author, is responsible for the data handled here (the controller, under the LGPD). Contact: ",
            { text: "contato@underplotsociety.com.br", href: links.contact },
            ".",
          ],
        ],
      },
      {
        heading: "When you open a page",
        blocks: [
          "As with any website, your browser sends your IP address and a browser identifier. They are used only to deliver the page and to protect the site from abuse:",
          {
            list: [
              [
                { text: "Cloudflare", href: links.cloudflarePrivacy },
                " receives the visit first, to deliver the site securely (HTTPS certificate and protection from attacks), under its own privacy policy;",
              ],
              ["the server runs on ", { text: "Oracle Cloud", href: links.oraclePrivacy }, ";"],
              "for reading the site, the site itself does not use your IP address, and it keeps no access logs;",
              "if you call the site's public API directly, from a program, your IP address is used only to limit excessive requests. It is stored only as a code made with a secret key, which cannot be turned back into the address, and deleted a few minutes later.",
            ],
          },
          "Legal basis: legitimate interest (LGPD, art. 7, IX), to keep the site up and secure. As these services run servers in other countries, the data may be processed outside Brazil.",
        ],
      },
      {
        heading: "Cookies and browser storage",
        blocks: [
          {
            list: [
              "The locale cookie: set only if you pick a language in the switcher. It holds only the language (for example, en), for a year, so the site opens in it next time.",
              "Light or dark theme: your choice is kept in your browser only and never sent to the site.",
              "Titles already seen: the browser notes the pages whose title it has already typed out, so the effect is not repeated. It stays in your browser and is never sent to the site.",
              "Survey already opened: while a survey is on, the browser notes whether you have opened its note, to take the exclamation mark off the button. It stays in your browser and is never sent to the site.",
            ],
          },
          "There are no other cookies: no analytics, advertising or social media cookies.",
        ],
      },
      {
        heading: "What the site does not load",
        blocks: [
          "Nothing from any other address: fonts, images and scripts all come from the site itself. An automated test checks this on every code change.",
        ],
      },
      {
        heading: "Audience metrics",
        blocks: [
          "To know which texts are read, the site's server counts how many times each page is opened per day. Only that total is kept: no IP address, cookie, browser identifier or data about who read it. Bots are not counted, and no metrics script runs in your browser.",
          "When someone arrives at the site from elsewhere, the server also adds up, per day, three separate pieces of information: the domain of the site they came from (for example, linkedin.com, or \"direct\" when there is none), the campaign named in the link (the utm_source parameter, only for a fixed list of channels) and the country, as reported by Cloudflare. These counts are not combined with each other or with the page visited. The full address they came from, the IP address and the browser's identification are not kept, and none of this is saved in your browser. Clicks within the site itself are not counted.",
        ],
      },
      {
        heading: "Newsletter",
        blocks: [
          [
            "The newsletter runs on Substack. The link takes you to their site, and you subscribe there: this site never sees or stores your email address. What Substack does with it follows ",
            { text: "Substack's privacy policy", href: links.substackPrivacy },
            ".",
          ],
        ],
      },
      {
        heading: "Surveys",
        blocks: [
          "From time to time the site may run a survey of its readers. It is a form on another service: the button takes you to its site, and you answer there. This site never sees or stores your answers. What that service does with them follows its own privacy policy, linked from the form.",
        ],
      },
      {
        heading: "Your rights",
        blocks: [
          "Under the LGPD, you may ask for confirmation that your data is processed, and for access, correction or deletion, among other rights (art. 18). As the site keeps no personal data about readers, there is in practice nothing to look up or delete here. To remove the language cookie, clear the site's cookies in your browser.",
          [
            "For any request about your data, write to ",
            { text: "contato@underplotsociety.com.br", href: links.contact },
            ". The message goes through Cloudflare to a Google (Gmail) mailbox, and your address and what you write are used only to reply. Messages are deleted 6 months after they arrive.",
          ],
        ],
      },
    ],
  },

  accessibility: {
    title: "Accessibility",
    description: "The site's accessibility commitment, what is checked and what is still missing.",
    draft: false,
    updated: "2026-12-01",
    intro: [
      "This site aims to be usable by everyone, with any browser, keyboard, screen reader or magnification. The target is level AA of the Web Content Accessibility Guidelines (WCAG) 2.2.",
    ],
    sections: [
      {
        heading: "What is checked",
        blocks: [
          "On every code change, automated tests check, in all three languages and both themes:",
          {
            list: [
              "enough colour contrast;",
              "full use by keyboard, with the focus always visible and a link to skip straight to the content;",
              "headings in order and page regions identified;",
              "reading without sideways scrolling at up to 400% zoom and with increased text spacing;",
              "the right language on every passage, so screen readers pronounce it correctly;",
              "no animation when the system asks for reduced motion.",
            ],
          },
          ["The full report is in the ", { text: "site's public repository", href: links.accessibilityReport }, "."],
        ],
      },
      {
        heading: "Known limitations",
        blocks: [
          {
            list: [
              "Words in another language inside an article cannot be marked as such yet, so a screen reader may pronounce them with the wrong accent.",
              "Manual testing was done with the NVDA screen reader on Windows; other screen readers, such as VoiceOver, have not been tested yet.",
            ],
          },
        ],
      },
      {
        heading: "Found a barrier?",
        blocks: [
          [
            "Every barrier reported is treated as a defect to fix. Write to ",
            { text: "contato@underplotsociety.com.br", href: links.contact },
            " and say on which page, with which browser and with which assistive technology it appeared.",
          ],
        ],
      },
    ],
  },
};
