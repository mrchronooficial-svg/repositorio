import { listarReelsPublicos } from "@gestaomrchrono/api/services/reels.service";
import { ReelsFeed } from "@/components/reels/ReelsFeed";
import { obterOrigem, temBarrasTranslucidas } from "@/lib/reels/origem";

export default async function ReelsPage() {
  const [posts, origem, telaCheia] = await Promise.all([
    listarReelsPublicos(),
    obterOrigem(),
    temBarrasTranslucidas(),
  ]);
  return <ReelsFeed posts={posts} origem={origem} telaCheia={telaCheia} />;
}
