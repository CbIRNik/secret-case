import type { H3Event } from "h3";
import { trackAbEvent } from "~~/backend/lib/ab/tracking";
import { withIdempotency } from "~~/backend/lib/critical/idempotency";
import {
  createGroupDraw,
  finalizeGroupDraw,
  getGroupDrawById,
  joinGroupDraw,
  listGroupDraws,
  updateGroupDraw,
} from "~~/backend/lib/m1-group-draws";
import type { PersistenceRepository } from "~~/backend/lib/persistence/contract";
import type {
  GroupDrawDetailDto,
  GroupDrawEntryDto,
  GroupDrawListItemDto,
} from "~~/core/contracts/api";

export async function listGroupDrawsPage(args: {
  event: H3Event;
  status?: "OPEN" | "CLOSED" | "CANCELED" | "EXTENDED";
  limit?: number;
}): Promise<{ items: GroupDrawListItemDto[] }> {
  const items = await listGroupDraws(args.event, {
    status: args.status,
    limit: args.limit,
  });

  return { items };
}

export async function createGroupDrawFlow(args: {
  event: H3Event;
  createdById: string;
  input: {
    title: string;
    minParticipants: number;
    maxParticipants?: number | null;
    scheduledAt?: string | null;
    underfillAction?: "EXTEND" | "CANCEL" | null;
    items: Array<{ productId: string }>;
  };
}): Promise<{ groupDraw: GroupDrawDetailDto }> {
  const groupDraw = await createGroupDraw(args.event, {
    ...args.input,
    createdById: args.createdById,
  });

  return { groupDraw };
}

export async function getGroupDrawDetail(args: {
  event: H3Event;
  drawId: string;
}): Promise<{ groupDraw: GroupDrawDetailDto }> {
  return {
    groupDraw: await getGroupDrawById(args.event, args.drawId),
  };
}

export async function updateGroupDrawFlow(args: {
  event: H3Event;
  drawId: string;
  input: {
    title?: string;
    minParticipants?: number;
    maxParticipants?: number | null;
    scheduledAt?: string | null;
    status?: "OPEN" | "CLOSED" | "CANCELED" | "EXTENDED";
    underfillAction?: "EXTEND" | "CANCEL";
  };
}): Promise<{ groupDraw: GroupDrawDetailDto }> {
  return {
    groupDraw: await updateGroupDraw(args.event, args.drawId, args.input),
  };
}

export async function joinGroupDrawFlow(args: {
  event: H3Event;
  repository: PersistenceRepository;
  drawId: string;
  userId: string;
}): Promise<{ entry: GroupDrawEntryDto }> {
  const result = await withIdempotency(args.event, args.repository, {
    route: `/api/v1/group-draws/${args.drawId}/entries`,
    userId: args.userId,
    run: async ({ idempotencyKey }) => {
      const entry = await joinGroupDraw(args.event, {
        drawId: args.drawId,
        userId: args.userId,
        idempotencyKey,
      });

      await trackAbEvent(args.event, {
        eventTypeKey: "group_draw_joined",
        userId: args.userId,
        props: {
          groupId: args.drawId,
          entryId: entry.id,
        },
      });

      return { entry };
    },
  });

  return result.response;
}

export async function finalizeGroupDrawFlow(args: {
  event: H3Event;
  drawId: string;
}): Promise<{ groupDraw: GroupDrawDetailDto }> {
  return {
    groupDraw: await finalizeGroupDraw(args.event, args.drawId),
  };
}
