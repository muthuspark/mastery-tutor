import { requirePageUser } from "@/lib/access";
import { QuizPage } from "@/components/quiz-page";
import "katex/dist/katex.min.css";

export default async function QuizRoute() {
  await requirePageUser();
  return <QuizPage />;
}
