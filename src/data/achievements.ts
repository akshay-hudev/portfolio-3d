// Achievements and certifications shown in their own sections, between Projects and Contact.
// Every entry has a certificate behind it. Participation is labelled as participation.
// Links are only added where the certificate can be checked publicly (Coursera verify pages,
// Drive files shared by link).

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
      },
      {
        title: "First-author manuscript, under review",
        meta: "Healthcare fraud detection benchmark (heterogeneous GNNs vs graph-augmented tabular models) · Health Information Science and Systems, Springer",
        when: "2026",
      },
      {
        title: "Reliance Foundation Undergraduate Scholar",
        when: "2023–24",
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
      },
      {
        title: "FantomCode 2026, 24-hour national-level hackathon",
        meta: "Participant, ideation round · RVITM",
        when: "Mar 2026",
      },
      {
        title: "IndiAignite: Prototyping AI Solutions for Atmanirbhar Bharat",
        meta: "Participant · E-Cell and Startup Ignition Cell, RVITM, with CEDAT NEXUS",
        when: "Feb 2026",
      },
      {
        title: "Ignite Bootcamp and Startup Pitching Competition",
        meta: "Participant · Wadhwani Foundation, Startup Ignition Cell RVITM and JITSIE, IIT Madras",
        when: "Apr 2025",
      },
      {
        title: "Battle of Lines, Resonance '23",
        meta: "Participant · RVITM",
        when: "Dec 2023",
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
      },
      {
        title: "Google Cloud Study Jams",
        meta: "GDSC RVITM",
        when: "2023",
      },
    ],
  },
  {
    title: "Internship certificates",
    items: [
      {
        title: "Applied AI Residency Internship (project-based)",
        meta: "Capabl AI · AgenticAI Saksham",
        when: "Sep 2026",
        href: "https://drive.google.com/file/d/1Rodnp5Y1yk9BImE9HJ0QdWkPgNK9S6ee/view",
      },
      {
        title: "MERN Stack Development Internship",
        meta: "ANNAM.AI & Vicharanashala Lab, IIT Ropar",
        when: "Feb – May 2026",
        href: "https://drive.google.com/file/d/1EUiSEgHdbLkNUNhk93PM0PVVd3SQ4ddc/view",
      },
    ],
  },
];
