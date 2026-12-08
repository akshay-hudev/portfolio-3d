import { ArrowUpRight } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { usePreloader } from "../preloader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { RecordGroup, RecordItem } from "@/data/achievements";

// Shared by the Achievements and Certifications sections: one card per group, side by side on
// wide screens. Same card styling and reveal as the Experience cards.
export const RecordGroups = ({ groups }: { groups: RecordGroup[] }) => (
  <div className="grid gap-6 md:gap-8 lg:grid-cols-3">
    {groups.map((group, index) => (
      <RecordCard key={group.title} group={group} index={index} />
    ))}
  </div>
);

const RecordCard = ({ group, index }: { group: RecordGroup; index: number }) => {
  const { isLoading } = usePreloader();
  return (
    // under preloader: no hidden start style so server html shows the text; remount -> reveal as before
    <motion.div
      key={isLoading ? "static" : "reveal"}
      initial={isLoading ? false : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.1, ease: "easeOut" }}
      viewport={{ once: true, margin: "-50px" }}
      className="h-full"
    >
      <Card
        className={cn(
          "h-full bg-card text-card-foreground border-border",
          "hover:border-primary/20 transition-colors duration-300",
          "shadow-sm hover:shadow-md"
        )}
      >
        <CardHeader className="pb-3">
          <CardTitle className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
            {group.title}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-y divide-border">
            {group.items.map((item) => (
              <li key={item.title} className="py-3 first:pt-0 last:pb-0">
                <RecordLine item={item} />
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </motion.div>
  );
};

const RecordLine = ({ item }: { item: RecordItem }) => {
  const sub = [item.meta, item.when].filter(Boolean).join(" · ");
  const title = item.href ? (
    <a
      href={item.href}
      target="_blank"
      rel="noopener noreferrer"
      className="group/link inline-flex items-start gap-1 underline decoration-primary/40 underline-offset-4 hover:decoration-primary"
    >
      {item.title}
      <ArrowUpRight
        aria-hidden
        className="mt-0.5 size-4 shrink-0 opacity-60 transition-transform group-hover/link:-translate-y-0.5 group-hover/link:translate-x-0.5"
      />
    </a>
  ) : (
    item.title
  );
  return (
    <>
      <p className="font-semibold leading-snug text-foreground">{title}</p>
      {sub ? <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{sub}</p> : null}
    </>
  );
};
