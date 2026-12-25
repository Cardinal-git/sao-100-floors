// 舊書籤裡的名稱。有幾件小事改過名，因為兩段路用了同一個字；從書籤回來的人不必重做。
// leg：在哪一段路做的；who：做這件事一定認識的人。舊名稱分不出是哪一件時，先看人在哪一段，再看認識誰
const RENAMED = [
  { was: 'water', now: 'under-water', leg: 'barrens', who: 'nilo' },
  { was: 'water', now: 'seedbed', leg: 'west-wood', who: 'tilda' },
  { was: 'half', now: 'half-stone', leg: 'marsh' },
  { was: 'half', now: 'half-egg', leg: 'river-road', who: 'edmund' },
  { was: 'rope', now: 'road-rope', leg: 'east-road', who: 'makabe' },
  { was: 'rope', now: 'held-rope', leg: 'rim-road', who: 'takanashi' },
  { was: 'rope', now: 'ropewalk', leg: 'river-road', who: 'akutsu' },
  { was: 'ride', now: 'cart-ride', leg: 'outer-town', who: 'jost' },
  { was: 'ride', now: 'donkey-ride', leg: 'valley-road', who: 'milo' },
];

// bloom 有兩件：12/24 第一次公開時，美黛的梨花和歪樹開花都叫這個；同一天晚上換的那一版只剩歪樹。
// 歪樹的花在 12/30 以前只有網址加 ?bloom 看得到，所以那以前的一定是梨花，加了 ?bloom 的當成歪樹。
// 12/30 以後分不出來，就原樣留著：不丟掉、也不猜。走到樹旁邊，那棵樹會用自己的新名稱再記一次
const BLOOM = { no: ['pear-bloom'], seen: ['night-bloom'], maybe: ['bloom'] };

// did、met：網址裡做過的事、認識的人。crookedTree：這個人看過歪樹開花沒有，no、seen、maybe。回傳換成新名稱的 did
export function withNewNames(did, met, leg, { crookedTree = 'no' } = {}) {
  return did.flatMap(deed => {
    if (deed === 'bloom') return BLOOM[crookedTree];
    const all = RENAMED.filter(({ was }) => was === deed);
    if (!all.length) return [deed];
    const here = all.filter(one => one.leg === leg);
    const known = all.filter(({ who }) => met.includes(who));
    const found = here.length ? here : known.length ? known : all.length === 1 || all.some(({ who }) => !who) ? all.filter(({ who }) => !who) : [];
    return found.map(({ now }) => now);
  });
}
