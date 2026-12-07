import SlideShow from "@/components/slide-show";
import { Button } from "@/components/ui/button";
import { TypographyH3, TypographyP } from "@/components/ui/typography";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { ReactNode } from "react";
const BASE_PATH = "/assets/projects-screenshots";

// Renders a brand SVG from /public as a monochrome glyph that inherits the
// surrounding text color (the skill dock styles every icon via currentColor).
const MaskIcon = ({ src, title }: { src: string; title?: string }) => (
  <span
    role="img"
    aria-label={title}
    className="block bg-current"
    style={{
      width: "1em",
      height: "1em",
      WebkitMaskImage: `url(${src})`,
      maskImage: `url(${src})`,
      WebkitMaskRepeat: "no-repeat",
      maskRepeat: "no-repeat",
      WebkitMaskPosition: "center",
      maskPosition: "center",
      WebkitMaskSize: "contain",
      maskSize: "contain",
    }}
  />
);

const ProjectsLinks = ({ live, repo }: { live?: string; repo?: string }) => {
  return (
    <div className="flex flex-col md:flex-row items-center justify-start gap-3 my-3 mb-8">
      {live && live !== "#" && (
        <Link
          className="font-mono underline flex gap-2"
          rel="noopener"
          target="_new"
          href={live}
        >
          <Button variant={"default"} size={"sm"}>
            Live demo
            <ArrowUpRight className="ml-3 w-5 h-5" />
          </Button>
        </Link>
      )}
      {repo && repo !== "#" && (
        <Link
          className="font-mono underline flex gap-2"
          rel="noopener"
          target="_new"
          href={repo}
        >
          <Button variant={"default"} size={"sm"}>
            Github
            <ArrowUpRight className="ml-3 w-5 h-5" />
          </Button>
        </Link>
      )}
    </div>
  );
};

export type Skill = {
  title: string;
  bg: string;
  fg: string;
  icon: ReactNode;
};
// Brand chips: Simple Icons mono SVGs (CC0) in /public/assets/logos,
// rendered via MaskIcon so each one inherits the dock's currentColor.
const brand = (title: string, file: string): Skill => ({
  title,
  bg: "black",
  fg: "white",
  icon: <MaskIcon src={`/assets/logos/${file}`} title={title} />,
});
// Tools with no brand mark get a short text mark.
const textMark = (title: string, mark: string): Skill => ({
  title,
  bg: "black",
  fg: "white",
  icon: <span className="text-xs font-bold">{mark}</span>,
});
const PROJECT_SKILLS = {
  ts: brand("TypeScript", "typescript-mono.svg"),
  next: brand("Next.js", "nextdotjs-mono.svg"),
  react: brand("React", "react-mono.svg"),
  node: brand("Node.js", "nodedotjs-mono.svg"),
  express: brand("Express", "express-mono.svg"),
  python: brand("Python", "python-mono.svg"),
  fastapi: brand("FastAPI", "fastapi-mono.svg"),
  postgres: brand("PostgreSQL", "postgresql-mono.svg"),
  prisma: brand("Prisma", "prisma-mono.svg"),
  redis: brand("Redis", "redis-mono.svg"),
  mongo: brand("MongoDB", "mongodb-mono.svg"),
  docker: brand("Docker", "docker-mono.svg"),
  githubActions: brand("GitHub Actions", "githubactions-mono.svg"),
  pytorch: brand("PyTorch Geometric", "pytorch-mono.svg"),
  sklearn: brand("scikit-learn", "scikitlearn-mono.svg"),
  gemini: brand("Gemini API", "googlegemini-mono.svg"),
  solidity: brand("Solidity", "solidity-mono.svg"),
  openzeppelin: brand("OpenZeppelin", "openzeppelin-mono.svg"),
  bullmq: textMark("BullMQ", "MQ"),
  shap: textMark("SHAP", "SHAP"),
  alembic: textMark("Alembic", "Al"),
  hardhat: textMark("Hardhat", "HH"),
};
export type Project = {
  id: string;
  category: string;
  title: string;
  src: string;
  /** Optional wallpaper behind the card preview; a gradient is used without it. */
  bg?: string;
  screenshots: string[];
  skills: { frontend: Skill[]; backend: Skill[] };
  content: React.ReactNode | any;
  github?: string;
  live: string;
};
const projects: Project[] = [
  {
    id: "pulsegrid",
    category: "Distributed systems",
    title: "PulseGrid",
    src: `${BASE_PATH}/pulsegrid/landing.webp`,
    screenshots: ["landing.webp"],
    skills: {
      frontend: [PROJECT_SKILLS.ts, PROJECT_SKILLS.next],
      backend: [
        PROJECT_SKILLS.node,
        PROJECT_SKILLS.express,
        PROJECT_SKILLS.bullmq,
        PROJECT_SKILLS.redis,
        PROJECT_SKILLS.postgres,
        PROJECT_SKILLS.prisma,
        PROJECT_SKILLS.docker,
      ],
    },
    live: "https://pulse-grid-hazel.vercel.app",
    github: "https://github.com/akshay-hudev/PulseGrid",
    get content() {
      return (
        <div>
          <TypographyP className="font-mono text-2xl text-center">
            An email scheduling service that stays inside every sender&apos;s
            rate limits.
          </TypographyP>
          <TypographyP className="font-mono ">
            PulseGrid schedules bulk email as durable jobs and keeps every
            sender inside its rate limits — with several workers running, and
            after Redis loses its state.
          </TypographyP>
          <ProjectsLinks live={this.live} repo={this.github} />

          <TypographyH3 className="my-4 mt-8">Delivery guarantees</TypographyH3>
          <p className="font-mono mb-2">
            At-least-once delivery with leased send claims, plus stable
            Message-IDs so a repeated send can be de-duplicated. A reconciler
            re-queues jobs from PostgreSQL if Redis loses state, and batch
            submission is idempotent end to end: a replay returns the original
            batch, and reusing a key with a different payload returns 409.
          </p>
          <SlideShow images={[`${BASE_PATH}/pulsegrid/landing.webp`]} />

          <TypographyH3 className="my-4 mt-8">Rate limiting under load</TypographyH3>
          <p className="font-mono mb-2">
            Rate allocation is one atomic Redis Lua script on the Redis server
            clock: a rolling-window hourly cap per sender and a minimum gap
            between sends. Load-tested at 213–261 emails/s with 4 workers
            (109–118 with 1) and zero rate-limit violations.
          </p>

          <TypographyH3 className="my-4 mt-8">Testing</TypographyH3>
          <p className="font-mono mb-2">
            64 backend integration tests on real PostgreSQL and Redis
            (Testcontainers) and 9 frontend tests, with CI on every pull
            request.
          </p>
          <p className="font-mono mb-2 mt-8 text-sm text-muted-foreground">
            The live demo has a guest login. It runs on a free-tier instance
            that sleeps when idle, so the first request can take about 35 s.
          </p>
        </div>
      );
    },
  },
  {
    id: "fraudguard",
    category: "Graph ML research",
    title: "FraudGuard",
    src: `${BASE_PATH}/fraudguard/landing.webp`,
    screenshots: ["landing.webp"],
    skills: {
      frontend: [PROJECT_SKILLS.next],
      backend: [
        PROJECT_SKILLS.python,
        PROJECT_SKILLS.pytorch,
        PROJECT_SKILLS.sklearn,
        PROJECT_SKILLS.shap,
        PROJECT_SKILLS.fastapi,
        PROJECT_SKILLS.docker,
      ],
    },
    live: "https://fraudguard-mu.vercel.app",
    github: "https://github.com/akshay-hudev/Fraud-Guard",
    get content() {
      return (
        <div>
          <TypographyP className="font-mono text-2xl text-center">
            Healthcare fraud detection, benchmarked honestly and served with
            explanations.
          </TypographyP>
          <TypographyP className="font-mono ">
            A leakage-controlled benchmark of 16 fraud-detection methods, and
            the best of them served as an explained, drift-monitored scoring
            API.
          </TypographyP>
          <ProjectsLinks live={this.live} repo={this.github} />

          <TypographyH3 className="my-4 mt-8">The benchmark</TypographyH3>
          <p className="font-mono mb-2">
            16 methods, 7 of them graph neural networks, compared under
            leakage-controlled splits: test providers come from worlds never
            used in training. Gradient boosting with graph features beat the
            pure GNNs, and leaked fraud-ring members inflated average precision
            by up to 0.60.
          </p>
          <SlideShow images={[`${BASE_PATH}/fraudguard/landing.webp`]} />

          <TypographyH3 className="my-4 mt-8">The scoring API</TypographyH3>
          <p className="font-mono mb-2">
            The served model reaches average precision 0.874 and ROC-AUC 0.970
            on held-out synthetic data, at 7–8 ms per score. A FastAPI service
            returns SHAP explanations for every score and runs per-feature
            PSI/KS drift checks; 63 tests run in CI.
          </p>
          <p className="font-mono mb-2 mt-8 text-sm text-muted-foreground">
            All model metrics are measured on synthetic data. The benchmark is
            the subject of my first-author manuscript, under review at Health
            Information Science and Systems (Springer).
          </p>
        </div>
      );
    },
  },
  {
    id: "careerflow",
    category: "Job search platform",
    title: "CareerFlow",
    src: `${BASE_PATH}/careerflow/landing.webp`,
    screenshots: ["landing.webp"],
    skills: {
      frontend: [PROJECT_SKILLS.react, PROJECT_SKILLS.ts],
      backend: [
        PROJECT_SKILLS.fastapi,
        PROJECT_SKILLS.postgres,
        PROJECT_SKILLS.alembic,
        PROJECT_SKILLS.gemini,
        PROJECT_SKILLS.docker,
        PROJECT_SKILLS.githubActions,
      ],
    },
    live: "https://career-platform-delta.vercel.app",
    github: "https://github.com/akshay-hudev/career-flow",
    get content() {
      return (
        <div>
          <TypographyP className="font-mono text-2xl text-center">
            Ranks live jobs against your resume and shows what you are missing.
          </TypographyP>
          <TypographyP className="font-mono ">
            CareerFlow ranks live job listings against your resume, shows the
            skills each one asks for that you are missing, and helps you
            prepare and track applications. Built as my Capabl AgenticAI
            Saksham internship project.
          </TypographyP>
          <ProjectsLinks live={this.live} repo={this.github} />

          <TypographyH3 className="my-4 mt-8">Matching</TypographyH3>
          <p className="font-mono mb-2">
            Parses PDF resumes and ranks live Adzuna jobs by TF-IDF similarity
            with skill-gap analysis, in about 22 ms per search.
          </p>
          <SlideShow images={[`${BASE_PATH}/careerflow/landing.webp`]} />

          <TypographyH3 className="my-4 mt-8">Reliability &amp; security</TypographyH3>
          <p className="font-mono mb-2">
            Gemini advice calls have timeouts, retries and an explicit degraded
            mode. JWT auth with per-user data isolation and rate limiting; I
            fixed a client-IP spoofing flaw in the proxy chain. Alembic
            migrations were rehearsed on a copy of production.
          </p>

          <TypographyH3 className="my-4 mt-8">Testing</TypographyH3>
          <p className="font-mono mb-2">
            136 backend tests at 98% coverage and 15 frontend tests, run in
            GitHub Actions.
          </p>
        </div>
      );
    },
  },
  {
    id: "blockseat",
    category: "NFT ticketing · testnet",
    title: "BlockSeat",
    src: `${BASE_PATH}/blockseat/landing.webp`,
    screenshots: ["landing.webp"],
    skills: {
      frontend: [PROJECT_SKILLS.react],
      backend: [
        PROJECT_SKILLS.solidity,
        PROJECT_SKILLS.openzeppelin,
        PROJECT_SKILLS.hardhat,
        PROJECT_SKILLS.node,
        PROJECT_SKILLS.express,
        PROJECT_SKILLS.mongo,
      ],
    },
    live: "https://blockseat-livid.vercel.app",
    github: "https://github.com/akshay-hudev/BlockSeat",
    get content() {
      return (
        <div>
          <TypographyP className="font-mono text-2xl text-center">
            Event tickets as NFTs, with the rules enforced by the contract.
          </TypographyP>
          <TypographyP className="font-mono ">
            Event tickets as NFTs on Polygon Amoy (testnet) whose resale caps
            and seat rules are enforced by a smart contract, not only by the
            app.
          </TypographyP>
          <ProjectsLinks live={this.live} repo={this.github} />

          <TypographyH3 className="my-4 mt-8">Rules on-chain</TypographyH3>
          <p className="font-mono mb-2">
            Organizer-defined resale caps are enforced in an ERC-721 contract
            (OpenZeppelin 5, Hardhat). Concession seats are non-transferable,
            and tickets are burned on entry, so a second scan is refused.{" "}
            <Link
              href="https://amoy.polygonscan.com/address/0x98Ded7785989E239B51f9F02D96c5Fe8e952F142"
              target="_blank"
              rel="noopener"
              className="underline underline-offset-4"
            >
              See the contract on Polygonscan
            </Link>
            .
          </p>
          <SlideShow images={[`${BASE_PATH}/blockseat/landing.webp`]} />

          <TypographyH3 className="my-4 mt-8">Payments &amp; testing</TypographyH3>
          <p className="font-mono mb-2">
            Minting is payment-bound and idempotent: a Razorpay (test mode)
            payment is verified before anything is minted. 100% contract line
            coverage across 56 tests, plus 91 API tests.
          </p>
          <p className="font-mono mb-2 mt-8 text-sm text-muted-foreground">
            Originally built with H M Ajay and BKS; I rebuilt the contract
            enforcement, backend security and frontend in this version.
          </p>
        </div>
      );
    },
  },
];
export default projects;
