import type { Metadata, ResolvingMetadata } from "next";

const description =
  "Lokesh Addagiri's work with Northeastern's Family Business Consulting Club: the Rifflect campus expansion strategy, the club's website, and the Project Manager role for Spring 2027.";

// A route that sets its own openGraph replaces the root one wholesale, so the
// root preview image is carried over from the parent segment explicitly.
export async function generateMetadata(
  _props: unknown,
  parent: ResolvingMetadata,
): Promise<Metadata> {
  const parentImages = (await parent).openGraph?.images ?? [];
  return {
    title: "Family Business Consulting Club",
    description,
    alternates: {
      canonical: "/fbc",
    },
    openGraph: {
      title: "Family Business Consulting Club | Lokesh Addagiri",
      description,
      url: "/fbc",
      images: parentImages,
    },
    twitter: {
      card: "summary_large_image",
      title: "Family Business Consulting Club | Lokesh Addagiri",
      description,
    },
  };
}

export default function FbcLayout({ children }: { children: React.ReactNode }) {
  return children;
}
