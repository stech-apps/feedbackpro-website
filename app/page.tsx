import Nav from "@/components/Nav";
import Hero from "@/components/Hero";
import ClientLogos from "@/components/ClientLogos";
import SocialProof from "@/components/SocialProof";
import Features from "@/components/Features";
import HowItWorks from "@/components/HowItWorks";
import Pricing from "@/components/Pricing";
import BlogPosts from "@/components/BlogPosts";
import Footer from "@/components/Footer";
import FAQ from "@/components/FAQ";
import { INTRO_VIDEO, hasIntroVideo } from "@/lib/introVideo";

// Rebuild at most once an hour so scheduled blog posts appear after their date.
export const revalidate = 3600;

const videoJsonLd = {
  "@context": "https://schema.org",
  "@type": "VideoObject",
  name: INTRO_VIDEO.title,
  description: INTRO_VIDEO.description,
  thumbnailUrl: `https://i.ytimg.com/vi/${INTRO_VIDEO.youtubeId}/maxresdefault.jpg`,
  uploadDate: INTRO_VIDEO.uploadDate,
  duration: INTRO_VIDEO.duration,
  embedUrl: `https://www.youtube.com/embed/${INTRO_VIDEO.youtubeId}`,
  contentUrl: `https://www.youtube.com/watch?v=${INTRO_VIDEO.youtubeId}`,
};

export default function Home() {
  return (
    <>
      {hasIntroVideo() && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(videoJsonLd).replace(/</g, "\\u003c") }}
        />
      )}
      <Nav />
      <main>
        <Hero />
        <ClientLogos />
        <SocialProof />
        <Features />
        <HowItWorks />
        <Pricing />
        <FAQ />
        <BlogPosts />
      </main>
      <Footer />
    </>
  );
}
