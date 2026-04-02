import { z } from "zod";
import { COOKIE_NAME } from "../shared/const.js";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import * as db from "./db";

export const appRouter = router({
  // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  teams: router({
    list: protectedProcedure.query(({ ctx }) => db.getUserTeams(ctx.user.id)),
    create: protectedProcedure
      .input(z.object({
        name: z.string().min(1).max(255),
        description: z.string().optional(),
      }))
      .mutation(({ ctx, input }) =>
        db.createTeam({
          name: input.name,
          description: input.description || null,
          ownerId: ctx.user.id,
        })
      ),
  }),

  inventory: router({
    list: protectedProcedure
      .input(z.object({ teamId: z.number() }))
      .query(async ({ ctx, input }) => {
        const hasAccess = await db.checkTeamAccess(input.teamId, ctx.user.id);
        if (!hasAccess) throw new Error("UNAUTHORIZED");
        return db.getTeamInventoryItems(input.teamId);
      }),
  }),

  logs: router({
    list: protectedProcedure
      .input(z.object({ teamId: z.number() }))
      .query(async ({ ctx, input }) => {
        const hasAccess = await db.checkTeamAccess(input.teamId, ctx.user.id);
        if (!hasAccess) throw new Error("UNAUTHORIZED");
        return db.getTeamOperationLogs(input.teamId);
      }),
  }),
});

export type AppRouter = typeof appRouter;
