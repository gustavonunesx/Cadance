import { describe, expect, it } from 'vitest';
import { blockCardMode } from '@/app/hoje/block-mode';
import type { BlockCardMode, BlockCardState } from '@/app/hoje/block-mode';

const IDLE: BlockCardState = { isNext: false, isRecording: false, isRunning: false, isStarted: false };

describe('blockCardMode (o visual do cartão de um bloco do Hoje)', () => {
  it.each<[string, Partial<BlockCardState>, BlockCardMode]>([
    ['em repouso, não é a próxima', {}, 'rest'],
    ['em repouso, é a próxima', { isNext: true }, 'next'],
    ['cronômetro correndo', { isRunning: true, isStarted: true }, 'running'],
    ['cronômetro pausado, com o tempo guardado', { isStarted: true }, 'paused'],
    ['registro aberto', { isRecording: true }, 'recording'],
  ])('%s', (_name, state, expected) => {
    expect(blockCardMode({ ...IDLE, ...state })).toBe(expected);
  });

  it('a próxima só tem destaque em repouso: cronômetro iniciado ou registro aberto tiram o destaque dela', () => {
    const next = { ...IDLE, isNext: true };

    expect(blockCardMode({ ...next, isRunning: true, isStarted: true })).toBe('running');
    expect(blockCardMode({ ...next, isStarted: true })).toBe('paused');
    expect(blockCardMode({ ...next, isRecording: true })).toBe('recording');
    expect(blockCardMode({ ...next, isRecording: true, isStarted: true })).toBe('recording');
  });
});
