import { URL } from 'node:url';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TechEmpireV1 as v } from '@1coe/shared';
function fixture(name) {
  return JSON.parse(
    readFileSync(
      new URL('../../../docs/contracts/fixtures/' + name + '.json', import.meta.url),
      'utf8',
    ),
  );
}
const state = fixture('game-state');
const action = fixture('action');
test('two players share a room and see only the requesting city', () => {
  const lobby = v.Lobby.parse(fixture('lobby'));
  assert.deepEqual(lobby.room, v.Room.parse(fixture('room')));
  assert.deepEqual(lobby.players[0], v.Player.parse(fixture('player')));
  assert.equal(lobby.players.length, 2);
  assert.deepEqual(v.Snapshot.parse(state).players, lobby.players);
  assert.deepEqual(state.city, v.City.parse(fixture('city')));
  assert.deepEqual(state.market, v.Market.parse(fixture('market')));
  assert.equal(v.Snapshot.safeParse({ ...state, self: { playerId: 'p2' } }).success, false);
});
test('strict commands and errors', () => {
  assert.deepEqual(v.Action.parse(action), action);
  assert.equal(v.Failure.parse(fixture('error')).actionId, action.actionId);
  for (const bad of [
    { schemaVersion: 2 },
    { playerId: 'p2' },
    { score: 50 },
    { actionId: 'invalid' },
    { payload: { ...action.payload, x: -1 } },
    { payload: { ...action.payload, price: 0 } },
  ]) {
    assert.equal(v.Action.safeParse({ ...action, ...bad }).success, false);
  }
});
test('lobby and guest entry', () => {
  const profile = { displayName: 'May', companyName: 'May Tech' };
  const req = { profile, schemaVersion: 1 };
  v.JoinRoom.parse(req);
  const create = { ...req, mode: 'classroom', maxPlayers: 40, maxTurns: 12, turnDurationSec: 25 };
  v.CreateRoom.parse(create);
  assert.equal(v.CreateRoom.safeParse({ ...create, maxPlayers: 41 }).success, false);
  assert.equal(v.CreateRoom.safeParse({ ...create, mode: 'singleplayer' }).success, false);
  v.CreateRoom.parse({ ...create, mode: 'singleplayer', maxPlayers: 1 });
  v.Action.parse({ ...action, turnId: 'lobby', type: 'START_GAME', payload: {} });
});
test('resume and sequence integrity', () => {
  const e = v.Event.parse(fixture('event'));
  const resume = v.Resume.parse(fixture('resume'));
  assert.deepEqual(e.payload, state);
  assert.equal(e.sequence, resume.lastSequence + 1);
  for (const bad of [
    { roomId: 'other' },
    { turnId: 't2' },
    { sequence: 9 },
    { type: 'MATCH_FINISHED' },
  ]) {
    assert.equal(v.Event.safeParse({ ...e, ...bad }).success, false);
  }
});
test('playing and finished rooms require full snapshots', () => {
  const lobby = fixture('lobby');
  for (const status of ['playing', 'finished']) {
    assert.equal(v.State.safeParse({ ...lobby, room: { ...lobby.room, status } }).success, false);
  }
});
