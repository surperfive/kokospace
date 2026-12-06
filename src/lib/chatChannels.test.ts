import test from 'node:test';
import assert from 'node:assert/strict';
import type { ChatMessage } from '../types/metaverse';
import {
  DEFAULT_DM_COMPANION,
  computeChannelUnreadCounts,
  filterMessagesByChannel,
  formatChatSenderLabel,
  formatChatTimestamp,
  getSenderInitial,
  normalizeChatChannel,
  resolveDmRecipients,
  resolveMessageSenderAvatar,
  resolveSelectedDmRecipient,
  shouldShowSpeechBubble,
  shouldShowTimeDivider,
} from './chatChannels';

const SAMPLE_MESSAGES: ChatMessage[] = [
  {
    id: 'm1',
    playerId: 'system',
    playerName: '系统',
    text: '欢迎来到房间',
    isSystem: true,
    createdAt: 1,
  },
  {
    id: 'm2',
    playerId: 'p1',
    playerName: '旅人A',
    text: '房间内部好热闹',
    channel: 'room',
    createdAt: 2,
  },
  {
    id: 'm3',
    playerId: 'p2',
    playerName: '旅人B',
    text: '全体频道大家好！',
    channel: 'global',
    createdAt: 3,
  },
  {
    id: 'm4',
    playerId: 'p1',
    playerName: '旅人A',
    text: '悄悄问下待会看什么',
    channel: 'dm',
    targetPlayerId: 'p2',
    targetPlayerName: '旅人B',
    createdAt: 4,
  },
  {
    id: 'm5',
    playerId: 'p2',
    playerName: '旅人B',
    text: '看星际漫游吧',
    channel: 'dm',
    targetPlayerId: 'p1',
    targetPlayerName: '旅人A',
    createdAt: 5,
  },
  {
    id: 'm6',
    playerId: 'p2',
    playerName: '旅人B',
    text: '不该被 p1 看到的别人私信',
    channel: 'dm',
    targetPlayerId: 'p3',
    targetPlayerName: '旅人C',
    createdAt: 6,
  },
];

test('normalizeChatChannel maps valid channels and defaults unknown values to room', () => {
  assert.equal(normalizeChatChannel('room'), 'room');
  assert.equal(normalizeChatChannel('global'), 'global');
  assert.equal(normalizeChatChannel('dm'), 'dm');
  assert.equal(normalizeChatChannel(undefined), 'room');
  assert.equal(normalizeChatChannel('invalid'), 'room');
});

test('filterMessagesByChannel cleanly isolates internal room, global, and private DM feeds', () => {
  const roomMsgs = filterMessagesByChannel(SAMPLE_MESSAGES, 'room', 'p1');
  assert.deepEqual(
    roomMsgs.map((m) => m.id),
    ['m1', 'm2']
  );

  const globalMsgs = filterMessagesByChannel(SAMPLE_MESSAGES, 'global', 'p1');
  assert.deepEqual(
    globalMsgs.map((m) => m.id),
    ['m3']
  );

  const dmMsgsForP1 = filterMessagesByChannel(SAMPLE_MESSAGES, 'dm', 'p1');
  assert.deepEqual(
    dmMsgsForP1.map((m) => m.id),
    ['m4', 'm5']
  );
});

test('resolveDmRecipients excludes local player and appends resident companion fallback', () => {
  const players = [
    { id: 'p1', name: '我', avatar: { hairColor: '#111' } as never },
    { id: 'p2', name: '旅人B', avatar: { hairColor: '#222' } as never },
  ];
  const list = resolveDmRecipients(players, 'p1');
  assert.equal(list.length, 2);
  assert.equal(list[0].id, 'p2');
  assert.equal(list[1].id, DEFAULT_DM_COMPANION.id);

  assert.equal(resolveSelectedDmRecipient(list, 'p2').id, 'p2');
  assert.equal(resolveSelectedDmRecipient(list, 'gone_peer').id, 'p2');
  assert.equal(resolveSelectedDmRecipient([DEFAULT_DM_COMPANION], null).id, DEFAULT_DM_COMPANION.id);
});

test('formatChatSenderLabel renders clear directional labels for DMs and local marker for public chat', () => {
  assert.equal(formatChatSenderLabel(SAMPLE_MESSAGES[3], 'p1'), '你 → 旅人B');
  assert.equal(formatChatSenderLabel(SAMPLE_MESSAGES[4], 'p1'), '旅人B → 你');
  assert.equal(formatChatSenderLabel(SAMPLE_MESSAGES[1], 'p1'), '旅人A(我)');
  assert.equal(formatChatSenderLabel(SAMPLE_MESSAGES[2], 'p1'), '旅人B');
  assert.equal(formatChatSenderLabel(SAMPLE_MESSAGES[0], 'p1'), '系统');
});

test('shouldShowSpeechBubble suppresses bubbles for private DMs and system messages', () => {
  assert.equal(shouldShowSpeechBubble({ channel: 'room' }), true);
  assert.equal(shouldShowSpeechBubble({ channel: 'global' }), true);
  assert.equal(shouldShowSpeechBubble({ channel: 'dm' }), false);
  assert.equal(shouldShowSpeechBubble({ channel: 'room', isSystem: true }), false);
});

test('computeChannelUnreadCounts tracks unseen messages only on inactive channels', () => {
  const unread = computeChannelUnreadCounts(
    SAMPLE_MESSAGES,
    { room: 1, global: 0, dm: 1 },
    'room',
    'p1'
  );
  assert.deepEqual(unread, { room: 0, global: 1, dm: 1 });
});

test('formatChatTimestamp and shouldShowTimeDivider format HH:mm and detect gaps cleanly', () => {
  const sampleDate = new Date(2026, 5, 1, 9, 5, 0).getTime();
  assert.equal(formatChatTimestamp(sampleDate), '09:05');
  assert.equal(formatChatTimestamp(0), '');

  assert.equal(shouldShowTimeDivider(null, sampleDate), false);
  assert.equal(shouldShowTimeDivider(sampleDate, sampleDate + 60_000), false);
  assert.equal(shouldShowTimeDivider(sampleDate, sampleDate + 240_000), true);
});

test('resolveMessageSenderAvatar matches local player, online peers, companion, and departed fallbacks', () => {
  const localAv = {
    skinColor: '#FFE0C8',
    hairStyle: 'bob',
    hairColor: '#3B66FF',
    eyeStyle: 'rainbow',
    outfitStyle: 'pleated',
    outfitColor: '#4B7BFF',
    accessory: 'none',
  };
  const peerAv = {
    ...localAv,
    hairStyle: 'sakura',
    hairColor: '#EC5E9E',
  };
  const players = [
    { id: 'p1', name: '星旅人', avatar: localAv, isHost: true },
    { id: 'p2', name: '樱花酱', avatar: peerAv, isHost: false },
  ];

  const meRes = resolveMessageSenderAvatar(
    { playerId: 'p1', playerName: '星旅人' },
    players,
    'p1',
    localAv
  );
  assert.equal(meRes.avatar?.hairStyle, 'bob');
  assert.equal(meRes.isHost, true);
  assert.equal(meRes.isCompanion, false);

  const peerRes = resolveMessageSenderAvatar(
    { playerId: 'p2', playerName: '樱花酱' },
    players,
    'p1',
    localAv
  );
  assert.equal(peerRes.avatar?.hairStyle, 'sakura');
  assert.equal(peerRes.accentColor, '#EC5E9E');

  const npcRes = resolveMessageSenderAvatar(
    { playerId: DEFAULT_DM_COMPANION.id, playerName: '见习修女' },
    players,
    'p1',
    localAv
  );
  assert.equal(npcRes.isCompanion, true);
  assert.equal(npcRes.initial, '修');

  const departedRes = resolveMessageSenderAvatar(
    { playerId: 'p99', playerName: '夜空' },
    players,
    'p1',
    localAv
  );
  assert.equal(departedRes.avatar, undefined);
  assert.equal(departedRes.initial, '夜');
  assert.equal(getSenderInitial('  '), '旅');
});

