// An explicitly labeled, hand-written illustration for the fictional story sample.
import { buildReadingPacket, validateReadingSynthesis, applyReadingSynthesis } from './reading-synthesis.js?v=140';

export function addIllustrativeStoryReading(skeleton, messages) {
  const day = skeleton?.days?.find(d => d.date === '2026-05-02');
  if (!day) return false;
  const packet = buildReadingPacket(day, messages, { youName: 'Asha', partnerName: 'Kabir' });
  const draft = {
    summary: 'Asha opened with Spirited Away, and Kabir answered with a favorite film and a memory of watching it every summer. Asha added the train scene and her sister’s connection to the film. Later they made a Saturday plan, before Asha said she felt confused and Kabir asked what she meant.',
    summaryEvidenceIds: ['E1', 'E4', 'E5', 'E8', 'E10', 'E11'],
    perspectives: [
      { sender: 'Asha', text: 'Asha started with a question about Spirited Away, added the train scene and her sister’s memories, then suggested watching it on Saturday. When the plan felt unclear, she said so directly.', evidenceIds: ['E1', 'E3', 'E5', 'E8', 'E10'] },
      { sender: 'Kabir', text: 'Kabir called the film a favorite and described watching it every summer at 14. Kabir introduced his name and later suggested watching after lunch. When Asha expressed confusion, he asked for clarification.', evidenceIds: ['E2', 'E4', 'E6', 'E9', 'E10', 'E11'] }
    ],
    takeaways: [
      { text: 'The film discussion became personal when Kabir recalled his summers and Asha mentioned watching with her sister.', evidenceIds: ['E4', 'E5'] },
      { text: 'The Saturday plan ended with a question about what was confusing.', evidenceIds: ['E8', 'E9', 'E10', 'E11'] }
    ],
    moments: [{ id: 'E1' }, { id: 'E4' }, { id: 'E6' }, { id: 'E10' }, { id: 'E11' }]
  };
  const result = validateReadingSynthesis(draft, packet);
  if (!result) return false;
  result.source = 'illustrative';
  const index = skeleton.days.indexOf(day);
  skeleton.days[index] = applyReadingSynthesis(day, result);
  return true;
}
