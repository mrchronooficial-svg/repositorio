import { listarReelsPublicos } from "@gestaomrchrono/api/services/reels.service";
import { ReelsFeed } from "@/components/reels/ReelsFeed";
import { obterOrigem } from "@/lib/reels/origem";

export default async function ReelsPage() {
  const [posts, origem] = await Promise.all([listarReelsPublicos(), obterOrigem()]);
  return <ReelsFeed posts={posts} origem={origem} />;
}
