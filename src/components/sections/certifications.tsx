import { CERTIFICATIONS } from "@/data/achievements";
import { SectionHeader } from "./section-header";
import SectionWrapper from "../ui/section-wrapper";
import { RecordGroups } from "./record-groups";

const CertificationsSection = () => {
  return (
    <SectionWrapper
      id="certifications"
      className="flex flex-col items-center justify-center min-h-[100vh] py-20"
    >
      <div className="w-full max-w-6xl px-4 md:px-8 mx-auto">
        <SectionHeader
          id="certifications"
          title="Certifications"
          desc="Courses, programmes and internship certificates. Each one opens the certificate."
          className="mb-12 md:mb-20 mt-0"
        />
        <RecordGroups groups={CERTIFICATIONS} />
      </div>
    </SectionWrapper>
  );
};

export default CertificationsSection;
