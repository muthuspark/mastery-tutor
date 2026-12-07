import type { Metadata } from "next";
import { LandingPage } from "@/components/landing-page";
import { LandingStructuredData } from "@/components/landing-structured-data";
import { TodaysStudy } from "@/components/todays-study";
import { currentUser } from "@/lib/access";
import { CourseList, type CourseSummary } from "@/components/course-list";
import { listUserCourses } from "@/lib/course-list";
import { NewCourseForm } from "@/components/new-course-form";
import "./studies.css";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default async function HomePage() {
  const user = await currentUser();
  if (!user) return <><LandingStructuredData /><LandingPage /></>;
  let initialCourses: CourseSummary[] | undefined;
  try {
    initialCourses = listUserCourses(user.id).map(({ id, topic, createdAt, startedAt, preparationStatus, progress }) => ({
      id, topic, createdAt: createdAt.toISOString(), startedAt: startedAt?.toISOString() ?? null, preparationStatus, progress,
    }));
  } catch { /* Keep the client loading/retry path available if the initial read fails. */ }
  return (
    <main id="main-content" tabIndex={-1} className="page-shell home-page studies-page">
      <header className="studies-intro">
        <h1>Your learning workspace</h1>
        <p>A little progress, one chapter at a time.</p>
      </header>
      <CourseList initialCourses={initialCourses} today={<TodaysStudy />}>
        <section className="course-creation" aria-labelledby="creation-title">
          <h2 id="creation-title" className="display">Start something new</h2>
          <NewCourseForm />
        </section>
      </CourseList>
    </main>
  );
}
