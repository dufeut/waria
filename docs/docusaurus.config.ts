import { themes as prismThemes } from "prism-react-renderer";
import type { Config } from "@docusaurus/types";
import type * as Preset from "@docusaurus/preset-classic";

// This runs in Node.js - Don't use client-side code here (browser APIs, JSX...)

const config: Config = {
  title: "Waria",
  tagline: "UI primitive library",
  favicon: "img/favicon.ico",

  // Future flags, see https://docusaurus.io/docs/api/docusaurus-config#future
  future: {
    v4: true, // Improve compatibility with the upcoming Docusaurus v4
  },

  // Set the production url of your site here
  url: "https://dufeut.github.io",
  // Set the /<baseUrl>/ pathname under which your site is served
  // For GitHub pages deployment, it is often '/<projectName>/'
  baseUrl: "/waria/",

  // GitHub pages deployment config.
  organizationName: "dufeut",
  projectName: "waria",

  onBrokenLinks: "throw",
  onBrokenAnchors: "throw",
  markdown: {
    hooks: {
      onBrokenMarkdownLinks: "throw",
      onBrokenMarkdownImages: "throw",
    },
  },

  // Even if you don't use internationalization, you can use this field to set
  // useful metadata like html lang. For example, if your site is Chinese, you
  // may want to replace "en" with "zh-Hans".
  i18n: {
    defaultLocale: "en",
    locales: ["en"],
  },

  presets: [
    [
      "classic",
      {
        docs: {
          routeBasePath: "/", // Docs at root
          sidebarPath: "./sidebars.ts",
        },
        blog: false,
        theme: {
          customCss: "./src/css/custom.css",
        },
      } satisfies Preset.Options,
    ],
  ],

  plugins: [
    // Writes llms.txt (index) and llms-full.txt (all docs) per llmstxt.org.
    [
      "docusaurus-plugin-llms",
      {
        title: "Waria",
        description:
          "Accessible, unstyled, framework-agnostic web components (w-tabs, w-dialog, w-menu and 30 more) that add ARIA, keyboard support and focus management to markup you write.",
        // The welcome page is a JSX hero with no content of its own.
        ignoreFiles: ["index.mdx"],
        includeOrder: ["intro.mdx", "cheat-sheet.mdx", "concepts/*.mdx"],
        includeUnmatchedLast: true,
        excludeImports: true,
        removeDuplicateHeadings: true,
        // Each page's Props/Slots/Events tables render from the manifest at
        // runtime, so they are missing from the generated text: point there.
        rootContent: [
          "Each component page lists usage, keyboard support, styling hooks and examples.",
          "The full attribute, event and slot reference for every element is the Custom Elements Manifest: https://unpkg.com/@dufeut/waria/dist/custom-elements.json",
          "Slots are written as `<w-slot name>` child elements wrapping one element, never the native `slot` attribute.",
          "Coding agents working in a project with @dufeut/waria installed should read the Agent Skill shipped in the package: node_modules/@dufeut/waria/skills/waria/SKILL.md",
        ].join("\n\n"),
      },
    ],
  ],

  themes: [
    [
      "@easyops-cn/docusaurus-search-local",
      {
        hashed: true,
        indexBlog: false,
        docsRouteBasePath: "/",
        highlightSearchTermsOnTargetPage: true,
        searchResultLimits: 8,
      },
    ],
  ],

  themeConfig: {
    image: "img/og-image.png",
    colorMode: {
      respectPrefersColorScheme: true,
    },
    navbar: {
      title: "Waria",
      logo: {
        alt: "Waria Logo",
        src: "img/logo-64.png",
        width: 32,
        height: 32,
      },
      items: [
        {
          href: "https://github.com/dufeut/waria",
          label: "GitHub",
          position: "right",
        },
      ],
    },
    footer: {
      style: "dark",
      copyright: `Copyright © ${new Date().getFullYear()} Waria. Built with Docusaurus.`,
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
