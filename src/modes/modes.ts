/** 游戏模式注册表：新模式只要在这里加一条，再实现对应场景。 */

export type ModeId = "runner" | "platformer" | "kirby" | "adventure";

export interface ModeDef {
  id: ModeId;
  name: string;
  desc: string;
  status: "ready" | "wip";
  icon: string;
  color: number;
  accent: string;
}

export const MODES: Record<ModeId, ModeDef> = {
  runner: {
    id: "runner",
    name: "跑酷竞速",
    desc: "自动向前跑，穿过随机地形，和小火车比赛",
    status: "ready",
    icon: "train",
    color: 0xf5c542,
    accent: "#ffe77a",
  },
  platformer: {
    id: "platformer",
    name: "横版闯关",
    desc: "自由移动、踩怪、找钥匙开门（1-1 ~ 1-3）",
    status: "ready",
    icon: "goal_0",
    color: 0x7fd8ff,
    accent: "#9fe6ff",
  },
  kirby: {
    id: "kirby",
    name: "卡比大冒险",
    desc: "专属吸入关卡：吸玩具变身，吐星打碎星墙",
    status: "ready",
    icon: "toy_turtle_0",
    color: 0xff9ecb,
    accent: "#ffd1e6",
  },
  adventure: {
    id: "adventure",
    name: "冒险打怪",
    desc: "打怪升级、掉落装备、挑战关底 Boss",
    status: "wip",
    icon: "en_4",
    color: 0x8ff5c8,
    accent: "#a8ffd9",
  },
};

export const MODE_ORDER: ModeId[] = ["runner", "platformer", "kirby", "adventure"];
