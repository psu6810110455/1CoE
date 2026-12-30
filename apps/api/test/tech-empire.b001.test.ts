import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import { TechEmpireV1 } from '@1coe/shared';
import { createApp } from '../src/app.js';
import { signAuthToken } from '../src/common/middleware/auth.js';
import { TechEmpireError } from '../src/modules/tech-empire/tech-empire.errors.js';
import { MemoryTechEmpireRepository } from '../src/modules/tech-empire/tech-empire.repository.js';
import { TechEmpireService } from '../src/modules/tech-empire/tech-empire.service.js';

function createClock(startIso = '2026-12-30T00:00:00.000Z') {
  let currentMs = Date.parse(startIso);
  return {
    now: () => new Date(currentMs),
    advanceMs: (ms: number) => {
      currentMs += ms;
    },
  };
}

async function setupTwoPlayerPlayingRoom(seed = 'SEED-B001-TEST', maxTurns = 3) {
  const clock = createClock();
  const repo = new MemoryTechEmpireRepository();
  const service = new TechEmpireService(repo, { now: clock.now });

  const hostSession = await service.createRoom(
    {
      schemaVersion: 1,
      mode: 'classroom',
      maxPlayers: 4,
      turnDurationSec: 30,
      maxTurns,
      profile: {
        displayName: 'May',
        companyName: 'May Tech',
        specialization: 'hardware',
      },
    },
    undefined,
    seed,
  );

  const guestJoin = await service.joinRoom(hostSession.state.room.roomCode, {
    schemaVersion: 1,
    profile: {
      displayName: 'Kai',
      companyName: 'Kai Cloud',
      specialization: 'cloud',
    },
  });

  const roomId = hostSession.state.room.roomId;
  const startRes = await service.executeAction(hostSession.roomSessionToken, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId,
    turnId: 'lobby',
    type: 'START_GAME',
    payload: {},
  });
  assert.equal(startRes.ack.success, true);

  return {
    clock,
    repo,
    service,
    roomId,
    roomCode: hostSession.state.room.roomCode,
    hostToken: hostSession.roomSessionToken,
    hostId: hostSession.state.self.playerId,
    guestToken: guestJoin.session.roomSessionToken,
    guestId: guestJoin.session.state.self.playerId,
  };
}

test('room auth separation: optional /api/auth on create/join, roomSessionToken on state, late join ROOM_ALREADY_STARTED', async () => {
  const clock = createClock();
  const repo = new MemoryTechEmpireRepository();
  const service = new TechEmpireService(repo, { now: clock.now });

  const authToken = signAuthToken({
    id: randomUUID(),
    studentId: '6810110571',
    displayName: 'AG2 User',
    cohort: 'CoE#68',
  });

  // Valid /api/auth token binds userId on room create.
  const hostSession = await service.createRoom(
    {
      schemaVersion: 1,
      mode: 'classroom',
      maxPlayers: 2,
      turnDurationSec: 25,
      maxTurns: 4,
      profile: { displayName: 'Host', companyName: 'Host Corp' },
    },
    `Bearer ${authToken}`,
  );
  const storedRoom = await repo.findRoomById(hostSession.state.room.roomId);
  assert.ok(storedRoom);
  assert.ok(storedRoom.players[0]?.userId);

  // Invalid auth token on join must be rejected with UNAUTHORIZED.
  await assert.rejects(
    () =>
      service.joinRoom(
        hostSession.state.room.roomCode,
        {
          schemaVersion: 1,
          profile: { displayName: 'Bad', companyName: 'Bad Corp' },
        },
        'Bearer invalid.token.here',
      ),
    (err: unknown) => err instanceof TechEmpireError && err.code === 'UNAUTHORIZED',
  );

  // Passing roomSessionToken as /api/auth token on create must also be rejected.
  await assert.rejects(
    () =>
      service.createRoom(
        {
          schemaVersion: 1,
          mode: 'singleplayer',
          maxPlayers: 1,
          turnDurationSec: 25,
          maxTurns: 4,
          profile: { displayName: 'Mix', companyName: 'Mix Corp' },
        },
        `Bearer ${hostSession.roomSessionToken}`,
      ),
    (err: unknown) => err instanceof TechEmpireError && err.code === 'UNAUTHORIZED',
  );

  // Passing /api/auth token to getRoomState must be rejected (requires roomSessionToken).
  await assert.rejects(
    () => service.getRoomState(hostSession.state.room.roomId, `Bearer ${authToken}`),
    (err: unknown) => err instanceof TechEmpireError && err.code === 'UNAUTHORIZED',
  );

  // Guest join without auth header succeeds with userId = null.
  const guestJoin = await service.joinRoom(hostSession.state.room.roomCode, {
    schemaVersion: 1,
    profile: { displayName: 'Guest', companyName: 'Guest Tech' },
  });
  const afterJoin = await repo.findRoomById(hostSession.state.room.roomId);
  assert.equal(afterJoin?.players[1]?.userId, null);

  // Third player hits ROOM_FULL.
  await assert.rejects(
    () =>
      service.joinRoom(hostSession.state.room.roomCode, {
        schemaVersion: 1,
        profile: { displayName: 'Extra', companyName: 'Extra Co' },
      }),
    (err: unknown) => err instanceof TechEmpireError && err.code === 'ROOM_FULL',
  );

  // Non-host cannot START_GAME.
  const nonHostStart = await service.executeAction(guestJoin.session.roomSessionToken, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId: hostSession.state.room.roomId,
    turnId: 'lobby',
    type: 'START_GAME',
    payload: {},
  });
  assert.equal(nonHostStart.ack.success, false);
  if (!nonHostStart.ack.success) {
    assert.equal(nonHostStart.ack.error.code, 'NOT_HOST');
  }

  // Host starts game -> late join fails with ROOM_ALREADY_STARTED.
  const hostStart = await service.executeAction(hostSession.roomSessionToken, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId: hostSession.state.room.roomId,
    turnId: 'lobby',
    type: 'START_GAME',
    payload: {},
  });
  assert.equal(hostStart.ack.success, true);

  await assert.rejects(
    () =>
      service.joinRoom(hostSession.state.room.roomCode, {
        schemaVersion: 1,
        profile: { displayName: 'Late', companyName: 'Late Co' },
      }),
    (err: unknown) => err instanceof TechEmpireError && err.code === 'ROOM_ALREADY_STARTED',
  );

  // State isolation: host sees only host city; guest sees only guest city.
  const hostState = await service.getRoomStateByToken(
    hostSession.state.room.roomId,
    hostSession.roomSessionToken,
  );
  const guestState = await service.getRoomStateByToken(
    hostSession.state.room.roomId,
    guestJoin.session.roomSessionToken,
  );
  assert.ok('city' in hostState && 'city' in guestState);
  assert.equal(hostState.city.company.ownerPlayerId, hostSession.state.self.playerId);
  assert.equal(guestState.city.company.ownerPlayerId, guestJoin.session.state.self.playerId);
  assert.notEqual(hostState.city.company.companyId, guestState.city.company.companyId);
});

test('BUILD validates catalog cost, multi-tile footprint, auto-assigns idle workers, and keeps energyCapacity non-cumulative', async () => {
  const ctx = await setupTwoPlayerPlayingRoom();

  const beforeState = await ctx.service.getRoomStateByToken(ctx.roomId, ctx.hostToken);
  assert.ok('city' in beforeState);
  const initialMoney = beforeState.city.company.resources.money;
  const initialIdle = beforeState.city.company.resources.workforceIdle;
  assert.equal(initialIdle, 2);

  // Build mine (1x1, cost 150) at (1,0).
  const buildMine = await ctx.service.executeAction(ctx.hostToken, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId: ctx.roomId,
    turnId: 't1',
    type: 'BUILD',
    payload: { buildingType: 'mine', x: 1, y: 0 },
  });
  assert.equal(buildMine.ack.success, true);
  assert.equal(buildMine.eventsByPlayer.size, 1);
  assert.ok(buildMine.eventsByPlayer.has(ctx.hostId));

  const afterMine = await ctx.service.getRoomStateByToken(ctx.roomId, ctx.hostToken);
  assert.ok('city' in afterMine);
  assert.equal(
    afterMine.city.company.resources.money,
    initialMoney - TechEmpireV1.buildingCatalog.mine.cost.money,
  );
  assert.equal(afterMine.turn.actionPointsRemaining, 2);
  assert.equal(afterMine.city.buildings.length, 2);
  const mine = afterMine.city.buildings.find((b) => b.type === 'mine');
  assert.ok(mine);
  assert.equal(mine.assignedWorkers, 2);
  assert.equal(afterMine.city.company.resources.workforceIdle, 0);
  assert.equal(
    afterMine.city.employees.filter(
      (e) => e.assignedBuildingId === mine.buildingId && e.state === 'commuting',
    ).length,
    2,
  );

  // Attempt 2x1 power_plant overlapping (1,0) via (0,0) or (1,0) -> TILE_OCCUPIED, no money/AP deducted.
  const overlapRes = await ctx.service.executeAction(ctx.hostToken, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId: ctx.roomId,
    turnId: 't1',
    type: 'BUILD',
    payload: { buildingType: 'power_plant', x: 1, y: 0 },
  });
  assert.equal(overlapRes.ack.success, false);
  if (!overlapRes.ack.success) {
    assert.equal(overlapRes.ack.error.code, 'TILE_OCCUPIED');
  }
  const afterOverlap = await ctx.service.getRoomStateByToken(ctx.roomId, ctx.hostToken);
  assert.ok('city' in afterOverlap);
  assert.equal(afterOverlap.city.company.resources.money, afterMine.city.company.resources.money);
  assert.equal(afterOverlap.turn.actionPointsRemaining, 2);

  // Build valid 2x1 power_plant at (2,0) -> energyCapacity becomes 10 + 10 = 20; 0 idle workers so waits cleanly.
  const buildPlant = await ctx.service.executeAction(ctx.hostToken, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId: ctx.roomId,
    turnId: 't1',
    type: 'BUILD',
    payload: { buildingType: 'power_plant', x: 2, y: 0 },
  });
  assert.equal(buildPlant.ack.success, true);

  const afterPlant = await ctx.service.getRoomStateByToken(ctx.roomId, ctx.hostToken);
  assert.ok('city' in afterPlant);
  assert.equal(afterPlant.city.company.resources.energyCapacity, 20);
  const plant = afterPlant.city.buildings.find((b) => b.type === 'power_plant');
  assert.equal(plant?.assignedWorkers, 0);

  // Resolve Turn 1 and Turn 2 -> energyCapacity MUST stay 20 (never cumulative 30 or 40!).
  await ctx.service.executeAction(ctx.hostToken, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId: ctx.roomId,
    turnId: 't1',
    type: 'END_TURN',
    payload: {},
  });
  await ctx.service.executeAction(ctx.guestToken, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId: ctx.roomId,
    turnId: 't1',
    type: 'END_TURN',
    payload: {},
  });

  const turn2State = await ctx.service.getRoomStateByToken(ctx.roomId, ctx.hostToken);
  assert.ok('city' in turn2State);
  assert.equal(turn2State.turn.turnNumber, 2);
  assert.equal(turn2State.city.company.resources.energyCapacity, 20);
  // Commuting workers must now be working.
  assert.equal(
    turn2State.city.employees.filter(
      (e) => e.assignedBuildingId === mine.buildingId && e.state === 'working',
    ).length,
    2,
  );
  // Mine produced 4 rawMaterials on turn tick.
  assert.equal(
    turn2State.city.company.resources.rawMaterials,
    afterPlant.city.company.resources.rawMaterials + 4,
  );
});

test('idempotency prevents double deduction on retry and returns DUPLICATE_ACTION on mismatched payload', async () => {
  const ctx = await setupTwoPlayerPlayingRoom();
  const sharedActionId = randomUUID();

  const buildCommand = {
    schemaVersion: 1,
    actionId: sharedActionId,
    roomId: ctx.roomId,
    turnId: 't1',
    type: 'BUILD',
    payload: { buildingType: 'office', x: 1, y: 0 },
  };

  const first = await ctx.service.executeAction(ctx.hostToken, buildCommand);
  assert.equal(first.ack.success, true);
  if (!first.ack.success) return;

  const afterFirst = await ctx.service.getRoomStateByToken(ctx.roomId, ctx.hostToken);
  assert.ok('city' in afterFirst);
  const moneyAfterFirst = afterFirst.city.company.resources.money;
  const apAfterFirst = afterFirst.turn.actionPointsRemaining;

  // Retry exact same actionId + same payload (even with different key ordering).
  const retry = await ctx.service.executeAction(ctx.hostToken, {
    actionId: sharedActionId,
    type: 'BUILD',
    turnId: 't1',
    roomId: ctx.roomId,
    schemaVersion: 1,
    payload: { y: 0, x: 1, buildingType: 'office' },
  });
  assert.equal(retry.ack.success, true);
  if (retry.ack.success) {
    assert.equal(retry.ack.sequence, first.ack.sequence);
  }
  assert.equal(retry.eventsByPlayer.size, 0);

  const afterRetry = await ctx.service.getRoomStateByToken(ctx.roomId, ctx.hostToken);
  assert.ok('city' in afterRetry);
  assert.equal(afterRetry.city.company.resources.money, moneyAfterFirst);
  assert.equal(afterRetry.turn.actionPointsRemaining, apAfterFirst);
  assert.equal(afterRetry.city.buildings.length, 2);

  // Same actionId with different payload -> DUPLICATE_ACTION.
  const mismatch = await ctx.service.executeAction(ctx.hostToken, {
    schemaVersion: 1,
    actionId: sharedActionId,
    roomId: ctx.roomId,
    turnId: 't1',
    type: 'BUILD',
    payload: { buildingType: 'mine', x: 2, y: 0 },
  });
  assert.equal(mismatch.ack.success, false);
  if (!mismatch.ack.success) {
    assert.equal(mismatch.ack.error.code, 'DUPLICATE_ACTION');
    assert.equal(mismatch.ack.error.actionId, sharedActionId);
  }
});

test('RESEARCH checks prerequisites, deducts researchPoints, and unlocks on turn tick', async () => {
  const ctx = await setupTwoPlayerPlayingRoom();

  // Attempt tier-2 chip2 without chip1 -> INVALID_ACTION.
  const missingPrereq = await ctx.service.executeAction(ctx.hostToken, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId: ctx.roomId,
    turnId: 't1',
    type: 'RESEARCH',
    payload: { techId: 'chip2' },
  });
  assert.equal(missingPrereq.ack.success, false);
  if (!missingPrereq.ack.success) {
    assert.equal(missingPrereq.ack.error.code, 'INVALID_ACTION');
  }

  // Start chip1 (cost 4, starter researchPoints = 5).
  const startChip1 = await ctx.service.executeAction(ctx.hostToken, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId: ctx.roomId,
    turnId: 't1',
    type: 'RESEARCH',
    payload: { techId: 'chip1' },
  });
  assert.equal(startChip1.ack.success, true);

  const midTurn = await ctx.service.getRoomStateByToken(ctx.roomId, ctx.hostToken);
  assert.ok('city' in midTurn);
  assert.equal(midTurn.city.company.resources.researchPoints, 1);
  assert.equal(midTurn.city.research.activeResearch?.techId, 'chip1');

  // Resolve turn 1 -> chip1 unlocked and activeResearch cleared.
  await ctx.service.executeAction(ctx.hostToken, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId: ctx.roomId,
    turnId: 't1',
    type: 'END_TURN',
    payload: {},
  });
  await ctx.service.executeAction(ctx.guestToken, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId: ctx.roomId,
    turnId: 't1',
    type: 'END_TURN',
    payload: {},
  });

  const turn2 = await ctx.service.getRoomStateByToken(ctx.roomId, ctx.hostToken);
  assert.ok('city' in turn2);
  assert.ok(turn2.city.research.unlockedTechIds.includes('chip1'));
  assert.equal(turn2.city.research.activeResearch, undefined);

  // Attempting chip2 now fails with INSUFFICIENT_RESOURCES (cost 8, player has 1).
  const lowRp = await ctx.service.executeAction(ctx.hostToken, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId: ctx.roomId,
    turnId: 't2',
    type: 'RESEARCH',
    payload: { techId: 'chip2' },
  });
  assert.equal(lowRp.ack.success, false);
  if (!lowRp.ack.success) {
    assert.equal(lowRp.ack.error.code, 'INSUFFICIENT_RESOURCES');
  }
});

test('PLACE_ORDER matches FIFO across players atomically, prevents self-matching, and keeps market synced', async () => {
  const ctx = await setupTwoPlayerPlayingRoom();

  const hostBefore = await ctx.service.getRoomStateByToken(ctx.roomId, ctx.hostToken);
  const guestBefore = await ctx.service.getRoomStateByToken(ctx.roomId, ctx.guestToken);
  assert.ok('city' in hostBefore && 'city' in guestBefore);

  // Host posts SELL 4 rawMaterials @ 5 (price 5 does not match NPC quote at 2).
  const hostSell = await ctx.service.executeAction(ctx.hostToken, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId: ctx.roomId,
    turnId: 't1',
    type: 'PLACE_ORDER',
    payload: { resource: 'rawMaterials', side: 'sell', quantity: 4, unitPrice: 5 },
  });
  assert.equal(hostSell.ack.success, true);

  // Host tries BUY 4 rawMaterials @ 5 -> must NOT self-match.
  const hostSelfBuy = await ctx.service.executeAction(ctx.hostToken, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId: ctx.roomId,
    turnId: 't1',
    type: 'PLACE_ORDER',
    payload: { resource: 'rawMaterials', side: 'buy', quantity: 4, unitPrice: 5 },
  });
  assert.equal(hostSelfBuy.ack.success, true);

  const afterSelf = await ctx.service.getRoomStateByToken(ctx.roomId, ctx.hostToken);
  assert.ok('city' in afterSelf);
  assert.equal(afterSelf.market.openOrders.length, 2);

  // Guest posts BUY 4 rawMaterials @ 5 -> matches Host's SELL order atomically!
  const guestBuyActionId = randomUUID();
  const guestBuy = await ctx.service.executeAction(ctx.guestToken, {
    schemaVersion: 1,
    actionId: guestBuyActionId,
    roomId: ctx.roomId,
    turnId: 't1',
    type: 'PLACE_ORDER',
    payload: { resource: 'rawMaterials', side: 'buy', quantity: 4, unitPrice: 5 },
  });
  assert.equal(guestBuy.ack.success, true);

  // Retry Guest's BUY order -> idempotent, no second transfer!
  const guestBuyRetry = await ctx.service.executeAction(ctx.guestToken, {
    schemaVersion: 1,
    actionId: guestBuyActionId,
    roomId: ctx.roomId,
    turnId: 't1',
    type: 'PLACE_ORDER',
    payload: { resource: 'rawMaterials', side: 'buy', quantity: 4, unitPrice: 5 },
  });
  assert.equal(guestBuyRetry.ack.success, true);

  const hostAfter = await ctx.service.getRoomStateByToken(ctx.roomId, ctx.hostToken);
  const guestAfter = await ctx.service.getRoomStateByToken(ctx.roomId, ctx.guestToken);
  assert.ok('city' in hostAfter && 'city' in guestAfter);

  // Host escrowed 4 rawMaterials & 20 money (self buy), received +20 money from guest sale -> net money unchanged, rawMaterials -4.
  assert.equal(
    hostAfter.city.company.resources.rawMaterials,
    hostBefore.city.company.resources.rawMaterials - 4,
  );
  assert.equal(hostAfter.city.company.resources.money, hostBefore.city.company.resources.money);
  // Guest paid 20 money and received +4 rawMaterials.
  assert.equal(
    guestAfter.city.company.resources.money,
    guestBefore.city.company.resources.money - 20,
  );
  assert.equal(
    guestAfter.city.company.resources.rawMaterials,
    guestBefore.city.company.resources.rawMaterials + 4,
  );
  // Shared market view is identical for both players; only Host's open buy order remains.
  assert.deepEqual(hostAfter.market, guestAfter.market);
  assert.equal(hostAfter.market.openOrders.length, 1);
  assert.equal(hostAfter.market.openOrders[0]?.side, 'buy');
});

test('multi-room isolation: orderIds and eventIds stay globally unique across rooms and orders never cross-match', async () => {
  const clock = createClock('2026-12-30T11:00:00.000Z');
  const repo = new MemoryTechEmpireRepository();
  const service = new TechEmpireService(repo, { now: clock.now });

  // Create two separate concurrent rooms sharing the same repository (same DB tables).
  const roomAHost = await service.createRoom({
    schemaVersion: 1,
    mode: 'classroom',
    maxPlayers: 4,
    turnDurationSec: 30,
    maxTurns: 4,
    profile: { displayName: 'A1', companyName: 'RoomA Host' },
  });
  const roomAGuest = await service.joinRoom(roomAHost.state.room.roomCode, {
    schemaVersion: 1,
    profile: { displayName: 'A2', companyName: 'RoomA Guest' },
  });

  const roomBHost = await service.createRoom({
    schemaVersion: 1,
    mode: 'classroom',
    maxPlayers: 4,
    turnDurationSec: 30,
    maxTurns: 4,
    profile: { displayName: 'B1', companyName: 'RoomB Host' },
  });
  const roomBGuest = await service.joinRoom(roomBHost.state.room.roomCode, {
    schemaVersion: 1,
    profile: { displayName: 'B2', companyName: 'RoomB Guest' },
  });

  const roomAId = roomAHost.state.room.roomId;
  const roomBId = roomBHost.state.room.roomId;
  assert.notEqual(roomAId, roomBId);

  const startA = await service.executeAction(roomAHost.roomSessionToken, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId: roomAId,
    turnId: 'lobby',
    type: 'START_GAME',
    payload: {},
  });
  const startB = await service.executeAction(roomBHost.roomSessionToken, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId: roomBId,
    turnId: 'lobby',
    type: 'START_GAME',
    payload: {},
  });
  assert.equal(startA.ack.success, true);
  assert.equal(startB.ack.success, true);

  // Room A places SELL 4 rawMaterials @ 5; Room B places BUY 4 rawMaterials @ 5.
  // They MUST NOT match across rooms and their orderIds & eventIds MUST NOT collide!
  const orderA = await service.executeAction(roomAHost.roomSessionToken, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId: roomAId,
    turnId: 't1',
    type: 'PLACE_ORDER',
    payload: { resource: 'rawMaterials', side: 'sell', quantity: 4, unitPrice: 5 },
  });
  const orderB = await service.executeAction(roomBHost.roomSessionToken, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId: roomBId,
    turnId: 't1',
    type: 'PLACE_ORDER',
    payload: { resource: 'rawMaterials', side: 'buy', quantity: 4, unitPrice: 5 },
  });
  assert.equal(orderA.ack.success, true);
  assert.equal(orderB.ack.success, true);

  const stateA = await service.getRoomStateByToken(roomAId, roomAGuest.session.roomSessionToken);
  const stateB = await service.getRoomStateByToken(roomBId, roomBGuest.session.roomSessionToken);
  assert.ok('city' in stateA && 'city' in stateB);

  // Neither order matched cross-room; each room sees only its own 1 open order.
  assert.equal(stateA.market.openOrders.length, 1);
  assert.equal(stateB.market.openOrders.length, 1);

  const orderIdA = stateA.market.openOrders[0]!.orderId;
  const orderIdB = stateB.market.openOrders[0]!.orderId;
  assert.notEqual(orderIdA, orderIdB);
  assert.ok(orderIdA.startsWith(`${roomAId}_ord_`));
  assert.ok(orderIdB.startsWith(`${roomBId}_ord_`));

  // Event IDs across rooms are also globally unique.
  const eventIdsA = [...orderA.eventsByPlayer.values()].map((e) => e.eventId);
  const eventIdsB = [...orderB.eventsByPlayer.values()].map((e) => e.eventId);
  for (const idA of eventIdsA) {
    assert.ok(idA.startsWith(`${roomAId}_evt_`));
    assert.equal(eventIdsB.includes(idA), false);
  }
  for (const idB of eventIdsB) {
    assert.ok(idB.startsWith(`${roomBId}_evt_`));
  }
});

test('deterministic replay, per-(room, player) sequence integrity, resume, TURN_EXPIRED, and MATCH_FINISHED', async () => {
  async function runSingleplayerMatch(seed: string) {
    const clock = createClock('2026-12-30T10:00:00.000Z');
    const repo = new MemoryTechEmpireRepository();
    const service = new TechEmpireService(repo, { now: clock.now });
    const session = await service.createRoom(
      {
        schemaVersion: 1,
        mode: 'singleplayer',
        maxPlayers: 1,
        turnDurationSec: 30,
        maxTurns: 2,
        profile: { displayName: 'Solo', companyName: 'Solo Labs', specialization: 'software' },
      },
      undefined,
      seed,
    );
    const roomId = session.state.room.roomId;
    const token = session.roomSessionToken;
    const playerId = session.state.self.playerId;

    await service.executeAction(token, {
      schemaVersion: 1,
      actionId: randomUUID(),
      roomId,
      turnId: 'lobby',
      type: 'START_GAME',
      payload: {},
    });
    await service.executeAction(token, {
      schemaVersion: 1,
      actionId: randomUUID(),
      roomId,
      turnId: 't1',
      type: 'BUILD',
      payload: { buildingType: 'research_lab', x: 1, y: 0 },
    });
    await service.executeAction(token, {
      schemaVersion: 1,
      actionId: randomUUID(),
      roomId,
      turnId: 't1',
      type: 'END_TURN',
      payload: {},
    });
    const finalRes = await service.executeAction(token, {
      schemaVersion: 1,
      actionId: randomUUID(),
      roomId,
      turnId: 't2',
      type: 'END_TURN',
      payload: {},
    });
    assert.equal(finalRes.ack.success, true);
    const finishEvent = finalRes.eventsByPlayer.get(playerId);
    assert.ok(finishEvent);
    assert.equal(finishEvent.type, 'MATCH_FINISHED');
    TechEmpireV1.Event.parse(finishEvent);

    const resumed = await service.resumeRoom(token, {
      schemaVersion: 1,
      roomId,
      lastSequence: 1,
    });
    assert.ok('city' in resumed);
    assert.equal(resumed.room.status, 'finished');
    assert.equal(resumed.lastSequence, finishEvent.sequence);
    assert.ok(resumed.awards.length >= 1);
    return {
      resources: resumed.city.company.resources,
      history: resumed.history,
      market: resumed.market,
      score: resumed.leaderboard[0]?.totalScore,
    };
  }

  const runA = await runSingleplayerMatch('DETERMINISTIC-SEED-42');
  const runB = await runSingleplayerMatch('DETERMINISTIC-SEED-42');
  assert.deepEqual(runA, runB);

  // Verify per-(room, player) sequence isolation and TURN_EXPIRED.
  const ctx = await setupTwoPlayerPlayingRoom('SEQ-TEST', 2);
  const hostBefore = await ctx.service.getRoomStateByToken(ctx.roomId, ctx.hostToken);
  const guestBefore = await ctx.service.getRoomStateByToken(ctx.roomId, ctx.guestToken);

  await ctx.service.executeAction(ctx.hostToken, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId: ctx.roomId,
    turnId: 't1',
    type: 'BUILD',
    payload: { buildingType: 'office', x: 1, y: 0 },
  });

  const hostAfter = await ctx.service.getRoomStateByToken(ctx.roomId, ctx.hostToken);
  const guestAfter = await ctx.service.getRoomStateByToken(ctx.roomId, ctx.guestToken);
  assert.equal(hostAfter.lastSequence, hostBefore.lastSequence + 1);
  assert.equal(guestAfter.lastSequence, guestBefore.lastSequence);

  // Advance clock past turn deadline -> TURN_EXPIRED.
  ctx.clock.advanceMs(31_000);
  const expired = await ctx.service.executeAction(ctx.hostToken, {
    schemaVersion: 1,
    actionId: randomUUID(),
    roomId: ctx.roomId,
    turnId: 't1',
    type: 'BUILD',
    payload: { buildingType: 'office', x: 2, y: 0 },
  });
  assert.equal(expired.ack.success, false);
  if (!expired.ack.success) {
    assert.equal(expired.ack.error.code, 'TURN_EXPIRED');
  }
});

test('HTTP integration: /api/rooms REST endpoints conform to ApiResponse & TechEmpireV1 without breaking /api/health', async () => {
  const app = createApp();
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const { port } = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${port}`;

    // Existing /api/health still works.
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthBody = (await healthRes.json()) as { success: boolean };
    assert.equal(healthBody.success, true);

    // POST /api/rooms (Guest).
    const createRes = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        schemaVersion: 1,
        mode: 'classroom',
        maxPlayers: 10,
        turnDurationSec: 25,
        maxTurns: 12,
        profile: { displayName: 'May', companyName: 'May Tech' },
      }),
    });
    assert.equal(createRes.status, 201);
    const createJson = (await createRes.json()) as { success: true; data: unknown };
    assert.equal(createJson.success, true);
    const hostSession = TechEmpireV1.Session.parse(createJson.data);

    // POST /api/rooms/:roomCode/join (Guest).
    const joinRes = await fetch(`${baseUrl}/api/rooms/${hostSession.state.room.roomCode}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        schemaVersion: 1,
        profile: { displayName: 'Kai', companyName: 'Kai Tech' },
      }),
    });
    assert.equal(joinRes.status, 200);
    const joinJson = (await joinRes.json()) as { success: true; data: unknown };
    const guestSession = TechEmpireV1.Session.parse(joinJson.data);
    assert.equal(guestSession.state.players.length, 2);

    // GET /api/rooms/:roomId/state requires roomSessionToken.
    const unauthState = await fetch(`${baseUrl}/api/rooms/${hostSession.state.room.roomId}/state`);
    assert.equal(unauthState.status, 401);

    const hostStateRes = await fetch(
      `${baseUrl}/api/rooms/${hostSession.state.room.roomId}/state`,
      {
        headers: { Authorization: `Bearer ${hostSession.roomSessionToken}` },
      },
    );
    assert.equal(hostStateRes.status, 200);
    const hostStateJson = (await hostStateRes.json()) as { success: true; data: unknown };
    const parsedState = TechEmpireV1.State.parse(hostStateJson.data);
    assert.equal(parsedState.self.playerId, hostSession.state.self.playerId);
    assert.equal(parsedState.players.length, 2);

    // Wrong schemaVersion returns VERSION_MISMATCH.
    const badVerRes = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        schemaVersion: 2,
        mode: 'singleplayer',
        maxPlayers: 1,
        turnDurationSec: 25,
        maxTurns: 12,
        profile: { displayName: 'Old', companyName: 'Old Tech' },
      }),
    });
    assert.equal(badVerRes.status, 400);
    const badVerJson = (await badVerRes.json()) as {
      success: false;
      error: { code: string };
    };
    assert.equal(badVerJson.error.code, 'VERSION_MISMATCH');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
