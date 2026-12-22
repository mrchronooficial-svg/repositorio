import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@gestaomrchrono/api/routers/index";

type Saidas = inferRouterOutputs<AppRouter>["reelsAdmin"];

export type PostAdmin = Saidas["listar"][number];
export type ComentarioAdmin = Saidas["listarComentarios"][number];
