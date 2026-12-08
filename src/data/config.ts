const config = {
  title: "H M Akshay | Software Engineer",
  description: {
    long: "H M Akshay, a software engineer in Bengaluru building backend services and full-stack products. Projects include PulseGrid, FraudGuard, CareerFlow and BlockSeat.",
    short:
      "Portfolio of H M Akshay, a backend and full-stack software engineer building services that stay correct under retries, failures and load.",
  },
  keywords: [
    "H M Akshay",
    "Akshay",
    "portfolio",
    "software engineer",
    "backend engineer",
    "full-stack developer",
    "Bengaluru",
    "PulseGrid",
    "FraudGuard",
    "CareerFlow",
    "BlockSeat",
    "TypeScript",
    "Python",
    "Node.js",
    "FastAPI",
    "PostgreSQL",
    "Redis",
  ],
  author: "H M Akshay",
  // hero line; reused as Person.description + llms.txt summary
  tagline: "Software engineer, backend & full-stack",
  email: "hudev.akshay@gmail.com",
  site: "https://akshay-portfolio-3d.vercel.app",
  resume: "/H_M_Akshay_Resume.pdf",

  // GitHub stars button in the header; leave a field empty to hide it
  githubUsername: "",
  githubRepo: "",

  get ogImg() {
    return this.site + "/assets/seo/og-image.png";
  },
  social: {
    linkedin: "https://www.linkedin.com/in/akshay-hudev/",
    github: "https://github.com/akshay-hudev",
    leetcode: "https://leetcode.com/u/Akshay_Hudev_Manjunath/",
    x: "https://x.com/AkshayHudev",
  },

  // My other portfolio: the same work as a scrolling page and an infinite-canvas desktop.
  // This 3D site is the main one; each links to the other.
  otherSite: {
    label: "Canvas portfolio",
    url: "https://akshay-portfolio-steel-phi.vercel.app",
    host: "akshay-portfolio-steel-phi.vercel.app",
    blurb: "the same work as a scrolling page and an infinite-canvas desktop",
  },

  // The template this site is built on. Kept visible in the footer and menu.
  credit: {
    author: "Naresh Khatri",
    repo: "https://github.com/Naresh-Khatri/3d-portfolio",
    site: "https://nareshkhatri.dev",
  },
};
export { config };
