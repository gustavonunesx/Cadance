import { describe, expect, it } from 'vitest';
import { describeDeletion } from '@/app/atividades/[id]/delete-warning';
import { stepRecord } from '../../helpers/activityBuilders';

// Frases fixadas de propósito: o teste prende o que a pessoa lê antes de confirmar.
describe('o que "Excluir atividade" avisa que se perde', () => {
  it('no plural, diz as etapas e soma o tempo registrado de todas, até o da etapa fora do cronograma', () => {
    const steps = [
      stepRecord({ id: 'a', actualMinutes: 45 }),
      stepRecord({ id: 'b', actualMinutes: 30 }),
      // Desmarcada depois de ter tempo (P14): sai do cronograma, mas o tempo registrado também se perde.
      stepRecord({ id: 'c', actualMinutes: 15, approvedAt: null }),
      stepRecord({ id: 'd' }),
    ];

    expect(describeDeletion(steps)).toBe(
      'Isso apaga a atividade, as 4 etapas e 1h30 de tempo registrado. Não dá para desfazer.',
    );
  });

  it('com uma etapa só, fala no singular', () => {
    expect(describeDeletion([stepRecord({ actualMinutes: 45 })])).toBe(
      'Isso apaga a atividade, 1 etapa e 45 min de tempo registrado. Não dá para desfazer.',
    );
  });

  it.each([
    ['no plural', [stepRecord({ id: 'a' }), stepRecord({ id: 'b' }), stepRecord({ id: 'c' })], 'as 3 etapas'],
    ['no singular', [stepRecord()], '1 etapa'],
  ])('sem tempo registrado, não fala em tempo (%s)', (_case, steps, lost) => {
    expect(describeDeletion(steps)).toBe(`Isso apaga a atividade e ${lost}. Não dá para desfazer.`);
  });
});
