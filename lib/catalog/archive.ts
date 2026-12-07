export const archivedPortfolios = [
  {
    id: "wireframe-portfolio",
    name: "Wireframe portfolio",
    category: "Professional Work",
    description:
      "My portfolio before the galaxy. A purple wireframe globe introduced my JavaScript work, skills and projects.",
    technologies: ["Next.js", "React", "Vanta.js"],
    image: "/images/wireframe-portfolio.webp",
    imageAlt:
      "Anas Masti’s earlier homepage with a violet wireframe globe on a black background",
    links: [
      {
        label: "Visit v1.3.1",
        href: "https://anas-masti-wireframe-131.netlify.app/",
      },
      {
        label: "Source",
        href: "https://github.com/anasmasti/portfolio-next/tree/a7891fd0d7d9f4017fede9e0f95ee703662bf2c8",
      },
    ],
    tone: "violet",
  },
  {
    id: "old-portfolio",
    name: "Angular portfolio",
    category: "Professional Work",
    description:
      "An earlier chapter of my personal website, built with Angular and a Node.js backend.",
    technologies: ["Angular", "Node.js", "Express"],
    image: "/static/images/projects/old.webp",
    imageAlt: "The earlier portfolio archive artwork",
    tone: "amber",
    links: [
      {
        label: "Visit archive",
        href: "https://my-old-portfolio-website.netlify.app/",
      },
    ],
  },
];
