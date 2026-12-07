import { cn } from "@/lib/utils"
import Link from "next/link"
import { BoxReveal } from "../reveal-animations"
import { ReactNode } from "react"

export const SectionHeader = ({ id, title, desc, note, className }: { id: string, title: string | ReactNode, desc?: string, note?: ReactNode, className?: string }) => {
  return (

    <div className={cn("top-[70px] sticky mb-96", className)}>
      <Link href={`#${id}`}>
        <BoxReveal width="100%">
          <h2
            className={cn(
              "text-4xl text-center md:text-7xl font-bold",
              "text-foreground"
            )}
          >
            {title}
          </h2>
        </BoxReveal>
      </Link>
      <p className="mx-auto line-clamp-4 max-w-3xl font-normal text-base text-center text-muted-foreground">
        {desc}
      </p>
      {note ? (
        <p className="mx-auto mt-2 max-w-3xl px-4 text-center text-xs text-muted-foreground/80 md:text-sm">
          {note}
        </p>
      ) : null}
    </div>
  )
}
