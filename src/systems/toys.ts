/**
 * 玩具道具 / 坐骑。
 * 每件玩具有三帧素材：0=拾取图标，1=使用态，2=动作态（都由 build_toy_pixels.py 产出）。
 * 拾取后临时生效，HUD 道具槽显示剩余时间。
 */

export type ToyId = "turtle" | "boxDino" | "catBalloon" | "dinoBalloon" | "bee" | "pig";

export interface ToyDef {
  id: ToyId;
  /** assets.ts 里的素材组名 */
  group: string;
  name: string;
  desc: string;
  /** 持续时间（毫秒） */
  duration: number;
  /** 使用态碰撞体尺寸；null 表示不替换主角形态（小猪是地面弹床） */
  body: { w: number; h: number } | null;
  color: number;
}

export const TOYS: Record<ToyId, ToyDef> = {
  turtle: {
    id: "turtle",
    group: "toy_turtle",
    name: "小乌龟",
    desc: "龟壳护盾免疫伤害，但速度和跳跃高度各降 10%",
    duration: 9000,
    body: { w: 62, h: 52 },
    color: 0x7fd8ff,
  },
  boxDino: {
    id: "boxDino",
    group: "toy_box_dino",
    name: "纸板恐龙",
    desc: "纸箱暴龙自动喷火清扫小怪和碎石，重装撞碎木箱",
    duration: 10000,
    body: { w: 66, h: 94 },
    color: 0xffcf6b,
  },
  catBalloon: {
    id: "catBalloon",
    group: "toy_cat_balloon",
    name: "小猫气球",
    desc: "抓着猫咪气球平稳滑翔，自动吸附近的星星",
    duration: 9000,
    body: { w: 34, h: 84 },
    color: 0xffb3d1,
  },
  dinoBalloon: {
    id: "dinoBalloon",
    group: "toy_dino_balloon",
    name: "绿恐龙气球",
    desc: "低空巡航并自动投弹：按住跳上升、松手下落，炸弹震飞地面小怪",
    duration: 6500,
    body: { w: 48, h: 84 },
    color: 0x8fe86b,
  },
  bee: {
    id: "bee",
    group: "toy_bee",
    name: "小蜜蜂防摔包",
    desc: "背上小蜜蜂，多两次空中跳跃；空中起跳会冲刺，按住跳可滞空",
    duration: 10000,
    body: { w: 30, h: 84 },
    color: 0xffe066,
  },
  pig: {
    id: "pig",
    group: "toy_pig",
    name: "粉红小猪抱枕",
    desc: "弹簧小猪：跳起后才出现，落地自动弹起（高度 +50%），最多 3 次",
    duration: 22000,
    body: null,
    color: 0xff9ecb,
  },
};

export const TOY_IDS = Object.keys(TOYS) as ToyId[];

export function toyTex(id: ToyId, frame: 0 | 1 | 2): string {
  return `${TOYS[id].group}_${frame}`;
}
