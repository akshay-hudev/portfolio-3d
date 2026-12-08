// Achievements and certifications shown in their own sections, between Projects and Contact.
// Every entry has a certificate behind it. Participation is labelled as participation.
// Every entry with a document links to it: Coursera verify pages, the two internship certificates
// and the paper on Drive, and the rest as PDFs in public/certificates/. The Reliance award letter
// there has the personal email line blacked out.

export type RecordItem = {
  title: string;
  meta?: string;
  when?: string;
  href?: string;
};

export type RecordGroup = {
  title: string;
  items: RecordItem[];
};

export const ACHIEVEMENTS: RecordGroup[] = [
  {
    title: "Recognition",
    items: [
      {
        title: "4th place (consolation prize), Hackering 2.0",
        meta: "36-hour national-level hackathon · RVITM · Team CodeBale",
        when: "Oct 2026",
        href: "/certificates/hackering-2-4th-place.pdf",
      },
      {
        title: "First-author manuscript, under review",
        meta: "Healthcare fraud detection benchmark (heterogeneous GNNs vs graph-augmented tabular models) · Health Information Science and Systems, Springer",
        when: "2026",
        href: "https://drive.google.com/file/d/1ojsON9PnfP8NWi93as7saHf6W2uTewIg/view",
      },
      {
        title: "Reliance Foundation Undergraduate Scholar",
        when: "2023–24",
        href: "/certificates/reliance-foundation-scholarship-award.pdf",
      },
    ],
  },
  {
    title: "Hackathons & competitions",
    items: [
      {
        title: "CodeKshetra coding contest",
        meta: "Participant · GeeksforGeeks",
        when: "Apr 2026",
        href: "/certificates/codekshetra-geeksforgeeks.pdf",
      },
      {
        title: "FantomCode 2026, 24-hour national-level hackathon",
        meta: "Participant, ideation round · RVITM",
        when: "Mar 2026",
        href: "/certificates/fantomcode-2026.pdf",
      },
      {
        title: "IndiAignite: Prototyping AI Solutions for Atmanirbhar Bharat",
        meta: "Participant · E-Cell and Startup Ignition Cell, RVITM, with CEDAT NEXUS",
        when: "Feb 2026",
        href: "/certificates/indiaignite-2026.pdf",
      },
      {
        title: "Ignite Bootcamp and Startup Pitching Competition",
        meta: "Participant · Wadhwani Foundation, Startup Ignition Cell RVITM and JITSIE, IIT Madras",
        when: "Apr 2025",
        href: "/certificates/wadhwani-ignite-pitching-competition.pdf",
      },
      {
        title: "Battle of Lines, Resonance '23",
        meta: "Participant · RVITM",
        when: "Dec 2023",
        href: "/certificates/battle-of-lines-resonance-23.pdf",
      },
    ],
  },
  {
    title: "Leadership & volunteering",
    items: [
      { title: "Events Head, Coders Club", meta: "RVITM" },
      { title: "Senior Board Member, Phoenix Robotics Club", meta: "RVITM" },
      { title: "Coordinator, CodeBattle 2024", meta: "RVITM" },
      {
        title: "Adamya Chetana 530th Green Sunday",
        meta: "Volunteer · tree planting",
        when: "Feb 2026",
        href: "/certificates/adamya-chetana-green-sunday.pdf",
      },
    ],
  },
];

export const CERTIFICATIONS: RecordGroup[] = [
  {
    title: "Courses",
    items: [
      {
        title: "Getting Started with AWS Generative AI for Developers",
        meta: "AWS · Coursera",
        when: "Nov 2026",
        href: "https://coursera.org/verify/UIMSXTOTBSH3",
      },
      {
        title: "Cryptography, Network Security and Application Security",
        meta: "Packt · Coursera",
        when: "Nov 2026",
        href: "https://coursera.org/verify/0KKBLMMPHF4J",
      },
      {
        title: "Python Parallel Programming Solutions",
        meta: "Infosys Springboard",
        when: "Oct 2026",
        href: "/certificates/infosys-python-parallel-programming.pdf",
      },
      {
        title: "Big Data Processing with Hadoop and Spark",
        meta: "University of Pittsburgh · Coursera",
        when: "Oct 2026",
        href: "https://coursera.org/verify/C46LN705C7BT",
      },
    ],
  },
  {
    title: "Programmes",
    items: [
      {
        title: "Ignite Bootcamp: Idea to Plan",
        meta: "Wadhwani Foundation · 18 hours of training",
        when: "Oct 2025",
        href: "/certificates/wadhwani-ignite-idea-to-plan.pdf",
      },
      {
        title: "Google Cloud Study Jams",
        meta: "GDSC RVITM",
        when: "2023",
        href: "/certificates/google-cloud-study-jams.pdf",
      },
    ],
  },
  {
    title: "Internship certificates",
    items: [
      {
        title: "MERN Stack Development Internship",
        meta: "ANNAM.AI & Vicharanashala Lab, IIT Ropar",
        when: "Feb – May 2026",
        href: "https://drive.google.com/file/d/1EUiSEgHdbLkNUNhk93PM0PVVd3SQ4ddc/view",
      },
      {
        title: "Applied AI Residency Internship (project-based)",
        meta: "Capabl AI · AgenticAI Saksham",
        when: "Jul – Sep 2025",
        href: "https://drive.google.com/file/d/1Rodnp5Y1yk9BImE9HJ0QdWkPgNK9S6ee/view",
      },
    ],
  },
];
