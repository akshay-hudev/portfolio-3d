import { ACHIEVEMENTS } from "@/data/achievements";
import { SectionHeader } from "./section-header";
import SectionWrapper from "../ui/section-wrapper";
import { RecordGroups } from "./record-groups";

const AchievementsSection = () => {
  return (
    <SectionWrapper
      id="achievements"
      className="flex flex-col items-center justify-center min-h-[100vh] py-20"
    >
      <div className="w-full max-w-6xl px-4 md:px-8 mx-auto">
        <SectionHeader
          id="achievements"
          title="Achievements"
          desc="Recognition, hackathons and leadership."
          className="mb-12 md:mb-20 mt-0"
        />
        <RecordGroups groups={ACHIEVEMENTS} />
      </div>
    </SectionWrapper>
  );
};

export default AchievementsSection;
