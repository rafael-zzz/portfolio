import type { DeepPartial, Messages } from "@/i18n/schema";

export const enMessages = {
  head: {
    title: "Raf's Portfolio",
    description:
      "Brazilian computer science student focused on cybersecurity, systems architecture, and practical software engineering.",
  },
  navigation: {
    toggleNavigationLabel: "Toggle navigation",
    terminalPathLabel: "./Raf's Portfolio",
    overviewLabel: "Overview",
    writingLabel: "Writing",
    projectsLabel: "Projects",
    languageSwitcherLabel: "Switch language",
  },
  sidebar: {
    title: "File Explorer",
    closeSidebarLabel: "Close sidebar",
    tocTitle: "On this page",
    menu: {
      overview: "./overview.sh",
      writing: "writing",
      projects: "projects",
      profiles: "profiles",
      github: "./github.sh",
      linkedin: "./linkedin.sh",
    },
  },
  footer: {
    rightsReserved: "© 2026 Rafael. All rights reserved.",
  },
  player: {
    regionLabel: "Music player",
    openLabel: "Open music player",
    openText: "Open player",
    closeLabel: "Close music player",
    closeText: "Close",
    previousLabel: "Play previous track",
    previousText: "Rewind",
    toggleLabel: "Play or pause track",
    playText: "Play",
    pauseText: "Pause",
    nextLabel: "Play next track",
    nextText: "Skip",
    genreLabel: "Genre",
    volumeLabel: "Vol",
    loadingText: "Loading...",
    playingText: "Playing",
    readyText: "Ready",
    noTrackText: "No track",
    unavailableText: "Music unavailable",
  },
  contentFallback: {
    badge: "EN FALLBACK",
    title: "English content loaded",
    description: "This route is not localized yet, so you are seeing the English version.",
  },
  home: {
    hero: {
      title: "Overview",
      heading: "I'm Rafael Peixoto",
      description:
        "A Brazilian computer science student focused on cybersecurity, systems architecture, and practical software engineering. I build security-minded software, document the tradeoffs behind it, and keep exploring how classic computing principles map onto modern systems.",
      imageAlt: "Black hole animation",
      statusLabel: "Status: active",
    },
    featuredProjects: {
      title: "Featured Projects",
      eyebrow: "/work/featured",
      summary:
        "A compact view of the systems, security, and product experiments that best represent how I ship and document technical work.",
      browseLabel: "Open Projects Hub",
      repoLabel: "Repository",
      emptyLabel: "No featured projects are available yet.",
    },
    featuredWriting: {
      title: "Featured Writing",
      eyebrow: "/writing/featured",
      summary: "Write-ups, notes, and personal logs from the archive.",
      readMoreLabel: "Open Entry",
      browseLabel: "Browse Writing",
      emptyLabel: "No writing entries are available yet.",
    },
    motion: {
      first: [
        "security",
        "pentester",
        "graphics tinkerer",
        "curious",
        "quantum computing",
        "artificial intelligence",
        "software engineer",
        "cryptography",
      ],
      second: [
        "focus driven",
        "network",
        "low level systems",
        "music enjoyer",
        "problem solver",
        "OS enthusiast",
        "builder",
        "ricing admirer",
      ],
    },
    experience: {
      title: "Experience",
      eyebrow: "/sys/experience",
      places: [
        {
          company: "CISSA",
          role: "Intern Security Researcher",
          period: "2026 - 2026",
          highlights: [
            "Collaborated on the development of a technical paper.",
            "Developed a scalable tool for measuring AI model robustness against adversarial attacks.",
            "Documented robust threat modeling on possible attack vectors against critical infrastructure.",
          ],
        },
        {
          company: "0xBit CTF Team",
          role: "Leader, Recruiter, Active Member",
          period: "2023 - Present",
          highlights: [
            "Researched exploit chains and mitigation patterns in controlled labs.",
            "Collaborated on CTF challenge solving, including THM Advent of Cyber '24, srdnlen '25, and srdnlen '26.",
            "Presented security findings and practical defenses to peers.",
          ],
        },
      ],
    },
    skills: {
      title: "Skills",
      eyebrow: "/sys/skills",
      learningLabel: "Learning",
      items: {
        systemsArchitecture: "Systems Architecture",
        penetrationTesting: "Penetration Testing",
        networkSecurity: "Network Security",
        pythonC: "Python / C",
        linuxAdministration: "Linux Administration",
        dockerK8s: "Docker / K8s",
        machineLearning: "Machine Learning",
        quantumComputing: "Quantum Computing",
        formalVerification: "Formal Verification",
      },
    },
    cta: {
      title: "Profiles",
      summary:
        "Open the public trails where I ship code, write publicly, and maintain professional context.",
      githubLabel: "GitHub",
      linkedinLabel: "LinkedIn",
    },
  },
  writing: {
    page: {
      title: "Writing",
      eyebrow: "/writing/index",
      summary:
        "Longer-form notes, technical write-ups, and personal entries spanning security, systems thinking, and practical engineering.",
      readMoreLabel: "Open Entry",
      emptyLabel: "No writing entries are available yet.",
      tagsLabel: "Tags",
      mastheadLabel: "Personal research file",
      narrowWidthLabel: "Narrow column",
      fullWidthLabel: "Full width",
    },
  },
  projects: {
    page: {
      title: "Projects",
      eyebrow: "/projects/index",
      summary:
        "External-first project cards that focus on problem space, technical role, stack choices, and where to inspect the work.",
      repoLabel: "Repository",
      statusLabel: "Status",
      yearLabel: "Year",
      roleLabel: "Role",
      emptyLabel: "No projects are available yet.",
    },
  },
} satisfies DeepPartial<Messages>;
