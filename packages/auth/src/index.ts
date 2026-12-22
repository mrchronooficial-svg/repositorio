import prisma from "@gestaomrchrono/db";
import { env } from "@gestaomrchrono/env/server";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),

  trustedOrigins: [env.CORS_ORIGIN, "http://localhost:3010", "http://localhost:3004", "http://localhost:3001"],
  emailAndPassword: {
    enabled: true,
  },
  // Contas so podem ser criadas pelo painel (admin.createUser), que chama a API
  // no servidor. O cadastro publico pela internet fica bloqueado.
  disabledPaths: ["/sign-up/email"],
  plugins: [nextCookies()],

  // Incluir campos customizados do usuário na sessão
  // input: false impede que o proprio usuario defina ou altere esses campos
  user: {
    additionalFields: {
      nivel: {
        type: "string",
        required: false,
        input: false,
      },
      ativo: {
        type: "boolean",
        required: false,
        defaultValue: true,
        input: false,
      },
      acessoFinanceiro: {
        type: "boolean",
        required: false,
        defaultValue: false,
        input: false,
      },
    },
  },

  // Callback para adicionar dados extras à sessão
  session: {
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5, // 5 minutos
    },
  },
});
