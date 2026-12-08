/**
 * 肉鸽三选一：能力卡永久生效，玩具卡限时变身。
 * 每次抽 3 张时保证至少出现 1 张玩具卡，方便玩家体验六件玩具。
 */
import { TOYS, TOY_IDS, toyTex, type ToyId } from "./toys";

export type CardId =
  | "ice"
  | "magnet"
  | "whistle"
  | "missile"
  | "firework"
  | "stomp"
  | "tripleJump"
  | `toy:${ToyId}`;

export interface CardDef {
  id: CardId;
  name: string;
  desc: string;
  icon: string;
  /** 卡框描边色 */
  color: number;
  /** 图标在卡面上的显示尺寸 */
  iconSize: number;
  /** 玩具卡：选中后立刻激活对应玩具（不进入永久构筑） */
  toy?: ToyId;
}

const ABILITY_CARDS: CardDef[] = [
  {
    id: "ice",
    name: "冰霜滑铲",
    desc: "滑铲更快更远，滑行时直接撞碎小怪",
    icon: "spit_1",
    color: 0xa8dcff,
    iconSize: 84,
  },
  {
    id: "magnet",
    name: "超级磁铁",
    desc: "身边大范围的星星和金币会自动飞进兜里",
    icon: "spit_2",
    color: 0x8ff5c8,
    iconSize: 84,
  },
  {
    id: "whistle",
    name: "小哨子",
    desc: "每收集 10 枚金币，召唤 1 只小动物排在你身后",
    icon: "spit_3",
    color: 0xffd166,
    iconSize: 84,
  },
  {
    id: "missile",
    name: "金币导弹",
    desc: "每收集 5 枚金币，自动发射一枚追踪导弹",
    icon: "spit_4",
    color: 0xffcf6b,
    iconSize: 84,
  },
  {
    id: "firework",
    name: "礼花冲击",
    desc: "撞碎小怪时炸出礼花，并额外爆出 3 颗星星",
    icon: "spit_5",
    color: 0xff9ecb,
    iconSize: 84,
  },
  {
    id: "stomp",
    name: "重踏冲击波",
    desc: "空中按 ↓ 速降，落地时震碎身边一圈小怪",
    icon: "fx_1",
    color: 0xffb36b,
    iconSize: 88,
  },
  {
    id: "tripleJump",
    name: "羽毛三连跳",
    desc: "空中多获得一次跳跃机会，跳得更高更远",
    icon: "air_1",
    color: 0xd7c4ff,
    iconSize: 90,
  },
];

const TOY_CARDS: CardDef[] = TOY_IDS.map((id) => ({
  id: `toy:${id}` as CardId,
  toy: id,
  name: TOYS[id].name,
  desc: TOYS[id].desc,
  icon: toyTex(id, 0),
  color: TOYS[id].color,
  iconSize: 90,
}));

export const CARD_POOL: CardDef[] = [...ABILITY_CARDS, ...TOY_CARDS];

export function cardById(id: CardId): CardDef {
  return CARD_POOL.find((c) => c.id === id)!;
}

/** 从卡池里抽 3 张：永久能力去重，玩具每次至少保证 1 张 */
export function rollCards(acquired: CardId[], rng: Phaser.Math.RandomDataGenerator): CardDef[] {
  const pool = CARD_POOL.filter((c) => !acquired.includes(c.id));
  const picked: CardDef[] = [];

  const toys = pool.filter((c) => c.toy);
  if (toys.length > 0) picked.push(toys[rng.between(0, toys.length - 1)]);

  // 先补永久能力卡；能力卡抽完后再用玩具补位
  const abilities = pool.filter((c) => !c.toy && !picked.includes(c));
  while (picked.length < 3 && abilities.length > 0) {
    const i = rng.between(0, abilities.length - 1);
    picked.push(abilities.splice(i, 1)[0]);
  }
  const extraToys = pool.filter((c) => c.toy && !picked.includes(c));
  while (picked.length < 3 && extraToys.length > 0) {
    const i = rng.between(0, extraToys.length - 1);
    picked.push(extraToys.splice(i, 1)[0]);
  }
  return picked;
}

/** 描述玩家的构筑状态，也用于 HUD 显示已获得的能力 */
export interface BuildState {
  cards: CardId[];
}

export function hasCard(build: BuildState, id: CardId): boolean {
  return build.cards.includes(id);
}
