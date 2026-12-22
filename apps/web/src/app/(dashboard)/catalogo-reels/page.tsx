import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@gestaomrchrono/auth";
import prisma from "@gestaomrchrono/db";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { CatalogoReelsPage } from "./catalogo-reels-page";

export default async function Page() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) redirect("/login");

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { nivel: true },
  });
  if (user?.nivel !== "ADMINISTRADOR" && user?.nivel !== "SOCIO") redirect("/dashboard");

  return (
    <div>
      <Breadcrumbs items={[{ label: "Catálogo Reels" }]} />
      <CatalogoReelsPage />
    </div>
  );
}
