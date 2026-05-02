import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPersistenceRepositoryMock } from "./helpers/persistence-repository";

const mocks = vi.hoisted(() => ({
  trackAbEvent: vi.fn(),
  withIdempotency: vi.fn(),
  createGroupDraw: vi.fn(),
  finalizeGroupDraw: vi.fn(),
  getGroupDrawById: vi.fn(),
  joinGroupDraw: vi.fn(),
  listGroupDraws: vi.fn(),
  updateGroupDraw: vi.fn(),
}));

vi.mock("~~/backend/lib/ab/tracking", () => ({
  trackAbEvent: mocks.trackAbEvent,
}));

vi.mock("~~/backend/lib/critical/idempotency", () => ({
  withIdempotency: mocks.withIdempotency,
}));

vi.mock("~~/backend/lib/m1-group-draws", () => ({
  createGroupDraw: mocks.createGroupDraw,
  finalizeGroupDraw: mocks.finalizeGroupDraw,
  getGroupDrawById: mocks.getGroupDrawById,
  joinGroupDraw: mocks.joinGroupDraw,
  listGroupDraws: mocks.listGroupDraws,
  updateGroupDraw: mocks.updateGroupDraw,
}));

describe("group draws service", () => {
  beforeEach(() => {
    for (const mock of Object.values(mocks)) {
      mock.mockReset();
    }
  });

  it("joins draw through idempotent flow and tracks ab conversion", async () => {
    const { joinGroupDrawFlow } = await import(
      "../../backend/lib/group-draws/service"
    );
    const repository = createPersistenceRepositoryMock();
    const entry = {
      id: "gde-1",
      groupDrawId: "gd-1",
      userId: "buyer-1",
      spinId: null,
      holdBerries: 14.2,
      createdAt: "2026-03-28T00:00:00.000Z",
    };

    mocks.withIdempotency.mockImplementation(async (_event, _repository, params) => ({
      idempotencyKey: "idem-1",
      cached: false,
      response: await params.run({ idempotencyKey: "idem-1" }),
    }));
    mocks.joinGroupDraw.mockResolvedValue(entry);
    mocks.trackAbEvent.mockResolvedValue(undefined);

    const result = await joinGroupDrawFlow({
      event: {} as never,
      repository,
      drawId: "gd-1",
      userId: "buyer-1",
    });

    expect(mocks.withIdempotency).toHaveBeenCalledTimes(1);
    expect(mocks.joinGroupDraw).toHaveBeenCalledWith({} as never, {
      drawId: "gd-1",
      userId: "buyer-1",
      idempotencyKey: "idem-1",
    });
    expect(mocks.trackAbEvent).toHaveBeenCalledWith({} as never, {
      eventTypeKey: "group_draw_joined",
      userId: "buyer-1",
      props: {
        groupId: "gd-1",
        entryId: "gde-1",
      },
    });
    expect(result).toEqual({ entry });
  });

  it("creates and lists group draws through service facade", async () => {
    const { createGroupDrawFlow, listGroupDrawsPage } = await import(
      "../../backend/lib/group-draws/service"
    );

    mocks.createGroupDraw.mockResolvedValue({
      id: "gd-1",
      title: "Draw",
    });
    mocks.listGroupDraws.mockResolvedValue([
      {
        id: "gd-1",
        title: "Draw",
      },
    ]);

    const created = await createGroupDrawFlow({
      event: {} as never,
      createdById: "admin-1",
      input: {
        title: "Draw",
        minParticipants: 2,
        items: [{ productId: "prd-1" }],
      },
    });
    const listed = await listGroupDrawsPage({
      event: {} as never,
      status: "OPEN",
      limit: 20,
    });

    expect(mocks.createGroupDraw).toHaveBeenCalledWith({} as never, {
      title: "Draw",
      minParticipants: 2,
      items: [{ productId: "prd-1" }],
      createdById: "admin-1",
    });
    expect(mocks.listGroupDraws).toHaveBeenCalledWith({} as never, {
      status: "OPEN",
      limit: 20,
    });
    expect(created).toEqual({ groupDraw: { id: "gd-1", title: "Draw" } });
    expect(listed).toEqual({ items: [{ id: "gd-1", title: "Draw" }] });
  });

  it("returns detail, update and finalize responses from m1 layer", async () => {
    const {
      finalizeGroupDrawFlow,
      getGroupDrawDetail,
      updateGroupDrawFlow,
    } = await import("../../backend/lib/group-draws/service");

    mocks.getGroupDrawById.mockResolvedValue({ id: "gd-1", title: "Draw" });
    mocks.updateGroupDraw.mockResolvedValue({ id: "gd-1", status: "EXTENDED" });
    mocks.finalizeGroupDraw.mockResolvedValue({ id: "gd-1", status: "CLOSED" });

    const detail = await getGroupDrawDetail({
      event: {} as never,
      drawId: "gd-1",
    });
    const updated = await updateGroupDrawFlow({
      event: {} as never,
      drawId: "gd-1",
      input: { status: "EXTENDED" },
    });
    const finalized = await finalizeGroupDrawFlow({
      event: {} as never,
      drawId: "gd-1",
    });

    expect(detail).toEqual({ groupDraw: { id: "gd-1", title: "Draw" } });
    expect(updated).toEqual({ groupDraw: { id: "gd-1", status: "EXTENDED" } });
    expect(finalized).toEqual({ groupDraw: { id: "gd-1", status: "CLOSED" } });
  });
});
