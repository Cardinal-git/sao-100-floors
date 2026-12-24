// 被翻開的菜田：一壟壟的菜、昨晚被拱出來的坑、倒掉一段的欄杆、稻草人。
import { addFence, addScarecrow, addTurnedSoil, buildCabbages } from '../../places/cabbages.js';
import { PropBatch, offsetFrom } from '../../places/prop-batch.js';
import { SPOTS } from '../../terrain/land.js';
import { PLOT } from './field-fence.js';

const SCARECROW = { right: 3, forward: -5 };

export function createField(quality, materials) {
  const low = quality.name !== 'desktop';
  const batch = new PropBatch();
  addFence(batch, PLOT);
  addTurnedSoil(batch, PLOT, low ? 40 : 110);
  addScarecrow(batch, SPOTS.field, SCARECROW);
  return {
    solids: [{ ...offsetFrom(SPOTS.field, SCARECROW.right, SCARECROW.forward), radius: 0.4 }, ...PLOT.gapPosts],
    walls: PLOT.walls,
    meshes: [
      { mesh: buildCabbages(PLOT, low), tall: low ? 0.22 : 0.4 },
      ...batch.build('field', materials).map(mesh => ({ mesh, tall: 1.2 })),
    ],
  };
}
